import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

const categories = [
  { id: 1, name: '数码产品', children: ['手机', '电脑/平板', '耳机/音响', '相机', '外设'].map((name, index) => ({ id: 11 + index, name })) },
  { id: 2, name: '书籍教材', children: [{ id: 21, name: '大学教材' }] },
  { id: 3, name: '服饰鞋包', children: [{ id: 31, name: '鞋包' }] },
  { id: 4, name: '生活用品', children: [{ id: 41, name: '宿舍用品' }] },
  { id: 5, name: '运动户外', children: [{ id: 51, name: '运动装备' }] },
  { id: 6, name: '虚拟物品', children: [{ id: 61, name: '游戏道具' }] },
  { id: 7, name: '其他', children: [] },
];

test.beforeEach(async ({ page }) => {
  await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: categories } }));
});

for (const width of [390, 834, 1440, 1920]) {
  test(width + ' 像素下首页空状态居中，内容与环保信息对齐', async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 970 });
    await page.route(url => url.pathname === '/api/items', route => route.fulfill({
      json: { code: 200, data: { content: [], totalElements: 0 } },
    }));
    await page.goto('/');
    const empty = page.locator('.home-empty');
    await expect(empty).toBeVisible();
    await expect(empty.getByRole('heading', { name: '暂无在售物品' })).toBeVisible();
    await expect(empty.getByRole('link', { name: '发布闲置' })).toHaveAttribute('href', '/publish');
    await expect(page.getByRole('navigation', { name: '商品分类' })).toHaveCount(0);
    const banner = (await page.locator('.hero').boundingBox())!;
    const header = (await page.locator('.home-feed-header').boundingBox())!;
    const panel = (await empty.boundingBox())!;
    const title = (await empty.getByRole('heading').boundingBox())!;
    const eco = (await page.locator('.eco-bar').boundingBox())!;
    expect(panel.x).toBe(banner.x);
    expect(panel.width).toBe(banner.width);
    expect(header.y - banner.y - banner.height).toBe(width === 390 ? 18 : 22);
    expect(Math.abs(title.x + title.width / 2 - panel.x - panel.width / 2)).toBeLessThan(1);
    expect(eco.x).toBe(panel.x);
    expect(eco.width).toBe(panel.width);
    expect(eco.y - panel.y - panel.height).toBe(width === 390 ? 20 : 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await empty.getByRole('link', { name: '发布闲置' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/publish');
    await expect(page.locator('.publish-page')).toBeVisible();
  });
}

