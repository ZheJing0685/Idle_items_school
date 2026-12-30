import { expect, type Page } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

const categories = [
  { id: 1, name: '数码产品', children: [{ id: 11, name: '手机' }] },
  ...['书籍教材', '服饰鞋包', '生活用品', '运动户外', '虚拟物品', '其他'].map((name, index) => ({
    id: index + 2, name, children: [],
  })),
];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: categories } }));
});

async function expectAligned(page: Page, container: string, active: string) {
  await expect(page.locator(container).locator(':scope > .navigation-indicator')).toBeVisible();
  await expect.poll(() => page.evaluate(({ container, active }) => {
    const root = document.querySelector(container)!;
    const marker = root.querySelector('.navigation-indicator')!;
    const bounds = marker.getBoundingClientRect();
    const target = root.querySelector(active)!.getBoundingClientRect();
    if (marker.classList.contains('navigation-indicator--background')) {
      return Math.max(
        Math.abs(bounds.x - target.x), Math.abs(bounds.y - target.y),
        Math.abs(bounds.width - target.width), Math.abs(bounds.height - target.height),
      );
    }
    return Math.abs(bounds.x + bounds.width / 2 - target.x - target.width / 2);
  }, { container, active })).toBeLessThan(1);
}

async function expectSmoothMove(page: Page, container: string, trigger: string) {
  await expect(page.locator(container).locator(':scope > .navigation-indicator')).toHaveClass(/is-animated/);
  const samples = await page.evaluate(async ({ container, trigger }) => {
    const root = document.querySelector(container)!;
    const marker = root.querySelector('.navigation-indicator')!;
    function position() {
      const parent = root.getBoundingClientRect();
      const bounds = marker.getBoundingClientRect();
      return { x: bounds.x - parent.x, y: bounds.y - parent.y };
    }
    const samples = [position()];
    document.querySelector<HTMLElement>(trigger)!.click();
    const start = performance.now();
    await new Promise<void>(resolve => {
      function sample() {
        samples.push(position());
        if (performance.now() - start < 420) requestAnimationFrame(sample);
        else resolve();
      }
      requestAnimationFrame(sample);
    });
    return samples;
  }, { container, trigger });
  const start = samples[0];
  const end = samples[samples.length - 1];
  expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(5);
  expect(samples.some(point =>
    Math.hypot(point.x - start.x, point.y - start.y) > 1 &&
    Math.hypot(point.x - end.x, point.y - end.y) > 1,
  )).toBe(true);
}

for (const width of [320, 390, 834, 1440]) {
  test(width + ' 像素下分类背景与排序下划线平滑移动，快速切换及换行后准确对齐', async ({ page }) => {
    await page.setViewportSize({ width, height: 970 });
    await page.goto('/items');
    await expectAligned(page, '.category-row', '.category-chip.active');
    await expectSmoothMove(page, '.category-row', '.category-chip[aria-label="筛选分类：运动户外"]');
    await expectAligned(page, '.category-row', '.category-chip.active');
    await page.getByRole('button', { name: '筛选分类：数码产品', exact: true }).press('ArrowDown');
    await expectSmoothMove(page, '.category-row', '[role="menuitem"][aria-label="子分类：手机"]');
    await expect(page.locator('#category-trigger-1')).toHaveText('手机');
    await expectAligned(page, '.category-row', '.category-chip.active');
    await expectSmoothMove(page, '.items-sort', '.items-sort .sort-option:nth-child(4)');
    await expectAligned(page, '.items-sort', '.sort-option.active');
    await page.locator('.sort-option').first().press('Enter');
    await page.locator('.sort-option').nth(2).press('Enter');
    await page.locator('.sort-option').first().press('Enter');
    await expectAligned(page, '.items-sort', '.sort-option.active');
    await page.setViewportSize({ width: width < 768 ? 834 : 390, height: 970 });
    await expectAligned(page, '.category-row', '.category-chip.active');
    await expectAligned(page, '.items-sort', '.sort-option.active');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

for (const width of [390, 1440]) {
  test(width + ' 像素下我的发布状态、订单视角及订单状态使用滑动标识', async ({ page }) => {
    await page.setViewportSize({ width, height: 970 });
    await page.goto('/user/items');
    await expectAligned(page, '.filter-tabs', '.filter-tab.active');
    await expectSmoothMove(page, '.filter-tabs', '.filter-tab:nth-of-type(2)');
    await expectAligned(page, '.filter-tabs', '.filter-tab.active');
    await page.goto('/user/orders');
    await expectAligned(page, '.view-switch', '.view-btn.active');
    await expectSmoothMove(page, '.view-switch', '.view-btn:nth-of-type(2)');
    await expectAligned(page, '.view-switch', '.view-btn.active');
    await expectSmoothMove(page, '.orders-page .filter-tabs', '.filter-tab:nth-of-type(2)');
    await expectAligned(page, '.orders-page .filter-tabs', '.filter-tab.active');
  });
}

test('个人中心侧边导航在页面切换时平滑移动选中背景', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 970 });
  await page.goto('/user/profile');
  await expectAligned(page, '.profile-tabs', '.profile-tab.active');
  await expectSmoothMove(page, '.profile-tabs', '.profile-tab[href="/user/favorites"]');
  await expectAligned(page, '.profile-tabs', '.profile-tab.active');
  await expect(page.locator('.favorites-page')).toBeVisible();
});

