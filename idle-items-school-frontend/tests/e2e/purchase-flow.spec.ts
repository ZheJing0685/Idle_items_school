import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.describe('购买完整流程 E2E 测试', () => {
  test('首页正确加载', async ({ page }) => {
    await page.goto('/', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL('/');
    await expect(page.locator('h1, h2').first()).toBeVisible();
  });

  test('手机点击和桌面键盘操作首页收藏时都停留在首页', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const homeCard = page.locator('.home-item-card').first();
    const favorite = homeCard.getByRole('button', { name: '收藏', exact: true });
    await expect(favorite).toBeVisible();
    await favorite.click();
    const unfavorite = homeCard.getByRole('button', { name: '取消收藏' });
    await expect(unfavorite).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await unfavorite.press('Space');
    await expect(favorite).toBeVisible();
    await favorite.press('Enter');
    await expect(unfavorite).toBeVisible();
    await expect(page).toHaveURL('/');
  });

  test('首页提供发现入口', async ({ page }) => {
    await page.goto('/', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const exploreButton = page.locator('.top-nav').getByRole('link', { name: '分类' });
    await expect(exploreButton).toBeVisible();
  });

  test('首页提供发布入口', async ({ page }) => {
    await page.goto('/', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const publishButton = page.locator('.top-nav').getByRole('link', { name: '发布' });
    await expect(publishButton).toBeVisible();
    await expect(publishButton).toHaveAttribute('href', '/publish');
  });

  test('从首页跳转到物品列表', async ({ page }) => {
    await page.goto('/', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const exploreButton = page.locator('.top-nav').getByRole('link', { name: '分类' });
    await exploreButton.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/items/);
  });

  test('物品列表页显示物品', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const items = page.locator('.item-card');
    await expect(items.first()).toBeVisible();
  });

  test('点击物品进入详情页', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/item\/\d+/);
  });

  test('物品详情页显示完整信息', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('.item-detail-page .detail-layout')).toBeVisible();
    await expect(page.locator('.detail-title')).toHaveText('测试物品详情');
    await expect(page.locator('.detail-price')).toHaveText('¥99.9');
  });

  test('首页收藏后列表刷新仍生效，详情取消同步回首页', async ({ page }) => {
    await page.goto('/');
    const hot = page.locator('.home-item-card').first();
    await hot.getByRole('button', { name: '收藏', exact: true }).click();
    await expect(hot.getByRole('button', { name: '取消收藏' })).toBeVisible();
    await page.goto('/items');
    const card = page.locator('.item-card').first();
    await expect(card.getByRole('button', { name: '取消收藏' })).toBeVisible();
    await page.reload();
    await expect(card.getByRole('button', { name: '取消收藏' })).toBeVisible();
    await card.click();
    const actions = page.locator('.detail-actions');
    await actions.getByRole('button', { name: '已收藏' }).click();
    await expect(actions.getByRole('button', { name: '收藏', exact: true })).toBeEnabled();
    const checked = page.waitForResponse(response => response.url().includes('/api/favorites/statuses'));
    await page.goto('/');
    await checked;
    await expect(hot.getByRole('button', { name: '收藏', exact: true })).toBeEnabled();
  });

  test('联系卖家功能可用', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const contactBtn = page.getByRole('button', { name: '私聊' });
    await expect(contactBtn).toBeVisible();
  });

  test('购买弹窗校验表单，确认后只提交当前商品和收货信息', async ({ page }) => {
    const orders: unknown[] = [];
    await page.route('**/api/orders', route => {
      if (route.request().method() !== 'POST') return route.fallback();
      orders.push(route.request().postDataJSON());
      return route.fulfill({ json: { code: 200, data: { id: 1 } } });
    });
    await page.goto('/item/1');
    await page.locator('.detail-actions').getByRole('button', { name: '立即下单' }).click();
    const dialog = page.getByRole('dialog', { name: '确认购买' });
    const confirm = dialog.getByRole('button', { name: '确认下单' });
    await confirm.click();
    await expect(page.getByText('请输入收货人姓名', { exact: true })).toBeVisible();
    await dialog.getByPlaceholder('请输入收货人姓名').fill(' 王同学 ');
    const phone = dialog.getByPlaceholder('请输入手机号');
    await phone.fill('123');
    await dialog.getByPlaceholder('请输入详细地址（校区、宿舍楼等）').fill(' 北区三号楼 ');
    await confirm.click();
    await expect(page.getByText('请输入正确的手机号')).toBeVisible();
    expect(orders).toHaveLength(0);
    await phone.fill('13800138000');
    await confirm.click();
    await expect(page).toHaveURL('/user/orders');
    expect(orders).toEqual([{
      itemId: 1, buyerName: '王同学', buyerPhone: '13800138000', buyerAddress: '北区三号楼',
    }]);
  });

  test('举报需填写原因，提交时仅发送当前商品和去掉首尾空格的原因', async ({ page }) => {
    const reports: unknown[] = [];
    await page.route('**/api/items/1/reports', route => {
      reports.push(route.request().postDataJSON());
      return route.fulfill({ json: { code: 200, data: null } });
    });
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const reportBtn = page.getByRole('button', { name: /举报|Report/ });
    await expect(reportBtn).toBeVisible();
    await reportBtn.click();
    const dialog = page.getByRole('dialog', { name: '举报物品' });
    const reason = dialog.getByLabel('举报原因');
    const submit = dialog.getByRole('button', { name: '提交举报' });
    await reason.fill('   ');
    await expect(submit).toBeDisabled();
    await reason.fill('  图片与描述不符  ');
    await submit.click();
    await expect(dialog).toBeHidden();
    expect(reports).toEqual([{ reason: '图片与描述不符' }]);
    await expect(page.getByText('举报已提交，等待管理员审核')).toBeVisible();
  });

  test('分享复制当前物品链接并去掉来源参数', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (url: string) => { document.body.dataset.copied = url; } },
      });
    });
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const shareBtn = page.getByRole('button', { name: /分享|Share/ });
    await expect(shareBtn).toBeVisible();
    await page.goto('/item/1?from=home#images');
    await shareBtn.click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', page.url().split('?')[0]);
  });

  test('剪贴板不可用时分享弹窗提供可手动复制的链接', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.goto('/item/1');
    await page.getByRole('button', { name: '分享' }).click();
    const dialog = page.getByRole('dialog', { name: '分享物品' });
    await expect(dialog.getByLabel('物品链接')).toHaveValue(page.url());
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('访客举报先登录并保留返回路径', async ({ page }) => {
    await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { code: 401 } }));
    await page.route('**/api/auth/refresh', route => route.fulfill({ status: 401, json: { code: 401 } }));
    await page.goto('/item/1?from=home');
    await page.getByRole('button', { name: '举报' }).click();
    await expect(page).toHaveURL('/login');
    expect(await page.evaluate(() => localStorage.getItem('redirectPath'))).toBe('/item/1?from=home');
  });

  test('管理员从待处理列表核实举报并下架商品', async ({ page }) => {
    await page.route('**/api/auth/me', route => route.fulfill({
      json: { code: 200, data: { id: 3, username: 'admin', role: 'ADMIN', verified: true } },
    }));
    const report = {
      id: 4, itemId: 1, itemTitle: '教材', reporterId: 2, reason: '图片与描述不符',
      status: 'PENDING', createdAt: new Date().toISOString(),
    };
    const actions: unknown[] = [];
    await page.route('**/api/admin/item-reports**', route => {
      const request = route.request();
      if (request.method() === 'POST') {
        actions.push({ path: new URL(request.url()).pathname, data: request.postDataJSON() });
        report.status = 'TAKEN_DOWN';
        return route.fulfill({ json: { code: 200, data: report } });
      }
      const status = new URL(request.url()).searchParams.get('status');
      const content = report.status === status ? [report] : [];
      return route.fulfill({ json: { code: 200, data: { content, totalElements: content.length } } });
    });
    await page.goto('/admin/item-reports');
    await expect(page.getByText('图片与描述不符')).toBeVisible();
    await page.getByRole('button', { name: '下架物品' }).click();
    await page.getByRole('button', { name: '确认下架' }).click();
    await expect(page.getByText('图片与描述不符')).toHaveCount(0);
    expect(actions).toEqual([{ path: '/api/admin/item-reports/4/review', data: { action: 'TAKE_DOWN' } }]);
    await page.getByRole('button', { name: '已下架', exact: true }).click();
    await expect(page.getByText('图片与描述不符')).toBeVisible();
  });

  test('卖家信息区域存在', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const sellerInfo = page.locator('.seller-info, [class*="seller"]');
    await expect(sellerInfo.first()).toBeVisible();
  });

  test('商品描述区域存在', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const desc = page.locator('.detail-desc');
    await expect(desc.first()).toBeVisible();
  });

  test('图片轮播功能存在', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await page.getByRole('button', { name: '查看大图，共 2 张' }).click();
    const gallery = page.getByRole('dialog', { name: '图片灯箱' });
    const image = gallery.getByRole('img', { name: '测试物品详情' });
    await expect(image).toBeVisible();
    await image.evaluate((element: HTMLImageElement) => element.decode());
    await gallery.getByRole('button', { name: '下一张图片' }).click();
    await expect(image).toHaveAttribute('src', '/test-items/2.svg');
    await expect(gallery.getByText('2 / 2')).toBeVisible();
    await image.evaluate((element: HTMLImageElement) => element.decode());
    await gallery.getByRole('button', { name: '上一张图片' }).click();
    await expect(image).toHaveAttribute('src', '/test-items/1.svg');
    await expect(gallery.getByText('1 / 2')).toBeVisible();
  });

  test('底部导航栏存在', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const footer = page.locator('footer, .footer, [class*="bottom-nav"]');
    await expect(footer.first()).toBeVisible();
  });

  test('页面响应式布局正常', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const items = page.locator('.item-card');
    await expect(items.first()).toBeVisible();
  });
});