for (const width of [390, 1440]) {
  test(width + ' 像素下排序标识居中，并平滑移动到选中的标签', async ({ page }) => {
    await page.setViewportSize({ width, height: 970 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const indicator = page.locator('.home-sort-indicator');
    await expect(indicator).toBeVisible();
    await expect(indicator).toHaveCount(1);
    const centerOffset = () => page.evaluate(() => {
      const marker = document.querySelector('.home-sort-indicator')!.getBoundingClientRect();
      const button = document.querySelector('.home-feed-header button.active')!.getBoundingClientRect();
      return Math.abs(marker.x + marker.width / 2 - button.x - button.width / 2);
    });
    await expect.poll(centerOffset).toBeLessThan(1);
    const positions = await page.evaluate(async () => {
      const marker = document.querySelector('.home-sort-indicator')!;
      const samples = [marker.getBoundingClientRect().left];
      document.querySelector<HTMLButtonElement>('.home-feed-controls button')!.click();
      const start = performance.now();
      await new Promise<void>(resolve => {
        function sample() {
          samples.push(marker.getBoundingClientRect().left);
          if (performance.now() - start < 400) requestAnimationFrame(sample);
          else resolve();
        }
        requestAnimationFrame(sample);
      });
      return samples;
    });
    const start = positions[0];
    const end = positions[positions.length - 1];
    expect(end).toBeGreaterThan(start + 30);
    expect(positions.some(position => position > start + 1 && position < end - 1)).toBe(true);
    await expect.poll(centerOffset).toBeLessThan(1);
    await page.locator('.home-feed-controls button').click();
    await expect(page.locator('.home-feed-controls button')).toHaveText('价格从高到低');
    await expect.poll(centerOffset).toBeLessThan(1);
    await page.setViewportSize({ width: width === 390 ? 1440 : 390, height: 970 });
    await expect.poll(centerOffset).toBeLessThan(1);
    await page.getByRole('button', { name: '最新发布', exact: true }).press('Enter');
    await expect.poll(centerOffset).toBeLessThan(1);
  });
}

test('减少动态效果时排序标识直接定位到所选标签', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const marker = page.locator('.home-sort-indicator');
  await expect(marker).toBeVisible();
  expect(await marker.evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
  await page.locator('.home-feed-controls button').click();
  await expect.poll(() => page.evaluate(() => {
    const indicator = document.querySelector('.home-sort-indicator')!.getBoundingClientRect();
    const active = document.querySelector('.home-feed-header button.active')!.getBoundingClientRect();
    return Math.abs(indicator.x + indicator.width / 2 - active.x - active.width / 2);
  })).toBeLessThan(1);
});

test('点击父分类直接筛选全部商品，悬停仍能展开双列子分类', async ({ page }) => {
  await page.goto('/items');
  const trigger = page.getByRole('button', { name: '筛选分类：数码产品', exact: true });
  const request = page.waitForRequest(url => new URL(url.url()).pathname === '/api/items' && new URL(url.url()).searchParams.get('categoryId') === '1');
  await trigger.click();
  await request;
  await expect(trigger).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.getByRole('heading', { name: '浏览闲置', exact: true }).hover();
  await trigger.hover();
  const menu = page.getByRole('menu', { name: '数码产品的子分类' });
  const expand = page.locator('#category-expand-1');
  await expect(expand).toHaveAttribute('aria-expanded', 'true');
  await expect(menu).toHaveAttribute('id', await expand.getAttribute('aria-controls') as string);
  const phone = await menu.getByRole('menuitem', { name: '子分类：手机', exact: true }).boundingBox();
  const tablet = await menu.getByRole('menuitem', { name: '子分类：电脑/平板', exact: true }).boundingBox();
  expect(phone!.y).toBe(tablet!.y);
  expect(tablet!.x).toBeGreaterThan(phone!.x);
  await menu.getByRole('menuitem', { name: '查看全部数码产品' }).click();
  await expect(trigger).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('分类面板支持方向键、首尾定位、Escape 返回以及键盘进入子分类', async ({ page }) => {
  await page.goto('/items');
  const trigger = page.getByRole('button', { name: '筛选分类：数码产品', exact: true });
  await trigger.focus();
  await trigger.press('ArrowDown');
  const all = page.getByRole('menuitem', { name: '查看全部数码产品' });
  await expect(all).toBeFocused();
  await all.press('ArrowDown');
  const phone = page.getByRole('menuitem', { name: '子分类：手机', exact: true });
  await expect(phone).toBeFocused();
  await phone.press('End');
  const peripheral = page.getByRole('menuitem', { name: '子分类：外设', exact: true });
  await expect(peripheral).toBeFocused();
  await peripheral.press('Home');
  await expect(all).toBeFocused();
  await all.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(page.locator('#category-expand-1')).toHaveAttribute('aria-expanded', 'false');
  await trigger.press('ArrowDown');
  await all.press('ArrowDown');
  await phone.press('Enter');
  await expect(page.locator('#category-trigger-1')).toHaveText('手机');
  await expect(page.locator('#category-trigger-1')).toHaveAttribute('aria-pressed', 'true');
});

test('移到子菜单可以继续操作，点按外部关闭，没有子分类的入口直接筛选', async ({ page }) => {
  await page.goto('/items');
  const trigger = page.getByRole('button', { name: '筛选分类：数码产品', exact: true });
  await trigger.hover();
  await page.getByRole('menuitem', { name: '子分类：相机', exact: true }).hover();
  await expect(page.locator('#category-expand-1')).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('heading', { name: '浏览闲置', exact: true }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  const other = page.getByRole('button', { name: '筛选分类：其他', exact: true });
  await expect(other).not.toHaveAttribute('aria-haspopup');
  await other.click();
  await expect(other).toHaveAttribute('aria-pressed', 'true');
});

test('子分类较多时在面板内滚动，末项仍完整位于屏幕内', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 600 });
  const children = Array.from({ length: 30 }, (_, index) => ({ id: 100 + index, name: '数码配件分类' + (index + 1) }));
  await page.route('**/api/categories/tree', route => route.fulfill({ json: { code: 200, data: [{ id: 1, name: '数码产品', children }] } }));
  await page.goto('/items');
  await page.getByRole('button', { name: '筛选分类：数码产品', exact: true }).hover();
  const last = page.getByRole('menuitem', { name: '子分类：数码配件分类30', exact: true });
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await last.press('Escape');
  await expect(page.getByRole('button', { name: '筛选分类：数码产品', exact: true })).toBeFocused();
});

test('直接打开二级分类链接后显示选中名称，紧凑桌面宽度下文字完整可见', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 1000 });
  await page.goto('/items/category/' + encodeURIComponent('耳机/音响'));
  const trigger = page.locator('#category-trigger-1');
  await expect(trigger).toHaveText('耳机/音响');
  await expect(trigger).toHaveAccessibleName('筛选分类：耳机/音响');
  const label = trigger.locator('.category-chip-label');
  expect(await label.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
  await trigger.press('ArrowDown');
  await page.getByRole('menuitem', { name: '子分类：手机', exact: true }).click();
  await expect(trigger).toHaveText('手机');
  const request = page.waitForRequest(url => new URL(url.url()).pathname === '/api/items' && new URL(url.url()).searchParams.get('categoryId') === '1');
  await trigger.press('Enter');
  await request;
  await expect(trigger).toHaveText('数码产品');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test.describe('触屏分类导航', () => {
  test.use({ hasTouch: true });
  for (const width of [320, 390]) {
    test(width + ' 像素下点按父分类直接筛选，箭头单独开关子分类', async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await page.goto('/items');
      for (const category of ['全部分类', ...categories.map(category => category.name)]) {
        await expect(page.getByRole('button', { name: '筛选分类：' + category, exact: true })).toBeInViewport({ ratio: 1 });
      }
      const trigger = page.getByRole('button', { name: '筛选分类：数码产品', exact: true });
      const request = page.waitForRequest(url => new URL(url.url()).pathname === '/api/items' && new URL(url.url()).searchParams.get('categoryId') === '1');
      await trigger.tap();
      await request;
      await expect(trigger).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('menu')).toHaveCount(0);
      const expand = page.locator('#category-expand-1');
      await expand.tap();
      await expect(page.getByRole('menuitem', { name: '子分类：手机', exact: true })).toBeInViewport({ ratio: 1 });
      await expand.tap();
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expand.tap();
      await page.getByRole('heading', { name: '浏览闲置', exact: true }).tap();
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expand.tap();
      await page.getByRole('menuitem', { name: '子分类：手机', exact: true }).tap();
      await expect(page.locator('#category-trigger-1')).toHaveText('手机');
      await expect(page.locator('#category-trigger-1')).toHaveAttribute('aria-pressed', 'true');
      const parentRequest = page.waitForRequest(url => new URL(url.url()).pathname === '/api/items' && new URL(url.url()).searchParams.get('categoryId') === '1');
      await page.locator('#category-trigger-1').tap();
      await parentRequest;
      await expect(page.locator('#category-trigger-1')).toHaveText('数码产品');
      await expect(page.getByRole('menu')).toHaveCount(0);
    });
  }
});
