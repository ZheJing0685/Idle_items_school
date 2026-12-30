import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.describe('物品流程 E2E 测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');
  });

  test('物品列表页正确加载', async ({ page }) => {
    await expect(page).toHaveURL(/\/items/);
  });

  test('物品列表页标题存在', async ({ page }) => {
    await expect(page).toHaveTitle('浏览闲置 - 闲物校园');
  });

  test('搜索功能存在', async ({ page }) => {
    const searchInput = page.locator('.top-nav').getByRole('searchbox', { name: '搜索校园好物' });
    await expect(searchInput).toBeVisible();
    await searchInput.fill('教材');
    await searchInput.press('Enter');
    await expect(page).toHaveURL(url => url.pathname === '/items' && url.searchParams.get('keyword') === '教材');
  });

  test('分类筛选存在', async ({ page }) => {
    const categories = page.getByRole('navigation', { name: '商品分类' });
    const category = categories.getByRole('button', { name: '筛选分类：电子产品' });
    await category.click();
    await expect(category).toHaveAttribute('aria-pressed', 'true');
  });

  test('物品卡片存在', async ({ page }) => {
    const items = page.locator('.item-card');
    await expect(items.first()).toBeVisible();
  });

  test('点击物品卡片跳转详情页', async ({ page }) => {
    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/item\/\d+/);
  });
});

for (const width of [1440, 390]) {
  test(`分类菜单与唯一筛选入口在 ${width} 像素下正常工作`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.route('**/api/categories/tree', route => route.fulfill({
      json: { code: 200, data: [
        { id: 1, name: '数码产品', children: [
          { id: 11, name: '手机' },
          { id: 12, name: '电脑/平板' },
        ] },
        { id: 2, name: '书籍教材', children: [
          { id: 21, name: '专业教材' },
          { id: 22, name: '课外读物' },
        ] },
        { id: 3, name: '其他' },
      ] },
    }));
    const queries: URLSearchParams[] = [];
    await page.route(url => url.pathname === '/api/items', route => {
      queries.push(new URL(route.request().url()).searchParams);
      return route.fulfill({
        json: { code: 200, data: { content: [], totalElements: 0 } },
      });
    });
    await page.goto('/items');
    await expect(page.locator('.items-categories, .items-layout')).toHaveCount(0);
    const filters = page.getByRole('button', { name: '筛选', exact: true });
    await expect(filters).toHaveCount(1);
    const categories = page.getByRole('navigation', { name: '商品分类' });
    const navBounds = (await categories.boundingBox())!;
    const resultBounds = (await page.locator('.items-results').boundingBox())!;
    expect(resultBounds.x).toBe(navBounds.x);
    expect(resultBounds.width).toBe(navBounds.width);
    expect(resultBounds.y).toBeGreaterThan(navBounds.y + navBounds.height);
    const digital = categories.locator('#category-trigger-1');
    const books = categories.locator('#category-trigger-2');
    const digitalExpand = categories.locator('#category-expand-1');
    await digital.press('ArrowDown');
    await expect(digitalExpand).toHaveAttribute('aria-expanded', 'true');
    const digitalChildren = page.getByRole('menu', { name: '数码产品的子分类', exact: true });
    await expect(digitalChildren).toBeVisible();
    await digitalChildren.getByRole('menuitem', { name: '子分类：手机', exact: true }).click();
    await expect(digital).toHaveText('手机');
    await expect(digital).toHaveAccessibleName('筛选分类：手机');
    await expect(digital).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => queries[queries.length - 1]?.get('categoryId')).toBe('11');
    await digital.press('ArrowDown');
    await expect(digitalChildren.getByRole('menuitem', { name: '子分类：手机', exact: true })).toHaveAttribute('aria-current', 'page');
    await books.press('ArrowDown');
    await expect(digitalChildren).toHaveCount(0);
    await page.getByRole('menuitem', { name: '查看全部书籍教材' }).click();
    await expect(books).toHaveAttribute('aria-pressed', 'true');
    await expect(digital).toHaveText('数码产品');
    await expect(books).toHaveText('书籍教材');
    await expect.poll(() => queries[queries.length - 1]?.get('categoryId')).toBe('2');
    const all = categories.getByRole('button', { name: '筛选分类：全部分类', exact: true });
    await all.click();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => queries[queries.length - 1]?.has('categoryId')).toBe(false);
    await expect(categories.locator('.category-chevron')).toHaveCount(2);
    await page.goto('/items?category=1&subCategory=12&keyword=耳机');
    await expect(digital).toHaveText('电脑/平板');
    await digital.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: '子分类：电脑/平板', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => queries[queries.length - 1]?.get('categoryId')).toBe('12');
    await digital.press('Escape');
    await filters.click();
    const dialog = page.getByRole('dialog');
    await expect(page.getByLabel('最低价', { exact: true })).toHaveCount(1);
    await dialog.getByLabel('最低价', { exact: true }).fill('15');
    await dialog.getByLabel('最高价', { exact: true }).fill('60');
    await dialog.getByRole('button', { name: '确认筛选' }).click();
    await expect(filters).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog).not.toBeInViewport();
    await expect(filters).toBeFocused();
    await expect.poll(() => queries[queries.length - 1]?.get('minPrice')).toBe('15');
    expect(queries[queries.length - 1]?.get('maxPrice')).toBe('60');
    expect(queries[queries.length - 1]?.get('categoryId')).toBe('12');
    await books.press('ArrowDown');
    await page.getByRole('menuitem', { name: '子分类：专业教材', exact: true }).click();
    await expect.poll(() => queries[queries.length - 1]?.get('categoryId')).toBe('21');
    expect(queries[queries.length - 1]?.get('keyword')).toBe('耳机');
    expect(queries[queries.length - 1]?.get('minPrice')).toBe('15');
    expect(queries[queries.length - 1]?.get('maxPrice')).toBe('60');
    await expect(books).toHaveAttribute('aria-pressed', 'true');
    await expect(books).toHaveText('专业教材');
    await expect(digital).toHaveText('数码产品');
    await books.press('ArrowDown');
    await page.getByRole('menuitem', { name: '查看全部书籍教材' }).click();
    await expect(books).toHaveText('书籍教材');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

