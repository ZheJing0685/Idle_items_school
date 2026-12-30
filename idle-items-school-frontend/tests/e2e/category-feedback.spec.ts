import { expect } from '@playwright/test';
import { mockTest as test } from './fixtures/mock-api';

const feedbackPath = '**/api/categories/feedback';
const records = [
  {
    id: 5,
    userId: 1,
    feedbackType: 'BUG',
    status: 'PENDING',
    imageCount: 1,
    description: '图片预览一直在加载',
  },
  {
    id: 4,
    userId: 1,
    feedbackType: 'MISSING',
    categoryName: '书籍教材',
    status: 'ACCEPTED',
    description: '建议增加旧版教材子分类',
    adminReply: '已添加旧版教材',
  },
];

test('意见反馈提供六个入口，仅分类反馈显示子类型和关联分类', async ({
  page,
}) => {
  await page.route('**/api/categories/tree', (route) =>
    route.fulfill({
      json: { code: 200, data: [{ id: 7, name: '专业教材' }] },
    })
  );
  await page.route(feedbackPath, (route) =>
    route.fulfill({ json: { code: 200, data: null } })
  );
  await page.goto('/feedback');
  await expect(page.getByRole('heading', { name: '意见反馈' })).toBeVisible();
  const topics = page.getByRole('group', { name: '反馈类型' });
  await expect(topics.getByRole('radio')).toHaveCount(6);
  const category = page.getByRole('combobox', { name: '关联分类（可选）' });
  await expect(category).toBeHidden();
  await topics.getByRole('radio', { name: '分类反馈' }).check();
  await expect(page.getByRole('radio', { name: '缺少分类' })).toBeChecked();
  await page.getByRole('radio', { name: '分类无效' }).check();
  await page.getByRole('radio', { name: '缺少分类' }).check();
  await category.click();
  await page.getByRole('option', { name: '专业教材' }).click();
  const description = page.getByRole('textbox', { name: '详细描述' });
  await description.fill('建议增加旧版教材子分类');
  const request = page.waitForRequest(feedbackPath);
  await page.getByRole('button', { name: '提交反馈' }).click();
  const submitted = await request;
  expect(submitted.method()).toBe('POST');
  expect(submitted.postDataJSON()).toEqual({
    feedbackType: 'MISSING',
    categoryId: 7,
    description: '建议增加旧版教材子分类',
  });
  await expect(page.getByText('反馈提交成功')).toBeVisible();
  await expect(description).toHaveValue('');
  await expect(category).toBeHidden();
});

test('切换反馈类型保留描述并清除原分类，五种普通反馈分别提交', async ({
  page,
}) => {
  await page.route(feedbackPath, (route) =>
    route.fulfill({ json: { code: 200 } })
  );
  await page.goto('/feedback');
  await page.getByRole('radio', { name: '分类反馈' }).check();
  await page.getByRole('combobox', { name: '关联分类（可选）' }).click();
  await page.getByRole('option', { name: '电子产品' }).click();
  const description = page.getByRole('textbox', { name: '详细描述' });
  for (const [name, feedbackType] of Object.entries({
    功能建议: 'SUGGESTION',
    交易问题: 'TRADE',
    账号问题: 'ACCOUNT',
    其他反馈: 'OTHER',
    功能异常: 'BUG',
  })) {
    await description.fill('  发布页的商品配图无法预览  ');
    await page.getByRole('radio', { name }).check();
    await expect(page.getByRole('group', { name: '分类问题' })).toBeHidden();
    const request = page.waitForRequest(feedbackPath);
    await page.getByRole('button', { name: '提交反馈' }).click();
    expect((await request).postDataJSON()).toEqual({
      feedbackType,
      categoryId: null,
      description: '发布页的商品配图无法预览',
    });
    await expect(description).toHaveValue('');
  }
});

