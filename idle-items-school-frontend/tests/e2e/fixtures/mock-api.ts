import type { Page } from '@playwright/test';
import { test as base } from '@playwright/test';

// Mock data generators
const createMockItems = (count = 3) => ({
  code: 200,
  data: {
    content: Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      title: `测试物品 ${i + 1}`,
      price: (i + 1) * 50,
      condition: 'LIKE_NEW',
      categoryName: '电子产品',
      coverImage: '/favicon.svg',
      createdAt: new Date().toISOString(),
      sellerId: 1,
      sellerNickname: '测试卖家',
    })),
    totalElements: count,
    totalPages: 1,
    number: 0,
    size: 20,
  },
});

const createMockOrders = () => ({
  code: 200,
  data: {
    content: [{
      id: 1,
      orderNo: 'ORD2026001',
      orderStatus: 'COMPLETED',
      price: 100,
      itemId: 1,
      itemTitle: '测试物品',
      itemCover: '/favicon.svg',
      buyerId: 1,
      sellerId: 2,
      reviewed: false,
      createdAt: new Date().toISOString(),
    }],
    totalElements: 1,
    totalPages: 1,
  },
});

const createMockCategories = () => ({
  code: 200,
  data: [
    { id: 1, name: '电子产品', icon: '💻', parentId: null },
    { id: 2, name: '书籍教材', icon: '📚', parentId: null },
    { id: 3, name: '生活用品', icon: '🏠', parentId: null },
  ],
});

const createMockProfile = () => ({
  code: 200,
  data: {
    id: 1,
    username: 'testuser',
    nickname: '测试用户',
    email: 'test@example.com',
    role: 'STUDENT',
    verified: true,
    creditScore: 85,
    totalItems: 5,
    soldItems: 20,
    completedDeals: 18,
    rating: 4.5,
    reviewCount: 10,
    memberSince: '2024-01-15T00:00:00Z',
    bio: '这是一个测试简介',
  },
});

const createMockSellerProfile = () => ({
  code: 200,
  data: {
    id: 1,
    nickname: '测试卖家',
    verified: true,
    schoolName: '测试大学',
    creditScore: 85,
    bio: '这是一个测试简介',
    totalItems: 5,
    soldItems: 20,
    completedDeals: 18,
    rating: 4.5,
    reviewCount: 10,
    memberSince: '2024-01-15T00:00:00Z',
  },
});

export const mockTest = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const favorites = new Set<number>();
    // 给灯箱提供有固有尺寸的两张本地测试图，避免依赖网络或站点图标的尺寸。
    await page.route('**/test-items/*.svg', route => {
      const color = route.request().url().endsWith('/1.svg') ? 'teal' : 'navy';
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="100%" height="100%" fill="${color}"/></svg>`,
      });
    });

    // Vite 也会请求 /src/api/*.ts，只拦截后端接口。
    await page.route(url => url.pathname.startsWith('/api/'), async (route) => {
      const url = route.request().url();
      const path = new URL(url).pathname;

      let responseData: Record<string, unknown> = { code: 200, data: null, message: 'ok' };

      if (path.includes('/items') && !path.includes('/seller')) {
        if (path.endsWith('/related')) {
          responseData.data = { similarItems: [], sellerItems: [] };
        } else if (url.includes('/hot')) {
          responseData.data = [];
        } else if (url.includes('/recommended') || url.includes('/list') || url.includes('?')) {
          responseData = createMockItems();
        } else if (path.match(/\/items\/\d+/)) {
          responseData = {
            code: 200,
            data: {
              id: 1,
              title: '测试物品详情',
              price: 99.9,
              description: '这是一个测试物品的详细描述',
              condition: 'LIKE_NEW',
              coverImage: '/test-items/1.svg',
              images: ['/test-items/1.svg', '/test-items/2.svg'],
              categoryId: 1,
              categoryName: '电子产品',
              userId: 2,
              status: 'ON_SALE',
              sellerNickname: '测试卖家',
              createdAt: new Date().toISOString(),
              viewCount: 100,
              likeCount: 10,
            },
          };
        } else {
          responseData = createMockItems();
        }
      } else if (path.includes('/auth/login')) {
        responseData = {
          code: 200,
          data: {
            token: 'mock-jwt-token',
            refreshToken: 'mock-refresh-token',
            user: { id: 1, username: 'testuser', role: 'STUDENT', verified: true },
          },
        };
      } else if (path.includes('/auth/me') || path.includes('/user/profile')) {
        responseData = createMockProfile();
      } else if (path.includes('/categories')) {
        responseData = createMockCategories();
      } else if (path.includes('/seller/profile')) {
        responseData = createMockSellerProfile();
      } else if (path === '/api/orders/1') {
        responseData.data = createMockOrders().data.content[0];
      } else if (path === '/api/disputes/orders/1/dispute') {
        responseData.data = null;
      } else if (path === '/api/disputes/orders/1/can-dispute') {
        responseData.data = { canDispute: true, orderStatus: 'COMPLETED', orderAmount: 100 };
      } else if (path.includes('/orders')) {
        responseData = createMockOrders();
      } else if (path.includes('/chat')) {
        responseData = { code: 200, data: [] };
      } else if (path === '/api/favorites/statuses') {
        const ids = new URL(url).searchParams.get('itemIds')?.split(',').map(Number) || [];
        responseData.data = Object.fromEntries(ids.map(id => [id, favorites.has(id)]));
      } else if (path.startsWith('/api/favorites/') && path.endsWith('/status')) {
        responseData.data = favorites.has(Number(path.split('/')[3]));
      } else if (path.startsWith('/api/favorites/') && route.request().method() === 'POST') {
        const itemId = Number(path.split('/')[3]);
        favorites.add(itemId);
        responseData.data = { id: itemId, itemId, userId: 1, createdAt: new Date().toISOString() };
      } else if (path.startsWith('/api/favorites/') && route.request().method() === 'DELETE') {
        favorites.delete(Number(path.split('/')[3]));
      } else if (path.includes('/favorites')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/notifications')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/disputes')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/feedbacks')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/admin')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/verify')) {
        responseData = { code: 200, data: { status: 'NOT_SUBMITTED' } };
      } else if (path.includes('/review')) {
        responseData = { code: 200, data: { content: [], totalElements: 0 } };
      } else if (path.includes('/carbon')) {
        responseData = { code: 200, data: null };
      } else {
        responseData = { code: 200, data: [] };
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(responseData),
      });
    });

    await use(page);
  },
});
