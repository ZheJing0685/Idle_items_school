// @ts-nocheck
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

const mockRoute = {
  params: {},
  fullPath: '/',
  query: {},
  path: '/',
  matched: [],
  meta: {},
};
const mockPush = vi.fn();

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  createRouter: vi.fn(() => ({
    beforeEach: vi.fn(),
    afterEach: vi.fn(),
    isReady: vi.fn(() => Promise.resolve()),
  })),
  createWebHistory: vi.fn(),
  RouteRecordRaw: null,
}));

vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const mockCarbonStats = vi.hoisted(() => ({
  mockGetStats: vi.fn().mockResolvedValue({ data: null }),
}));

const mockGetHotItems = vi.hoisted(() => vi.fn().mockResolvedValue({ code: 200, data: [] }));
const mockGetItems = vi.hoisted(() => vi.fn());
const categoryTree = [];

const mockApiCategory = vi.hoisted(() => ({
  mockFetchAll: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/api', () => ({
  default: {
    category: { fetchAll: mockApiCategory.mockFetchAll },
    carbon: { getStats: mockCarbonStats.mockGetStats },
    item: { getHotItems: mockGetHotItems, getItems: mockGetItems },
  },
}));

vi.mock('@/store/category', () => ({
  useCategoryStore: () => ({
    categories: [],
    flatCategories: [],
    categoryTree,
    loaded: true,
    error: null,
    fetchAll: mockApiCategory.mockFetchAll,
    getCategoryIcon: (name) => '',
  }),
}));

vi.mock('@/store/user', () => ({
  useUserStore: () => ({
    user: null,
    isLoggedIn: false,
  }),
}));

let Home;
beforeAll(async () => {
  const mod = await import('@/modules/market/pages/Home.vue');
  Home = mod.default;
});

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  categoryTree.length = 0;
  mockGetItems.mockResolvedValue({ code: 200, data: { content: [], totalElements: 0 } });
  mockCarbonStats.mockGetStats.mockResolvedValue({ data: null });
  mockApiCategory.mockFetchAll.mockResolvedValue(undefined);
  document.body.innerHTML = '';
});

const mountHome = () => {
  return mount(Home, {
    global: {
      stubs: {
        'router-link': '<a><slot /></a>',
        teleport: '<div><slot /></div>',
        ItemSection: '<div class="item-section"><slot /></div>',
        Transition: false,
      },
    },
  });
};

describe('Home Component (TypeScript)', () => {
  it('should render home page', async () => {
    const wrapper = mountHome();
    await wrapper.vm.$nextTick();
    await new Promise(r => setTimeout(r, 50));
    expect(wrapper.text()).toContain('让闲置流动');
  });

  it('should render hero section', async () => {
    const wrapper = mountHome();
    await wrapper.vm.$nextTick();
    await new Promise(r => setTimeout(r, 50));
    expect(wrapper.text()).toContain('让校园更绿');
  });

  it('should render eco stats bar', async () => {
    const wrapper = mountHome();
    await flushPromises();
    expect(wrapper.text()).toContain('本月校园交易已减少');
    expect(wrapper.vm.carbonStatsLoaded).toBe(false);
    expect(wrapper.find('.eco-bar-text').text()).toContain('--');
  });

  it('按在售总数和一级分类实际数量展示，并保留商品发布时间', async () => {
    mockCarbonStats.mockGetStats.mockResolvedValueOnce({ data: { monthlySavingKg: 0 } });
    categoryTree.push(
      { id: 1, name: '文具', itemCount: 4 },
      { id: 2, name: '教材', itemCount: 13, children: [{ id: 3, name: '英语', itemCount: 5 }] },
    );
    mockGetItems.mockResolvedValueOnce({ code: 200, data: {
      totalElements: 17,
      content: [{ id: 92, title: '最新教材', price: 10, createdAt: new Date(Date.now() - 6 * 60000).toISOString() }],
    } });
    mockGetHotItems.mockResolvedValueOnce({
      code: 200,
      data: Array.from({ length: 12 }, (_, index) => ({
        id: index + 1, price: 80, originalPrice: 120, createdAt: new Date(Date.now() - 3 * 3600000).toISOString(),
      })),
    });
    const wrapper = mountHome();
    await flushPromises();
    expect(wrapper.find('.eco-bar-text').text()).toContain('0kg');
    expect(mockGetItems).toHaveBeenCalledWith({ page: 1, size: 15, sortBy: 'createdAt' });
    expect(wrapper.get('.hero-stat-item strong').text()).toBe('17');
    expect(wrapper.findAll('.hot-category-count').map(count => count.text())).toEqual(['13 件在售', '4 件在售']);
    expect(wrapper.vm.latestItems).toHaveLength(1);
    expect(wrapper.vm.latestItems[0]).toMatchObject({ id: 92, time: '6分钟前' });
  });

  it('价格排序将排序参数发送到商品接口', async () => {
    const wrapper = mountHome();
    await flushPromises();
    expect(wrapper.get('.hero-stat-item strong').text()).toBe('0');
    wrapper.vm.homeSort = 'priceAsc';
    await flushPromises();
    expect(mockGetItems).toHaveBeenLastCalledWith({page:1,size:15,sortBy:'priceAsc'});
    expect(wrapper.vm.loading).toBe(false);
  });

  it('商品接口出错时显示缺省数量和重试提示', async () => {
    mockGetItems.mockRejectedValueOnce(new Error('最新加载失败'));
    mockGetHotItems.mockResolvedValueOnce({ code: 200, data: [{ id: 18, title: '计算器', price: 16 }] });
    const wrapper = mountHome();
    await flushPromises();
    expect(wrapper.get('.hero-stat-item strong').text()).toBe('--');
    expect(wrapper.vm.error).toContain('物品加载失败');
    expect(wrapper.vm.latestItems).toHaveLength(0);
  });

  it('首页删除分类导航，公告下方展示商品区', async () => {
    const wrapper = mountHome();
    await flushPromises();
    expect(wrapper.findComponent({ name: 'CategoryNavigation' }).exists()).toBe(false);
    expect(wrapper.find('.categories').exists()).toBe(false);
    expect(wrapper.find('.home-products').exists()).toBe(true);
  });

  it('should have loading state', async () => {
    const wrapper = mountHome();
    expect(typeof wrapper.vm.loading).toBe('boolean');
  });

  it('should have fetchRecommendedItems method', async () => {
    const wrapper = mountHome();
    expect(typeof wrapper.vm.fetchRecommendedItems).toBe('function');
  });

  it('访客收藏时保留首页返回路径并前往登录', async () => {
    const wrapper = mountHome();
    await wrapper.vm.toggleLike(1);
    expect(wrapper.vm.likedItems.has(1)).toBe(false);
    expect(mockPush).toHaveBeenCalledWith('/login');
    expect(localStorage.getItem('redirectPath')).toBe('/');
    localStorage.removeItem('redirectPath');
    wrapper.unmount();
  });

});