test('手机端校验描述、预览并移除截图，失败后可带原图重试', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let attempts = 0;
  await page.route(feedbackPath, (route) => {
    attempts++;
    return route.fulfill({
      json:
        attempts === 1
          ? { code: 400, message: '提交失败，请重试' }
          : { code: 200 },
    });
  });
  await page.goto('/feedback');
  const submit = page.getByRole('button', { name: '提交反馈' });
  const description = page.getByRole('textbox', { name: '详细描述' });
  await description.fill('     ');
  await submit.click();
  await expect(page.getByText('请填写详细描述')).toBeVisible();
  expect(attempts).toBe(0);
  // WebKit 的网络记录会省略 multipart 中的 Blob 内容，在发送前读取实际表单。
  const submissions = await page.evaluateHandle(async () => {
    // @ts-expect-error 浏览器通过 Vite 加载运行中的请求实例。
    const { default: client } = await import('/src/api/config/axios.ts');
    const forms: FormData[] = [];
    client.interceptors.request.use((config: import('axios').InternalAxiosRequestConfig) => {
      if (config.data instanceof FormData) forms.push(config.data);
      return config;
    });
    return forms;
  });
  await description.fill('选择商品封面后一直在加载');
  await page
    .locator('.editor input[type=file]')
    .setInputFiles(['public/campus.png', 'public/campus.png']);
  await page.getByRole('button', { name: '移除截图 2' }).click();
  await page.getByRole('radio', { name: '功能建议' }).check();
  await expect(page.getByRole('img', { name: '截图 1' })).toBeVisible();
  await expect(page.getByRole('img', { name: '截图 2' })).toHaveCount(0);
  await submit.click();
  await expect(page.getByText('提交失败，请重试')).toBeVisible();
  await expect(description).toHaveValue('选择商品封面后一直在加载');
  const request = page.waitForRequest(feedbackPath);
  await submit.click();
  const body = (await request).postDataBuffer()?.toString('utf-8');
  expect(body).toContain('name="feedback"');
  expect(body?.match(/name="images"/g)).toHaveLength(1);
  const payloads = await submissions.evaluate(forms => Promise.all(forms.map(async form => {
    const feedback = form.get('feedback');
    if (!(feedback instanceof Blob)) throw new Error('缺少反馈内容');
    return JSON.parse(await feedback.text());
  })));
  expect(payloads).toHaveLength(2);
  expect(payloads[0]).toMatchObject({
    feedbackType: 'SUGGESTION',
    description: '选择商品封面后一直在加载',
  });
  expect(payloads[1]).toEqual(payloads[0]);
  await expect(page.getByRole('img', { name: '截图 1' })).toHaveCount(0);
  await expect(description).toHaveValue('');
  expect(attempts).toBe(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});

test('我的反馈显示历史分类、新反馈与回复，截图按需查看', async ({ page }) => {
  await page.route('**/api/categories/feedback/my**', (route) =>
    route.fulfill({
      json: {
        code: 200,
        data: { content: records, totalElements: records.length },
      },
    })
  );
  await page.route('**/api/categories/feedback/5/images/0', (route) =>
    route.fulfill({ path: 'public/campus.png' })
  );
  await page.goto('/feedback');
  await page.getByRole('link', { name: '我的反馈' }).click();
  await expect(page.getByText('缺少分类 · 书籍教材')).toBeVisible();
  await expect(page.getByText('已添加旧版教材')).toBeVisible();
  await page.getByRole('button', { name: /查看截图/ }).click();
  await expect(page.locator('.el-image-viewer__img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.el-image-viewer__img')).toHaveCount(0);
  await page.getByRole('button', { name: '提交新反馈' }).click();
  await expect(page.getByRole('heading', { name: '意见反馈' })).toBeVisible();
});

test('后台可以按反馈类型与状态组合筛选并审核带截图的反馈', async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: {
        code: 200,
        data: { id: 11, role: 'ADMIN', username: '测试管理员' },
      },
    })
  );
  await page.route('**/api/admin/categories/feedback?**', (route) => {
    const query = new URL(route.request().url()).searchParams;
    const content = records.filter(
      (entry) =>
        (!query.get('status') || entry.status === query.get('status')) &&
        (!query.get('feedbackType') ||
          entry.feedbackType === query.get('feedbackType'))
    );
    return route.fulfill({
      json: { code: 200, data: { content, totalElements: content.length } },
    });
  });
  await page.route('**/api/admin/categories/feedback/5/review', (route) =>
    route.fulfill({ json: { code: 200 } })
  );
  await page.goto('/admin/category-feedbacks');
  await expect(page.locator('.el-table').getByText('缺少分类')).toBeVisible();
  await expect(page.getByRole('combobox', { name: '反馈类型' })).toBeVisible();
  await page.locator('.type-filter').click();
  await page.getByRole('option', { name: '功能异常' }).click();
  await expect(page.locator('.el-table').getByText('缺少分类')).toHaveCount(0);
  const query = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname === '/api/admin/categories/feedback' &&
      url.searchParams.get('status') === 'PENDING'
    );
  });
  await page.getByRole('button', { name: '待处理', exact: true }).click();
  expect(new URL((await query).url()).searchParams.get('feedbackType')).toBe(
    'BUG'
  );
  await page.getByRole('button', { name: '审核', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('功能异常')).toBeVisible();
  await expect(dialog.getByText('关联分类')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /查看截图/ })).toBeVisible();
  await dialog
    .getByRole('textbox', { name: '回复内容' })
    .fill('已收到，正在处理。');
  const review = page.waitForRequest(
    '**/api/admin/categories/feedback/5/review'
  );
  await dialog.getByRole('button', { name: '确认' }).click();
  expect((await review).postDataJSON()).toEqual({
    action: 'ACCEPTED',
    reply: '已收到，正在处理。',
  });
  await expect(dialog).toBeHidden();
});
