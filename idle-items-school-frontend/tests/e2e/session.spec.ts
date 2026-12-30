import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

async function readLoginState(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    // @ts-expect-error 浏览器通过 Vite 加载实际运行中的模块。
    const { useUserStore } = await import('/src/store/user.ts');
    const store = useUserStore();
    return { isLoggedIn: store.isLoggedIn, userPresent: !!store.user };
  });
}

async function requestProtectedData(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    // @ts-expect-error 浏览器通过 Vite 加载实际运行中的模块。
    const { default: api } = await import('/src/api/index.ts');
    const results = await Promise.allSettled([
      api.user.getStats(), api.user.getItems(undefined, 1, 12), api.favorite.getFavorites(1, 12),
    ]);
    return results.map(result => result.status);
  });
}

test('访问凭据过期后自动续期并重新加载收藏', async ({ page }) => {
  let valid = false;
  let refreshes = 0;
  await page.route('**/api/favorites?**', route => route.fulfill(valid
    ? { json: { code: 200, data: { content: [], totalElements: 0 } } }
    : { status: 401, json: { code: 401 } }));
  await page.route('**/api/auth/refresh', route => {
    refreshes++;
    valid = true;
    return route.fulfill({ json: { code: 200, data: {} } });
  });
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  await page.locator('.profile-tab[href="/user/favorites"]').click();
  await expect(page.locator('.favorites-page .empty-state')).toBeVisible();
  expect(refreshes).toBe(1);
  expect(await readLoginState(page)).toEqual({ isLoggedIn: true, userPresent: true });
});

for (const refreshStatus of [200, 401, 503]) {
  test('并发过期请求共享一次续期，续期状态 ' + refreshStatus, async ({ page }) => {
    await page.goto('/user/settings', { waitUntil: 'networkidle' });
    let valid = false;
    let refreshes = 0;
    await page.route(url => ['/api/user/stats', '/api/items/user', '/api/favorites'].includes(url.pathname), route =>
      route.fulfill(valid
        ? { json: { code: 200, data: { content: [], totalElements: 0 } } }
        : { status: 401, json: { code: 401 } }));
    await page.route('**/api/auth/refresh', async route => {
      refreshes++;
      await new Promise(resolve => setTimeout(resolve, 100));
      valid = refreshStatus === 200;
      await route.fulfill({ status: refreshStatus, json: { code: refreshStatus, data: {} } });
    });
    const results = await requestProtectedData(page);
    expect(refreshes).toBe(1);
    expect(results).toEqual(Array(3).fill(refreshStatus === 200 ? 'fulfilled' : 'rejected'));
    const loggedIn = refreshStatus !== 401;
    expect(await readLoginState(page)).toEqual({ isLoggedIn: loggedIn, userPresent: loggedIn });
    await expect(page.getByRole('dialog')).toHaveCount(refreshStatus === 401 ? 1 : 0);
  });
}

test('真正的权限不足保持 403 处理', async ({ page }) => {
  let refreshes = 0;
  await page.route('**/api/auth/refresh', route => {
    refreshes++;
    return route.fulfill({ json: { code: 200, data: {} } });
  });
  await page.route(url => url.pathname === '/api/favorites', route =>
    route.fulfill({ status: 403, json: { code: 403, message: '权限不足' } }));
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  await page.locator('.profile-tab[href="/user/favorites"]').click();
  await expect(page.getByText('权限不足', { exact: true })).toBeVisible();
  expect(refreshes).toBe(0);
  expect(await readLoginState(page)).toEqual({ isLoggedIn: true, userPresent: true });
});

