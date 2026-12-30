import { expect, type Page } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

type PaintSample = { path: string; opacity: number; empty: boolean };
type RecordingWindow = typeof window & {
  stopNavigationRecording: () => PaintSample[];
};

async function recordNavigation(page: Page, link: string, destination: string) {
  await page.evaluate(() => {
    const samples: PaintSample[] = [];
    let frame = 0;
    function sample() {
      const container = document.querySelector('.admin-content') || document.querySelector('#main-content');
      let element = container?.firstElementChild;
      const empty = !element;
      let opacity = empty ? 0 : 1;
      while (element) {
        opacity *= Number(getComputedStyle(element).opacity);
        element = element.parentElement;
      }
      samples.push({ path: location.pathname, opacity, empty });
      frame = requestAnimationFrame(sample);
    }
    (window as RecordingWindow).stopNavigationRecording = () => {
      cancelAnimationFrame(frame);
      return samples;
    };
    sample();
  });
  await page.locator(link).click();
  await page.waitForFunction(selector => {
    let element = document.querySelector(selector);
    if (!element) return false;
    while (element) {
      if (Number(getComputedStyle(element).opacity) < 0.99) return false;
      if (element.matches('.fade-enter-active, .fade-leave-active, .page-fade-enter-active, .page-fade-leave-active')) return false;
      element = element.parentElement;
    }
    return true;
  }, destination);
  const samples = await page.evaluate(() => (window as RecordingWindow).stopNavigationRecording());
  expect(samples.filter(sample => sample.empty), '页面切换期间出现了空白内容区').toEqual([]);
  expect(samples.filter(sample => sample.opacity < 0.95), '页面切换期间整块内容淡出至透明').toEqual([]);
}

test('前台在浏览、发布、订单和首页之间切换时保持内容可见', async ({ page }) => {
  await page.goto('/items');
  await expect(page.locator('.items-results')).toHaveAttribute('aria-busy', 'false');
  await recordNavigation(page, '.top-nav a[href="/publish"]', '.publish-page');
  await recordNavigation(page, '.top-nav a[href="/user/orders"]', '.orders-page');
  await recordNavigation(page, '.top-nav a[href="/publish"]', '.publish-page');
  await recordNavigation(page, '.top-nav a[href="/"]', '.home');
  await recordNavigation(page, '.top-nav a[href="/items"]', '.items-page');
});

test('后台切换管理页面时保持内容可见', async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { code: 200, data: { id: 3, username: 'admin', role: 'ADMIN', verified: true } },
  }));
  await page.goto('/admin/users');
  await expect(page.locator('.user-management')).toBeVisible();
  await recordNavigation(page, '.admin-sidebar a[href="/admin/items"]', '.item-management');
  await recordNavigation(page, '.admin-sidebar a[href="/admin/orders"]', '.order-management');
  await recordNavigation(page, '.admin-sidebar a[href="/admin/categories"]', '.category-management');
});

test('手机端切换订单、个人中心和发布页面时保持内容可见', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.home-products-grid')).toHaveAttribute('aria-busy', 'false');
  await recordNavigation(page, '.bottom-bar a[href="/user/orders"]', '.orders-page');
  await recordNavigation(page, '.bottom-bar a[href="/user"]', '.mobile-account-title');
  await recordNavigation(page, '.account-shortcuts a[href="/user/items"]', '.user-center-page .items-page');
  await recordNavigation(page, '.mobile-subpage-header a[href="/publish"]', '.publish-page');
  await recordNavigation(page, '.publish-header button[aria-label="返回"]', '.user-center-page .items-page');
  await recordNavigation(page, '.mobile-subpage-header a[href="/user"]', '.mobile-account-title');
  await recordNavigation(page, '.bottom-bar a[href="/"]', '.home');
});