for (const hasItems of [false, true]) {
  test(`切换分类时保留${hasItems ? '已有商品' : '空状态'}，结果区与页脚保持稳定`, async ({ page }) => {
    await page.route('**/api/categories/tree', route => route.fulfill({
      json: { code: 200, data: [
        { id: 1, name: '数码产品', children: [
          { id: 11, name: '手机' },
          { id: 12, name: '相机' },
        ] },
      ] },
    }));
    let finishInitial!: () => void;
    let finishRefresh!: () => void;
    const initialGate = new Promise<void>(resolve => { finishInitial = resolve; });
    const refreshGate = new Promise<void>(resolve => { finishRefresh = resolve; });
    await page.route(url => url.pathname === '/api/items', async route => {
      const refreshing = new URL(route.request().url()).searchParams.get('categoryId') === '12';
      await (refreshing ? refreshGate : initialGate);
      const content = hasItems
        ? [{ id: refreshing ? 12 : 11, title: refreshing ? '相机商品' : '手机商品', price: 50 }]
        : [];
      return route.fulfill({ json: { code: 200, data: { content, totalElements: content.length } } });
    });
    try {
      await page.goto('/items?category=1&subCategory=11');
      await expect(page.locator('.skeleton-card')).toHaveCount(12);
      finishInitial();
      const content = page.locator(hasItems ? '.item-card-title' : '.empty-state-title');
      await expect(content).toHaveText(hasItems ? '手机商品' : '「数码产品」暂无物品');
      const footer = page.locator('footer');
      const previousFooterTop = (await footer.boundingBox())!.y;
      const previousHeight = await page.locator('.items-results').evaluate(element => element.getBoundingClientRect().height);
      const request = page.waitForRequest(request => {
        const url = new URL(request.url());
        return url.pathname === '/api/items' && url.searchParams.get('categoryId') === '12';
      });
      await page.getByRole('button', { name: '筛选分类：手机', exact: true }).press('ArrowDown');
      await page.getByRole('menuitem', { name: '子分类：相机', exact: true }).click();
      await request;
      await expect(page.locator('.skeleton-card')).toHaveCount(0);
      await expect(content).toHaveText(hasItems ? '手机商品' : '「数码产品」暂无物品');
      await expect(page.locator('.items-results')).toHaveAttribute('aria-busy', 'true');
      expect(await page.locator('.items-results').evaluate(element => element.getBoundingClientRect().height)).toBe(previousHeight);
      expect((await footer.boundingBox())!.y).toBe(previousFooterTop);
      finishRefresh();
      await expect(page.locator('.items-results')).toHaveAttribute('aria-busy', 'false');
      await expect(content).toHaveText(hasItems ? '相机商品' : '「数码产品」暂无物品');
      const category = page.getByRole('button', { name: '筛选分类：相机', exact: true });
      await expect(category).toHaveAttribute('aria-pressed', 'true');
      await category.press('ArrowDown');
      await expect(page.getByRole('menuitem', { name: '子分类：相机', exact: true })).toHaveAttribute('aria-current', 'page');
    } finally {
      finishInitial();
      finishRefresh();
    }
  });
}

