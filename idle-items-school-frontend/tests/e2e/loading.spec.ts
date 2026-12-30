import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

const emptyPage = { content: [], totalElements: 0 };
const cases = [
  { name: '首页排序', path: '/', endpoint: '/api/items', root: '.home-products-grid', content: '.home-empty', trigger: '.home-feed-controls button', data: emptyPage },
  { name: '我的发布状态筛选', path: '/user/items', endpoint: '/api/items/user', root: '.items-page', content: '.items-page .empty-state', trigger: '.items-page .filter-tab:nth-child(2)', data: emptyPage },
  { name: '收藏翻页', path: '/user/favorites', endpoint: '/api/favorites', root: '.favorites-page', content: '.favorites-grid', trigger: '.favorites-page .btn-next', data: { content: [{ id: 1, itemId: 1, title: '收藏物品', price: 20 }], totalElements: 50 } },
  { name: '订单状态筛选', path: '/user/orders', endpoint: '/api/orders', root: '.orders-panel', content: '.orders-panel .empty-state', trigger: '.orders-page .filter-tab:nth-child(2)', data: emptyPage },
  { name: '纠纷状态筛选', path: '/user/disputes', endpoint: '/api/disputes', root: '.my-disputes', content: '.dispute-list .empty-state', trigger: '.stat-item.pending', data: emptyPage },
  { name: '统计刷新', path: '/admin/statistics', endpoint: '/api/admin/statistics/dashboard', root: '.statistics', content: '.charts-grid', trigger: '.date-range-bar button[title="刷新"]', data: { totalOrders: 12, totalAmount: 200, pendingOrders: 2, completedOrders: 10, orderTrend: [], orderStatusDistribution: {}, recentOrders: [] } },
  { name: '举报状态筛选', path: '/admin/item-reports', endpoint: '/api/admin/item-reports', root: '.content-card', content: '.report-row', trigger: '.status-tab:nth-child(2)', data: { content: [{ id: 1, itemId: 1, itemTitle: '举报物品', reporterId: 2, reason: '物品信息不符', status: 'PENDING', createdAt: '2026-12-29T12:00:00' }], totalElements: 1 } },
];

for (const scenario of cases) {
  test(scenario.name + '刷新期间保留当前内容和布局', async ({ page }) => {
    if (scenario.path.startsWith('/admin')) {
      await page.route('**/api/auth/me', route => route.fulfill({ json: { code: 200, data: { id: 3, username: 'admin', role: 'ADMIN', verified: true } } }));
    }
    let finishRefresh!: () => void;
    const gate = new Promise<void>(resolve => { finishRefresh = resolve; });
    let requests = 0;
    await page.route(url => url.pathname === scenario.endpoint && url.searchParams.get('size') !== '1', async route => {
      requests++;
      if (requests > 1) await gate;
      return route.fulfill({ json: { code: 200, data: scenario.data } });
    });
    try {
      await page.goto(scenario.path);
      const content = page.locator(scenario.content);
      await expect(content).toBeVisible();
      await expect(page.locator('.skeleton-card, .skeleton-shimmer, .skeleton-chart-area')).toHaveCount(0);
      const root = page.locator(scenario.root);
      const originalHeight = await root.evaluate(element => element.getBoundingClientRect().height);
      const request = page.waitForRequest(request => {
        const url = new URL(request.url());
        return url.pathname === scenario.endpoint && url.searchParams.get('size') !== '1';
      });
      await page.locator(scenario.trigger).click();
      await request;
      await expect(content).toBeVisible();
      await expect(page.locator('.skeleton-card, .skeleton-shimmer, .skeleton-chart-area')).toHaveCount(0);
      await expect(root).toHaveAttribute('aria-busy', 'true');
      expect(await root.evaluate(element => element.getBoundingClientRect().height)).toBe(originalHeight);
      if (scenario.name === '收藏翻页') await expect(page.locator('.favorites-page .pagination')).toBeVisible();
      finishRefresh();
      await expect(root).toHaveAttribute('aria-busy', 'false');
      await expect(content).toBeVisible();
    } finally {
      finishRefresh();
    }
  });
}
