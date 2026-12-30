import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.beforeEach(async ({ page }) => {
  await page.route(url => ['/api/items/user', '/api/favorites', '/api/orders'].includes(url.pathname), route =>
    route.fulfill({ json: { code: 200, data: { content: [], totalElements: 0 } } }),
  );
});

test('个人中心快速切换收藏和发布时不闪现整屏骨架', async ({ page }) => {
  await page.route(url => ['/api/items/user', '/api/favorites', '/api/orders'].includes(url.pathname), async route => {
    await new Promise(resolve => setTimeout(resolve, 50));
    await route.fulfill({ json: { code: 200, data: { content: [], totalElements: 0 } } });
  });
  await page.goto('/user/orders');
  await expect(page.locator('.orders-panel')).toHaveAttribute('aria-busy', 'false');
  await page.evaluate(() => {
    const trace = { skeletonFrames: 0, blankFrames: 0, frame: 0 };
    (window as Window & { accountNavigationTrace?: typeof trace }).accountNavigationTrace = trace;
    function sample() {
      const skeletons = document.querySelectorAll('.tab-content .loading-grid .skeleton-card');
      if ([...skeletons].some(element => element.getClientRects().length && getComputedStyle(element).visibility === 'visible')) {
        trace.skeletonFrames++;
      }
      const content = document.querySelector('.tab-content');
      if (content && ![...content.children].some(element =>
        element.getClientRects().length && getComputedStyle(element).visibility === 'visible',
      )) trace.blankFrames++;
      trace.frame = requestAnimationFrame(sample);
    }
    sample();
  });
  for (const path of ['/user/favorites', '/user/items', '/user/settings', '/user/items', '/user/favorites']) {
    await page.locator('.profile-tab[href="' + path + '"]').click();
    await expect(page).toHaveURL(path);
    const selector = path.endsWith('favorites') ? '.favorites-page' : path.endsWith('settings') ? '.preferences' : '.items-page';
    await expect(page.locator('.tab-content ' + selector)).toBeVisible();
    await expect(page.locator('.tab-content ' + selector)).not.toHaveAttribute('aria-busy', 'true');
  }
  const result = await page.evaluate(() => {
    const trace = (window as Window & { accountNavigationTrace?: { skeletonFrames: number; blankFrames: number; frame: number } }).accountNavigationTrace!;
    cancelAnimationFrame(trace.frame);
    return { skeletonFrames: trace.skeletonFrames, blankFrames: trace.blankFrames };
  });
  expect(result, '账号子页面在快速加载时出现了骨架闪现或空白帧').toEqual({ skeletonFrames: 0, blankFrames: 0 });
});

test('慢网络切换时上一页保持可见，新页加载完成后接替内容', async ({ page }) => {
  let finish!: () => void;
  const response = new Promise<void>(resolve => { finish = resolve; });
  await page.route(url => url.pathname === '/api/favorites', async route => {
    await response;
    await route.fulfill({ json: { code: 200, data: { content: [], totalElements: 0 } } });
  });
  try {
    await page.goto('/user/orders');
    await expect(page.locator('.orders-panel')).toHaveAttribute('aria-busy', 'false');
    const oldHeight = await page.locator('.tab-content').evaluate(element => element.getBoundingClientRect().height);
    const oldScrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.locator('.profile-tab[href="/user/favorites"]').click();
    await expect(page).toHaveURL('/user/favorites');
    await expect(page.locator('.favorites-page')).toHaveAttribute('data-route-pending', '');
    await expect(page.locator('.orders-page')).toBeVisible();
    await expect(page.locator('.orders-page')).toHaveAttribute('inert', '');
    await expect(page.locator('.favorites-page .loading-grid')).toBeHidden();
    expect(await page.locator('.tab-content').evaluate(element => element.getBoundingClientRect().height)).toBe(oldHeight);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(oldScrollHeight);
    finish();
    await expect(page.locator('.favorites-page .empty-state')).toBeVisible();
    await expect(page.locator('.orders-page')).toHaveCount(0);
    await expect(page.locator('[data-route-pending], .tab-content [inert]')).toHaveCount(0);
  } finally {
    finish();
  }
});

test('连续点击其他导航时取消等待，旧请求返回后页面保持最后的选择', async ({ page }) => {
  let finish!: () => void;
  const response = new Promise<void>(resolve => { finish = resolve; });
  await page.route(url => url.pathname === '/api/favorites', async route => {
    await response;
    await route.fulfill({ json: { code: 200, data: { content: [], totalElements: 0 } } });
  });
  try {
    await page.goto('/user/orders');
    await expect(page.locator('.orders-panel')).toHaveAttribute('aria-busy', 'false');
    await page.locator('.profile-tab[href="/user/favorites"]').click();
    await expect(page.locator('.favorites-page')).toHaveAttribute('data-route-pending', '');
    await page.locator('.profile-tab[href="/user/settings"]').click();
    await expect(page.locator('.preferences')).toBeVisible();
    await expect(page.locator('.favorites-page, .orders-page')).toHaveCount(0);
    const completed = page.waitForResponse(response => new URL(response.url()).pathname === '/api/favorites');
    finish();
    await completed;
    await expect(page.locator('.preferences')).toBeVisible();
    await expect(page.locator('[data-route-pending], .tab-content [inert]')).toHaveCount(0);
    await page.locator('.profile-tab[href="/user/items"]').click();
    await expect(page.locator('.tab-content .items-page .empty-state')).toBeVisible();
  } finally {
    finish();
  }
});

test('目标页请求出错后显示错误并恢复可操作状态', async ({ page }) => {
  await page.route(url => url.pathname === '/api/favorites', route =>
    route.fulfill({ json: { code: 500, message: '收藏读取失败', data: null } }),
  );
  await page.goto('/user/orders');
  await expect(page.locator('.orders-panel')).toHaveAttribute('aria-busy', 'false');
  await page.locator('.profile-tab[href="/user/favorites"]').click();
  await expect(page.locator('.favorites-page .error-alert')).toBeVisible();
  await expect(page.locator('[data-route-pending], .tab-content [inert]')).toHaveCount(0);
  await page.locator('.profile-tab[href="/user/items"]').click();
  await expect(page.locator('.tab-content .items-page .empty-state')).toBeVisible();
});

for (const width of [390, 1920]) {
  test(width + ' 像素下从个人中心概览进入收藏时保留概览直到内容就绪', async ({ page }) => {
    await page.setViewportSize({ width, height: 970 });
    let finish!: () => void;
    const response = new Promise<void>(resolve => { finish = resolve; });
    await page.route(url => url.pathname === '/api/favorites', async route => {
      await response;
      await route.fulfill({ json: { code: 200, data: { content: [], totalElements: 0 } } });
    });
    try {
      await page.goto('/user');
      await expect(page.locator('.profile-header')).toBeVisible();
      await page.locator('.account-shortcuts a[href="/user/favorites"]').click();
      await expect(page).toHaveURL('/user/favorites');
      await expect(page.locator('.profile-header')).toBeVisible();
      await expect(page.locator('.favorites-page .loading-grid')).toBeHidden();
      finish();
      await expect(page.locator('.favorites-page .empty-state')).toBeVisible();
      await expect(page.locator('.profile-header')).toHaveCount(0);
      await expect(page.locator('[data-route-pending], .tab-content [inert]')).toHaveCount(0);
    } finally {
      finish();
    }
  });
}