test('续期后请求再次收到 401 时结束重试并清除登录状态', async ({ page }) => {
  let refreshes = 0;
  let requests = 0;
  await page.route(url => url.pathname === '/api/favorites', route => {
    requests++;
    return route.fulfill({ status: 401, json: { code: 401 } });
  });
  await page.route('**/api/auth/refresh', route => {
    refreshes++;
    return route.fulfill({ json: { code: 200, data: {} } });
  });
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  await page.locator('.profile-tab[href="/user/favorites"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(refreshes).toBe(1);
  expect(requests).toBe(2);
  expect(await readLoginState(page)).toEqual({ isLoggedIn: false, userPresent: false });
});

test('延迟返回的旧 401 使用已更新的登录凭据重试', async ({ page }) => {
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  let valid = false;
  let refreshes = 0;
  await page.route(url => ['/api/user/stats', '/api/items/user', '/api/favorites'].includes(url.pathname), async route => {
    const authenticated = valid;
    if (!authenticated && new URL(route.request().url()).pathname === '/api/favorites') {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    await route.fulfill(authenticated
      ? { json: { code: 200, data: { content: [], totalElements: 0 } } }
      : { status: 401, json: { code: 401 } });
  });
  await page.route('**/api/auth/refresh', route => {
    refreshes++;
    valid = true;
    return route.fulfill({ json: { code: 200, data: {} } });
  });
  expect(await requestProtectedData(page)).toEqual(['fulfilled', 'fulfilled', 'fulfilled']);
  expect(refreshes).toBe(1);
});

test('恢复会话与普通请求共享续期并保留已登录展示', async ({ page }) => {
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  let valid = false;
  let refreshes = 0;
  const profile = { id: 1, username: 'session_test', role: 'STUDENT', verified: true };
  await page.route(url => url.pathname === '/api/auth/me', route => route.fulfill(valid
    ? { json: { code: 200, data: profile } }
    : { status: 401, json: { code: 401 } }));
  await page.route(url => url.pathname === '/api/favorites', route => route.fulfill(valid
    ? { json: { code: 200, data: { content: [], totalElements: 0 } } }
    : { status: 401, json: { code: 401 } }));
  await page.route('**/api/auth/refresh', async route => {
    refreshes++;
    await new Promise(resolve => setTimeout(resolve, 150));
    valid = true;
    await route.fulfill({ json: { code: 200, data: {} } });
  });
  const results = await page.evaluate(async () => {
    // @ts-expect-error 浏览器运行 Vite 模块。
    const { default: api } = await import('/src/api/index.ts');
    // @ts-expect-error 浏览器运行 Vite 模块。
    const { useUserStore } = await import('/src/store/user.ts');
    return Promise.allSettled([api.favorite.getFavorites(1, 12), useUserStore().restoreSession()])
      .then(results => results.map(result => result.status));
  });
  expect(results).toEqual(['fulfilled', 'fulfilled']);
  expect(refreshes).toBe(1);
  expect(await readLoginState(page)).toEqual({ isLoggedIn: true, userPresent: true });
});

test('多个标签页续期时串行轮换 Cookie', async ({ page, context }) => {
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  const other = await context.newPage();
  await other.route('**/session-test', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }));
  await other.goto('/session-test');
  await context.addCookies([{ name: 'refresh_token', value: 'session-test-0', url: new URL(page.url()).origin, httpOnly: true }]);
  let refreshValue = 'session-test-0';
  let generation = 0;
  let staleRequests = 0;
  let valid = false;
  for (const target of [page, other]) {
    await target.route('**/api/auth/refresh', async route => {
      // WebKit 在路由拦截阶段尚未附加 Cookie，请求到达时检查该地址可用的凭据。
      const cookies = await context.cookies(route.request().url());
      const refreshCookie = cookies.find(cookie => cookie.name === 'refresh_token');
      if (refreshCookie?.value !== refreshValue) {
        staleRequests++;
        await route.fulfill({ status: 401, json: { code: 401 } });
        return;
      }
      refreshValue = 'session-test-' + ++generation;
      const cookie = refreshValue;
      await new Promise(resolve => setTimeout(resolve, 150));
      valid = true;
      await route.fulfill({ headers: { 'Set-Cookie': 'refresh_token=' + cookie + '; Path=/; HttpOnly; SameSite=Lax' }, json: { code: 200, data: {} } });
    });
    await target.route('**/api/favorites', route => route.fulfill(valid
      ? { json: { code: 200, data: { content: [], totalElements: 0 } } }
      : { status: 401, json: { code: 401 } }));
  }
  const results = await Promise.all([page, other].map(target => target.evaluate(async () => {
    // @ts-expect-error 浏览器运行 Vite 模块。
    const { default: client } = await import('/src/api/config/axios.ts');
    return client.get('/favorites').then(() => true, () => false);
  })));
  expect(results).toEqual([true, true]);
  expect(staleRequests).toBe(0);
  expect(generation).toBeGreaterThan(0);
  expect(await context.cookies(page.url())).toContainEqual(
    expect.objectContaining({ name: 'refresh_token', value: refreshValue, httpOnly: true }),
  );
  await other.close();
});

test('旧会话续期失败后保留新登录的用户状态', async ({ page }) => {
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  let finishRefresh!: () => void;
  const refreshGate = new Promise<void>(resolve => { finishRefresh = resolve; });
  let refreshes = 0;
  await page.route(url => ['/api/auth/me', '/api/favorites'].includes(url.pathname), route =>
    route.fulfill({ status: 401, json: { code: 401 } }));
  await page.route('**/api/auth/refresh', async route => {
    refreshes++;
    await refreshGate;
    await route.fulfill({ status: 401, json: { code: 401 } });
  });
  await page.route('**/api/auth/login', route => route.fulfill({
    json: { code: 200, data: { user: { id: 2, username: 'new_session', role: 'STUDENT' } } },
  }));
  try {
    const oldRequests = page.evaluate(async () => {
      // @ts-expect-error 浏览器运行 Vite 模块。
      const { default: api } = await import('/src/api/index.ts');
      // @ts-expect-error 浏览器运行 Vite 模块。
      const { useUserStore } = await import('/src/store/user.ts');
      return Promise.allSettled([api.favorite.getFavorites(1, 12), useUserStore().restoreSession()]);
    });
    await expect.poll(() => refreshes).toBe(1);
    await page.evaluate(async () => {
      // @ts-expect-error 浏览器运行 Vite 模块。
      const { useUserStore } = await import('/src/store/user.ts');
      await useUserStore().login('new_session', 'test-password');
    });
    finishRefresh();
    await oldRequests;
    expect(await readLoginState(page)).toEqual({ isLoggedIn: true, userPresent: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } finally {
    finishRefresh();
  }
});

test('续期后用户信息请求暂时失败时保留已登录状态', async ({ page }) => {
  await page.goto('/user/settings', { waitUntil: 'networkidle' });
  let refreshed = false;
  await page.route('**/api/auth/me', route => route.fulfill({
    status: refreshed ? 503 : 401, json: { code: refreshed ? 503 : 401 },
  }));
  await page.route('**/api/auth/refresh', route => {
    refreshed = true;
    return route.fulfill({ json: { code: 200, data: {} } });
  });
  const restored = await page.evaluate(async () => {
    // @ts-expect-error 浏览器运行 Vite 模块。
    const { useUserStore } = await import('/src/store/user.ts');
    return useUserStore().restoreSession();
  });
  expect(restored).toBe(true);
  expect(await readLoginState(page)).toEqual({ isLoggedIn: true, userPresent: true });
});