test('手机底部导航在首页与个人中心之间滑动选中背景', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expectAligned(page, '.bottom-bar', '.tab-item.active svg');
  await expectSmoothMove(page, '.bottom-bar', '.bottom-bar a[href="/user"]');
  await expectAligned(page, '.bottom-bar', '.tab-item.active svg');
});

test('后台侧边导航与用户状态、举报状态采用平滑切换', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 970 });
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { code: 200, data: { id: 3, username: 'admin', role: 'ADMIN', verified: true } },
  }));
  await page.goto('/admin/users');
  await expectAligned(page, '.sidebar-nav', '.nav-item.is-active');
  await expectSmoothMove(page, '.user-status-tabs', '.user-status-tabs button:nth-of-type(2)');
  await expectAligned(page, '.user-status-tabs', 'button.active');
  await expectSmoothMove(page, '.sidebar-nav', '.sidebar-nav a[href="/admin/item-reports"]');
  await expectAligned(page, '.sidebar-nav', '.nav-item.is-active');
  await expectSmoothMove(page, '.status-tabs', '.status-tab:nth-of-type(2)');
  await expectAligned(page, '.status-tabs', '.status-tab.active');
});

test('卖家页平滑切换标签，已加载的空列表切回时直接显示', async ({ page }) => {
  const requests = { items: 0, reviews: 0 };
  await page.route('**/api/user/2/profile', route => route.fulfill({ json: {
    code: 200, data: { id: 2, nickname: '测试卖家', rating: 4.5, totalItems: 0, reviewCount: 0 },
  } }));
  await page.route(url => ['/api/user/2/items', '/api/user/2/reviews'].includes(url.pathname), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/items')) requests.items++;
    else requests.reviews++;
    return route.fulfill({ json: { code: 200, data: { content: [], totalPages: 0, totalElements: 0 } } });
  });
  await page.goto('/seller/2');
  await expect.poll(() => requests.reviews).toBe(1);
  await expectAligned(page, '.tab-bar', '.tab-btn.active');
  await expectSmoothMove(page, '.tab-bar', '.tab-btn:nth-of-type(2)');
  await expectAligned(page, '.tab-bar', '.tab-btn.active');
  await expect(page.getByText('暂无评价', { exact: true })).toBeVisible();
  await expectSmoothMove(page, '.tab-bar', '.tab-btn:nth-of-type(1)');
  await expectAligned(page, '.tab-bar', '.tab-btn.active');
  await expect(page.getByText('暂无在售商品', { exact: true })).toBeVisible();
  await expect(page.locator('.tab-content .loading-container')).toHaveCount(0);
  expect(requests).toEqual({ items: 1, reviews: 1 });
});

test('减少动态效果时各导航标识直接对齐到选择项', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/items');
  await expectAligned(page, '.category-row', '.category-chip.active');
  await page.getByRole('button', { name: '筛选分类：运动户外', exact: true }).click();
  await page.locator('.sort-option').last().click();
  await expectAligned(page, '.category-row', '.category-chip.active');
  await expectAligned(page, '.items-sort', '.sort-option.active');
  const durations = await page.locator('.navigation-indicator:visible').evaluateAll(markers =>
    markers.map(marker => getComputedStyle(marker).transitionDuration),
  );
  expect(durations.every(duration => duration === '0s')).toBe(true);
});
