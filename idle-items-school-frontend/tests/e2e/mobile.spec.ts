import { expect, type Page } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

const textbookCategory = {
  id: 1, name: '教材', level: 1, children: [{ id: 2, name: '大学教材', parentId: 1, level: 2 }],
};

async function asAdmin(page: Page) {
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { code: 200, data: { id: 3, username: 'admin', role: 'ADMIN', verified: true } },
  }));
}

async function expectPageFits(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

test('手机顶部搜索可以输入关键词，长列表可以翻页', async ({ page }) => {
  await page.route(url => url.pathname === '/api/items', route => {
    const params = new URL(route.request().url()).searchParams;
    const title = params.get('keyword') + ' 第' + params.get('page') + '页';
    const content = [{ id: 1, title, price: 35 }];
    return route.fulfill({ json: { code: 200, data: { content, totalElements: 500 } } });
  });
  await page.goto('/');
  const input = page.getByRole('searchbox', { name: '搜索校园好物' });
  await input.tap();
  await expect(input).toBeFocused();
  await input.fill('教材');
  await input.press('Enter');
  await expect(page.locator('.item-card-title')).toHaveText('教材 第1页');
  await expectPageFits(page);
  await page.locator('.el-pagination .btn-next').tap();
  await expect(page.locator('.item-card-title')).toHaveText('教材 第2页');
});

test('物品页触屏点按分类箭头可展开子分类并筛选列表', async ({ page }) => {
  await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: [textbookCategory] } }));
  await page.goto('/items');
  await page.getByRole('button', { name: '展开教材子分类' }).tap();
  const subcategory = page.getByRole('menuitem', { name: '子分类：大学教材' });
  await expect(subcategory).toBeInViewport({ ratio: 1 });
  const request = page.waitForRequest(request => {
    const url = new URL(request.url());
    return url.pathname === '/api/items' && url.searchParams.get('categoryId') === '2';
  });
  await subcategory.tap();
  await request;
  await expect(page.getByRole('button', { name: '筛选分类：大学教材' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('发布时能点选两级分类，选中后清除必填提示', async ({ page }) => {
  await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: [textbookCategory] } }));
  await page.goto('/publish');
  await page.locator('.el-cascader').tap();
  await page.locator('.el-cascader-node').getByText('教材', { exact: true }).tap();
  const child = page.locator('.el-cascader-node').getByText('大学教材');
  await expect(child).toBeInViewport({ ratio: 1 });
  await child.tap();
  await expect(page.locator('.el-cascader input').first()).toHaveValue(/大学教材/);
  await expect(page.getByText('请选择分类', { exact: true })).toHaveCount(0);
  await expectPageFits(page);
});

test('横屏浏览大图时可以切换和关闭图片', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/item/1');
  await page.getByRole('button', { name: '查看大图，共 2 张' }).tap();
  const gallery = page.getByRole('dialog', { name: '图片灯箱' });
  const image = gallery.getByRole('img', { name: '测试物品详情' });
  await image.evaluate((img: HTMLImageElement) => img.decode());
  const close = gallery.getByRole('button', { name: '关闭灯箱' });
  await expect(close).toBeInViewport({ ratio: 1 });
  await gallery.getByRole('button', { name: '下一张图片' }).tap();
  await expect(image).toHaveAttribute('src', '/test-items/2.svg');
  await expect(gallery.getByText('2 / 2')).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(gallery).toBeHidden();
});

test('个人中心导航、认证协议和底部按钮在窄屏上完整显示', async ({ page }) => {
  await page.goto('/user/orders');
  await expect(page.locator('.order-card')).toBeVisible();
  await expectPageFits(page);
  const navigation = page.getByRole('navigation', {name:'底部导航'});
  const tabs = navigation.getByRole('link');
  await expect(tabs).toHaveCount(5);
  for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 });
  await navigation.getByRole('link', {name:'我的',exact:true}).tap();
  await page.locator('.mobile-account-title').getByRole('link', {name:'设置'}).tap();
  await page.getByRole('link', {name:/校园认证/}).tap();
  await expect(page).toHaveURL(/user\/verification$/);
  await expect(page.getByText('《隐私协议》')).toBeVisible();
  await expectPageFits(page);
  await page.getByRole('link', {name:'返回个人中心'}).tap();
  await page.getByRole('link', {name:'编辑资料'}).tap();
  await expect(page.locator('.profile-form').first()).toBeVisible();
  await page.getByPlaceholder('选择生日').tap();
  const calendar = page.locator('.el-date-picker:visible');
  await expect(calendar).toBeInViewport({ ratio: 1 });
  await calendar.locator('td.available').first().tap();
  await expect(calendar).toBeHidden();
  await expectPageFits(page);
  await page.locator('.form-actions').getByRole('button', { name: '修改密码' }).tap();
  await expect(page).toHaveURL(/user\/change-password$/);
});

