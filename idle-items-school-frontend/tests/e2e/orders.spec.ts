import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.describe('订单流程 E2E 测试', () => {
  test('订单列表页正确加载', async ({ page }) => {
    await page.goto('/orders');
    await expect(page).toHaveURL('/user/orders');
    await expect(page.getByText('订单号：ORD2026001')).toBeVisible();
  });

  test('订单列表页标题存在', async ({ page }) => {
    await page.goto('/orders');
    await expect(page.getByRole('heading', { name: '我的订单' })).toBeVisible();
  });

  test('订单标签页存在', async ({ page }) => {
    await page.goto('/orders');
    const tabs = page.locator('.filter-tabs');
    await expect(tabs.getByRole('button', { name: /全部/ })).toBeVisible();
    await expect(tabs.getByRole('button', { name: '已完成' })).toBeVisible();
  });

  test('卖家从待发货切换到全部后，刷新页面仍可查看所有状态', async ({ page }) => {
    const statuses: (string | null)[] = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname === '/api/orders/seller') statuses.push(url.searchParams.get('status'));
    });
    await page.goto('/user/orders?view=seller&status=PENDING_SHIPMENT');
    const all = page.locator('.filter-tabs').getByRole('button', { name: /全部/ });
    await expect(page.getByText('订单号：ORD2026001')).toBeVisible();
    await all.click();
    await expect(page).toHaveURL('/user/orders?view=seller');
    await expect.poll(() => statuses).toEqual(['PENDING_SHIPMENT', null]);
    await page.reload();
    await expect(all).toHaveClass(/active/);
    await expect.poll(() => statuses).toEqual(['PENDING_SHIPMENT', null, null]);
  });

  test('订单详情页正确加载', async ({ page }) => {
    await page.goto('/user/order/1');
    await expect(page.getByRole('heading', { name: '订单详情' })).toBeVisible();
    await expect(page.getByText('#ORD2026001')).toBeVisible();
    await expect(page.getByRole('img', { name: '测试物品' })).toHaveAttribute('src', '/favicon.svg');
    const disputeButton = page.getByRole('button', { name: '申请纠纷' });
    await expect(page.locator('.detail-panel .el-loading-mask')).toBeHidden();
    // 等 WebKit 完成滚动后再点击，避免鼠标落到按钮外的卡片上。
    await disputeButton.scrollIntoViewIfNeeded();
    await expect(disputeButton).toBeInViewport({ ratio: 1 });
    await disputeButton.click();
    await expect(page).toHaveURL('/user/create-dispute/1');
    await expect(page.getByRole('heading', { name: '申请纠纷' })).toBeVisible();
    await expect(page.locator('.order-info-card .price')).toHaveText('¥100');
  });

  test('订单状态显示', async ({ page }) => {
    await page.goto('/user/order/1');
    await expect(page.locator('.order-status-bar .status-badge')).toHaveText('已完成');
  });
});

test.describe('用户中心 E2E 测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/user');
  });

  test('用户中心页正确加载', async ({ page }) => {
    await expect(page).toHaveURL('/user');
    await expect(page).toHaveTitle(/个人中心/);
  });

  test('用户信息显示', async ({ page }) => {
    await expect(page.locator('.profile-user-info .profile-name')).toContainText('测试用户');
    await expect(page.locator('.profile-verified')).toHaveText('已认证');
  });

  test('导航菜单存在', async ({ page }) => {
    const navigation = page.locator('.account-shortcuts');
    await expect(navigation).toBeVisible();
    await navigation.getByRole('link', { name: '买到的订单' }).click();
    await expect(page).toHaveURL('/user/orders');
  });
});

test.describe('收藏列表 E2E 测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/user/favorites');
  });

  test('收藏页正确加载', async ({ page }) => {
    await expect(page).toHaveURL('/user/favorites');
    await expect(page).toHaveTitle(/我的收藏/);
  });

  test('收藏页面标题存在', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '我的收藏' })).toBeVisible();
  });

  test('收藏列表为空时显示空状态', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '您还没有收藏任何物品' })).toBeVisible();
  });
});