test('桌面和手机筛选均提交价格区间，重置后恢复完整列表', async ({ page }) => {
  const queries: URLSearchParams[] = [];
  await page.route(url => url.pathname === '/api/items', route => {
    const params = new URL(route.request().url()).searchParams;
    queries.push(params);
    const matches = [50, 100, 150].filter(price =>
      price >= Number(params.get('minPrice') ?? 0) && price <= Number(params.get('maxPrice') ?? Infinity),
    );
    const content = matches.map(price => ({ id: price, title: '教材 ' + price, price }));
    return route.fulfill({ json: { code: 200, data: { content, totalElements: content.length } } });
  });
  await page.goto('/items');
  await expect(page.locator('.items-count')).toContainText('共 3 件');
  const toggle = page.getByRole('button', { name: '筛选', exact: true });
  await toggle.click();
  await page.getByRole('dialog', { name: '筛选条件' }).getByLabel('最低价', { exact: true }).fill('90');
  await page.getByRole('dialog', { name: '筛选条件' }).getByLabel('最高价', { exact: true }).fill('100.50');
  await page.getByRole('radio', { name: '新旧程度：八成新', exact: true }).click();
  await page.getByRole('radio', { name: '交易方式：自提', exact: true }).click();
  await page.getByRole('button', { name: '确认筛选' }).click();
  await expect(page.locator('.item-card-title')).toHaveText(['教材 100']);
  const submitted = queries[queries.length - 1];
  expect(submitted.get('minPrice')).toBe('90');
  expect(submitted.get('maxPrice')).toBe('100.5');
  expect(submitted.get('condition')).toBe('GOOD');
  expect(submitted.get('deliveryMethod')).toBe('PICKUP');
  await page.setViewportSize({ width: 390, height: 844 });
  await toggle.click();
  await page.getByRole('dialog', { name: '筛选条件' }).getByLabel('最高价', { exact: true }).fill('0');
  await page.getByRole('button', { name: '确认筛选' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '最低价不能高于最高价' })).toBeVisible();
  await page.getByRole('button', { name: '重置', exact: true }).click();
  await expect(page.locator('.items-count')).toContainText('共 3 件');
  const reset = queries[queries.length - 1];
  for (const name of ['condition', 'deliveryMethod', 'minPrice', 'maxPrice']) {
    expect(reset.has(name)).toBe(false);
  }
});

test('价格无匹配时可清除区间并保留搜索关键词', async ({ page }) => {
  await page.route(url => url.pathname === '/api/items', route => {
    const params = new URL(route.request().url()).searchParams;
    const content = !params.has('maxPrice') && params.get('keyword') === '教材'
      ? [{ id: 9, title: '数学教材', price: 35 }]
      : [];
    return route.fulfill({ json: { code: 200, data: { content, totalElements: content.length } } });
  });
  await page.goto('/items?keyword=教材');
  await expect(page.locator('.item-card-title')).toHaveText('数学教材');
  await page.getByRole('button', { name: '筛选', exact: true }).click();
  await page.getByRole('dialog', { name: '筛选条件' }).getByLabel('最高价', { exact: true }).fill('10');
  await page.getByRole('button', { name: '确认筛选' }).click();
  await page.getByRole('button', { name: '清除筛选条件' }).click();
  await expect(page.locator('.item-card-title')).toHaveText('数学教材');
});

