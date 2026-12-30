import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

test('访客可浏览公开页面，进入订单时保留完整的登录返回地址', async ({ page }) => {
  let refreshCount = 0;
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { code: 401 } }));
  await page.route('**/api/auth/refresh', route => {
    refreshCount++;
    return route.fulfill({ status: 401, json: { code: 401 } });
  });
  await page.route('**/api/carbon/stats', route => route.fulfill({ status: 403, json: { code: 403 } }));

  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('.hero')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('权限不足')).toHaveCount(0);
  expect(refreshCount).toBe(1);

  const target = '/user/order/1?from=items';
  await page.goto(target, { waitUntil: 'networkidle' });
  await expect(page).toHaveURL('/login');
  await expect(page.getByPlaceholder('请输入用户名')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(refreshCount).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem('redirectPath'))).toBe(target);

  await page.getByPlaceholder('请输入用户名').fill('testuser');
  await page.getByPlaceholder('请输入密码').fill('test-password');
  const submit = page.getByRole('button', { name: '登录' });
  await page.route('**/api/auth/login', route => route.fulfill({
    status: 401, json: { code: 401, message: '登录失败' },
  }), { times: 1 });
  await submit.click();
  await expect(page.getByText('登录失败', { exact: true })).toBeVisible();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('redirectPath'))).toBe(target);
  expect(refreshCount).toBe(2);

  await submit.click();
  await expect(page).toHaveURL(target);
  await expect(page.getByText('#ORD2026001')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('redirectPath'))).toBeNull();
});

test.describe('认证流程 E2E 测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');
  });

  test('登录页面正确加载', async ({ page }) => {
    await expect(page).toHaveTitle('登录 - 闲物校园');
    await expect(page.getByPlaceholder('请输入用户名')).toBeVisible();
    await expect(page.getByPlaceholder('请输入密码')).toBeVisible();
    await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
  });

  test('表单输入功能正常', async ({ page }) => {
    const usernameInput = page.getByPlaceholder('请输入用户名');
    const passwordInput = page.getByPlaceholder('请输入密码');

    await usernameInput.fill('testuser');
    await passwordInput.fill('password123');

    await expect(usernameInput).toHaveValue('testuser');
    await expect(passwordInput).toHaveValue('password123');
  });

  test('记住我复选框功能', async ({ page }) => {
    const rememberCheckbox = page.getByRole('checkbox', { name: '记住我' });
    await rememberCheckbox.check();
    await expect(rememberCheckbox).toBeChecked();
    await rememberCheckbox.uncheck();
    await expect(rememberCheckbox).not.toBeChecked();
  });

  test('空表单提交应显示验证错误', async ({ page }) => {
    const loginButton = page.getByRole('button', { name: '登录' });
    await loginButton.click();
    await expect(page.getByText('请输入用户名', { exact: true })).toBeVisible();
    await expect(page.getByText('请输入密码', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('注册链接可正常跳转', async ({ page }) => {
    await page.getByText('立即注册').click();
    await expect(page).toHaveURL(/\/register/);
  });

  test('忘记密码链接存在', async ({ page }) => {
    const forgotLink = page.getByText('忘记密码');
    await expect(forgotLink).toBeVisible();
  });
});

test.describe('注册流程 E2E 测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register', { timeout: 60000 });
    await page.waitForLoadState('domcontentloaded');
  });

  test('注册页面正确加载', async ({ page }) => {
    await expect(page.getByText('创建账号')).toBeVisible();
    await expect(page.getByRole('button', { name: '注册', exact:true })).toBeVisible();
  });

  test('已有账号链接跳转登录页', async ({ page }) => {
    await page.getByRole('link', { name: '去登录' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