test('订单评价的图片和提交操作适合手机宽度', async ({ page }) => {
  await page.goto('/user/orders');
  await page.getByRole('button', { name: '评价', exact: true }).tap();
  const dialog = page.getByRole('dialog', { name: '评价商品' });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('button', { name: '提交评价' })).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: '取消' }).tap();
  await expect(dialog).toBeHidden();
});

test('联系卖家按钮完整显示，可以打开会话并返回列表', async ({ page }) => {
  const chat = { id: 7, buyerId: 1, sellerId: 2, sellerNickname: '测试卖家' };
  await page.routeWebSocket(/ws-native/, socket => socket.onMessage(() => {}));
  await page.route('**/api/user/2/profile', route => route.fulfill({
    json: { code: 200, data: { id: 2, nickname: '测试卖家', rating: 4.5 } },
  }));
  await page.route(url => url.pathname === '/api/chats', route => route.fulfill({
    json: { code: 200, data: route.request().method() === 'POST' ? chat : [chat] },
  }));
  await page.goto('/seller/2');
  const contact = page.getByRole('button', { name: '联系卖家' });
  await expect(contact).toBeVisible();
  await expect(contact).toBeInViewport({ratio:1});
  await expect(page.locator('.bottom-bar')).toBeHidden();
  const create = page.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname === '/api/chats');
  await contact.tap();
  expect(new URL((await create).url()).searchParams.toString()).toBe('sellerId=2');
  await expect(page).toHaveURL(/user\/chat[?]chatId=7/);
  await expect(page.getByPlaceholder('输入消息...')).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: '返回会话列表' }).tap();
  await page.locator('.chat-item').tap();
  await expect(page.getByPlaceholder('输入消息...')).toBeInViewport({ ratio: 1 });
});

test('聊天时选择图片会上传并发送，返回会话后图片仍可见', async ({ page }) => {
  await page.routeWebSocket(/ws-native/, socket => socket.onMessage(() => {}));
  await page.route('**/api/chats', route => route.fulfill({ json: {
    code: 200, data: [{ id: 7, buyerId: 1, sellerId: 2, sellerNickname: '测试卖家' }],
  } }));
  await page.route('**/api/upload/chat-media', route => route.fulfill({
    json: { code: 200, data: { url: '/test-items/1.svg' } },
  }));
  await page.route(url => url.pathname === '/api/chats/7/messages', route => {
    const params = new URL(route.request().url()).searchParams;
    const message = {
      id: 21, chatId: 7, senderId: 1, receiverId: Number(params.get('receiverId')),
      content: params.get('content'), messageType: params.get('messageType'), createdAt: new Date().toISOString(),
    };
    const data = route.request().method() === 'POST' ? message : { content: [] };
    return route.fulfill({ json: { code: 200, data } });
  });
  await page.goto('/user/chat?chatId=7');
  const chooseImage = page.getByTitle('发送图片');
  await expect(chooseImage).toBeInViewport({ ratio: 1 });
  const buffer = await chooseImage.screenshot();
  const picker = page.waitForEvent('filechooser');
  await chooseImage.tap();
  await (await picker).setFiles({ name: 'picture.png', mimeType: 'image/png', buffer });
  const picture = page.locator('.message-image img');
  await expect(picture).toHaveAttribute('src', '/test-items/1.svg');
  await page.getByRole('button', { name: '返回会话列表' }).tap();
  await expect(page.locator('.chat-item')).toContainText('[图片]');
  await page.locator('.chat-item').tap();
  await expect(picture).toHaveCount(1);
  await expectPageFits(page);
});

test('手机后台可展开导航、切换页面和关闭菜单', async ({ page }) => {
  await asAdmin(page);
  await page.goto('/admin/item-reports');
  const menu = page.getByRole('button', { name: '打开管理导航' });
  await menu.tap();
  await page.getByRole('link', { name: '纠纷管理' }).tap();
  await expect(page.locator('.dispute-management')).toBeVisible();
  await expect(page.locator('.admin-sidebar')).toBeHidden();
  await expectPageFits(page);
  await menu.tap();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
});

test('后台日志选择日期范围时，日历和表格都留在屏幕内', async ({ page }) => {
  await asAdmin(page);
  await page.goto('/admin/logs');
  await page.getByPlaceholder('开始日期').tap();
  const calendar = page.locator('.el-date-range-picker:visible');
  await expect(calendar).toBeInViewport({ ratio: 1 });
  await expectPageFits(page);
  await calendar.locator('td.available').nth(2).tap();
  await calendar.locator('td.available').nth(8).tap();
  await expect(calendar).toBeHidden();
  await expect(page.getByPlaceholder('结束日期')).not.toHaveValue('');
  await expectPageFits(page);
});