test.describe('物品详情页E2E 测试', () => {
  test('直接打开分享地址时用分类编号补全路径，展示真实成色、配送及卖家数据', async ({ page }) => {
    await page.route('**/api/items/9', route => route.fulfill({ json: { code: 200, data: {
      id: 9, title: '教材', categoryId: 21, userId: 2, price: 19, status: 'ON_SALE',
      condition: 'GOOD', deliveryMethod: 'PICKUP', sellerItemsCount: 8, sellerRating: 0,
    } } }));
    await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: [
      { id: 20, name: '书籍', children: [{ id: 21, name: '大学教材' }] },
    ] } }));
    await page.goto('/item/9');
    await expect(page.locator('.tag-condition')).toContainText('八成新');
    await expect(page.locator('.tag-category')).toContainText('大学教材');
    await expect(page.locator('.delivery-line')).toContainText('自提');
    await expect(page.locator('.seller-info')).toContainText('已发布 8 件');
    await expect(page.locator('.seller-info')).not.toContainText('4.9');
    await expect(page.locator('.tag-eco')).toHaveCount(0);
    await page.getByRole('link', { name: '大学教材', exact: true }).click();
    await expect(page).toHaveURL('/items/category/' + encodeURIComponent('大学教材'));
  });

  test('切换到相似商品后显示对应标题、首图和收藏状态', async ({ page }) => {
    const second = { id: 2, title: '第二件商品', price: 20, coverImage: '/test-items/1.svg' };
    await page.route('**/api/items/1/related', route => route.fulfill({
      json: { code: 200, data: { similarItems: [second], sellerItems: [] } },
    }));
    await page.route('**/api/items/2', route => route.fulfill({ json: { code: 200, data: second } }));
    await page.route('**/api/favorites/2/status', route => route.fulfill({ json: { code: 200, data: true } }));
    await page.goto('/item/1');
    await page.getByRole('tab', { name: '图片 2' }).click();
    await expect(page.locator('.main-img')).toHaveAttribute('src', '/test-items/2.svg');
    await page.getByRole('link', { name: /第二件商品/ }).click();
    await expect(page).toHaveURL('/item/2');
    await expect(page.locator('.detail-title')).toHaveText(second.title);
    await expect(page.locator('.main-img')).toHaveAttribute('src', second.coverImage);
    await expect(page.locator('.related-card')).toHaveCount(0);
    await expect(page.locator('.detail-actions').getByRole('button', { name: '已收藏' })).toBeVisible();
    await page.goBack();
    await expect(page.locator('.detail-title')).toHaveText('测试物品详情');
    await expect(page.locator('.detail-actions').getByRole('button', { name: '收藏', exact: true })).toBeVisible();
  });

  test('物品详情页正确加载', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('.item-detail-page .detail-layout')).toBeVisible();
  });

  test('物品标题显示', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('.detail-title')).toHaveText('测试物品详情');
  });

  test('物品价格显示', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('.detail-price')).toHaveText('¥99.9');
  });

  test('购买按钮存在', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const buyButton = page.getByRole('button', { name: '立即下单' });
    await expect(buyButton).toBeVisible();
  });

  test('返回列表页链接', async ({ page }) => {
    await page.goto('/items', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');

    const itemCard = page.locator('.item-card').first();
    await itemCard.click();
    await page.waitForLoadState('domcontentloaded');

    const backLink = page.getByRole('link', { name: '返回列表' });
    await expect(backLink).toBeVisible();
    await backLink.click();
    await expect(page).toHaveURL('/items');
  });
});

test.describe('发布物品 E2E 测试', () => {
  test('发布页面正确加载', async ({ page }) => {
    await page.goto('/publish');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/login')) {
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
    } else {
      await expect(page).toHaveURL(/\/publish/);
    }
  });

  test('发布表单存在', async ({ page }) => {
    await page.goto('/publish');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/login')) {
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
    } else {
      await expect(page.locator('form, .el-form').first()).toBeVisible();
    }
  });

  test('标题输入框存在', async ({ page }) => {
    await page.goto('/publish');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/login')) {
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
    } else {
      const titleInput = page.getByPlaceholder(/简洁描述你的物品/);
      await expect(titleInput).toBeVisible();
    }
  });

  test('价格输入框存在', async ({ page }) => {
    await page.goto('/publish');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/login')) {
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
    } else {
      const priceInput = page.getByPlaceholder(/价格/);
      await expect(priceInput).toBeVisible();
    }
  });

  test('提交按钮存在', async ({ page }) => {
    await page.goto('/publish');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/login')) {
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
    } else {
      const submitButton = page.getByRole('button', { name: /发布|提交/ });
      await expect(submitButton).toBeVisible();
    }
  });
});
