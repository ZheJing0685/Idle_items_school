// @ts-nocheck
import { describe, it, expect, vi, beforeEach, beforeAll, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import { reactive } from 'vue';

// Mock route
const mockRoute = reactive({
  query: {},
  params: {},
  path: '/items',
  name: 'Items',
});

const mockPush = vi.fn();
vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush }),
}));

const account = reactive({ user: null, isLoggedIn: false });
vi.mock('@/store/user', () => ({ useUserStore: () => account }));
vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

// Mock category store
const mockCategoryFetchAll = vi.fn().mockResolvedValue(undefined);
const childCategory = { id: 12, name: '配件 50%', parentId: 3, level: 2 };
const rootCategory = { id: 3, name: '数码产品', parentId: null, level: 1, children: [childCategory] };
vi.mock('@/store/category', () => ({
  useCategoryStore: () => ({
    categories: [rootCategory, childCategory],
    flatCategories: [rootCategory, childCategory],
    categoryTree: [rootCategory],
    loaded: true,
    error: undefined,
    fetchAll: mockCategoryFetchAll,
    getCategoryIcon: vi.fn().mockReturnValue('📂'),
    getCategoryColorById: vi.fn().mockReturnValue('#1890ff'),
  }),
}));

// Mock store
const mockFetchItems = vi.fn();
const mockSearchItems = vi.fn();
const item = { id: 1, title: '测试物品1', price: 100, coverImage: '' };
const pageOf = (...content) => ({ code: 200, data: { content, totalElements: content.length } });
vi.mock('@/store', () => ({
  useItemStore: () => ({
    searchResults: [],
    searchTotal: 0,
    fetchItems: mockFetchItems,
    searchItems: mockSearchItems,
  }),
}));

// Mock dict store
vi.mock('@/store/dict', () => ({
  useDictStore: () => ({
    getDictOptions: vi.fn().mockReturnValue([]),
    getDictLabel: vi.fn().mockReturnValue(''),
    preloadCommonDicts: vi.fn().mockResolvedValue(undefined),
  }),
}));

// Mock API
const mockGetCategoryTree = vi.fn();
const mockStatuses = vi.fn();
const mockRemove = vi.fn();
const mockAdd = vi.fn();
vi.mock('@/api', () => ({
  default: {
    favorite: { getStatuses: mockStatuses, addFavorite: mockAdd, removeFavorite: mockRemove },
    category: {
      getCategoryTree: mockGetCategoryTree,
    },
  },
}));

let Items: any;
beforeAll(async () => {
  const mod = await import('@/modules/market/pages/Items.vue');
  Items = mod.default;
});

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  account.isLoggedIn = false;
  account.user = null;
  mockStatuses.mockResolvedValue({ code: 200, data: { 1: true } });
  mockFetchItems.mockResolvedValue(pageOf(item));
  mockSearchItems.mockResolvedValue(undefined);
  mockGetCategoryTree.mockResolvedValue({
    code: 200,
    data: [],
  });
  mockRoute.query = {};
  mockRoute.params = {};
  mockRoute.name = 'Items';
});

const wrappers = [];
afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount();
});

const mountItems = () => {
  const wrapper = mount(Items, {
    global: {
      stubs: {
        'router-link': { template: '<a><slot /></a>' },
        'el-cascader': { template: '<div />', props: ['modelValue', 'options'] },
        'el-select': { template: '<div />', props: ['modelValue', 'placeholder'] },
        'el-option': { template: '<div />', props: ['label', 'value'] },
        'el-input': { template: '<input />', props: ['modelValue', 'placeholder'] },
        'el-button': { template: '<button><slot /></button>' },
        'el-pagination': { template: '<div />', props: ['currentPage', 'pageSize', 'total'] },
      },
    },
  });
  wrappers.push(wrapper);
  return wrapper;
};

describe('Items Component', () => {
  it('恢复账号后读取当前页收藏，取消成功后更新，写入失败时保留原状态', async () => {
    const wrapper = mountItems();
    await flushPromises();
    expect(mockStatuses).not.toHaveBeenCalled();
    account.user = { id: 7 };
    account.isLoggedIn = true;
    await flushPromises();
    expect(mockStatuses).toHaveBeenCalledWith([1]);
    const button = wrapper.get('.fav-btn');
    expect(button.attributes('aria-label')).toBe('取消收藏');
    let finishRemove;
    mockRemove.mockReturnValueOnce(new Promise(resolve => { finishRemove = resolve; }));
    await button.trigger('click');
    expect(button.element.disabled).toBe(true);
    await button.trigger('click');
    expect(mockRemove).toHaveBeenCalledTimes(1);
    finishRemove({ code: 200 });
    await flushPromises();
    expect(button.element.disabled).toBe(false);
    expect(button.attributes('aria-label')).toBe('收藏');
    mockAdd.mockRejectedValueOnce(new Error('请求失败'));
    await button.trigger('click');
    await flushPromises();
    expect(mockAdd).toHaveBeenCalledWith(1);
    expect(button.element.disabled).toBe(false);
    expect(button.attributes('aria-label')).toBe('收藏');
  });

  it('切换账号后忽略上一位用户的迟到收藏结果', async () => {
    account.user = { id: 7 };
    account.isLoggedIn = true;
    let finishFirst;
    mockStatuses.mockReturnValueOnce(new Promise(resolve => { finishFirst = resolve; }));
    const wrapper = mountItems();
    await flushPromises();
    account.user = { id: 8 };
    await flushPromises();
    finishFirst({ code: 200, data: { 1: false } });
    await flushPromises();
    expect(wrapper.get('.fav-btn').attributes('aria-label')).toBe('取消收藏');
    account.isLoggedIn = false;
    await flushPromises();
    expect(wrapper.get('.fav-btn').attributes('aria-label')).toBe('收藏');
  });

  describe('组件渲染', () => {
    it('应该渲染物品页面', () => {
      const wrapper = mountItems();
      expect(wrapper.find('.items-page').exists()).toBe(true);
    });

    it('应该渲染搜索栏', () => {
      const wrapper = mountItems();
      expect(wrapper.find('.items-header').exists()).toBe(true);
    });

    it('应该渲染分类行', () => {
      const wrapper = mountItems();
      expect(wrapper.find('.category-row').exists()).toBe(true);
    });

    it('应该渲染排序栏', () => {
      const wrapper = mountItems();
      expect(wrapper.find('.items-toolbar').exists()).toBe(true);
    });

    it('应该渲染物品网格或空状态', () => {
      const wrapper = mountItems();
      const hasGrid = wrapper.find('.items-grid').exists();
      const hasEmpty = wrapper.find('.empty-state').exists();
      expect(hasGrid || hasEmpty).toBe(true);
    });
  });

  describe('组件状态', () => {
    it('应该有keyword状态', () => {
      const wrapper = mountItems();
      expect(wrapper.vm.keyword).toBeDefined();
      expect(typeof wrapper.vm.keyword).toBe('string');
    });

    it('应该有currentPage状态', () => {
      const wrapper = mountItems();
      expect(wrapper.vm.currentPage).toBeDefined();
      expect(typeof wrapper.vm.currentPage).toBe('number');
    });

    it('应该有pageSize状态', () => {
      const wrapper = mountItems();
      expect(wrapper.vm.pageSize).toBeDefined();
      expect(typeof wrapper.vm.pageSize).toBe('number');
    });

    it('应该有items数组', () => {
      const wrapper = mountItems();
      expect(wrapper.vm.items).toBeDefined();
      expect(Array.isArray(wrapper.vm.items)).toBe(true);
    });

    it('应该有total状态', () => {
      const wrapper = mountItems();
      expect(wrapper.vm.total).toBeDefined();
      expect(typeof wrapper.vm.total).toBe('number');
    });
  });

  describe('筛选与加载', () => {
    it('首次等待分类时显示骨架，物品加载失败后结束加载并支持重试', async () => {
      let finishCategories;
      mockCategoryFetchAll.mockReturnValueOnce(new Promise(resolve => { finishCategories = resolve; }));
      mockFetchItems.mockResolvedValueOnce(null);
      const wrapper = mountItems();
      await flushPromises();
      expect(wrapper.findAll('.skeleton-card')).toHaveLength(12);
      expect(wrapper.find('.empty-state').exists()).toBe(false);
      expect(wrapper.get('.items-results').attributes('aria-busy')).toBe('true');
      finishCategories();
      await flushPromises();
      expect(wrapper.find('.skeleton-card').exists()).toBe(false);
      expect(wrapper.get('.items-results').attributes('aria-busy')).toBe('false');
      wrapper.vm.handleFilter();
      await flushPromises();
      expect(wrapper.get('.item-card-title').text()).toBe(item.title);
    });

    it('确认后保留零元和小数价格，翻页沿用区间，重置后清除', async () => {
      const wrapper = mountItems();
      await flushPromises();
      await wrapper.get('.filter-btn-mobile').trigger('click');
      await wrapper.get('[placeholder="最低价"]').setValue('0');
      await wrapper.get('[placeholder="最高价"]').setValue('25.50');
      await wrapper.get('.drawer .btn-primary').trigger('click');
      expect(mockFetchItems.mock.lastCall[0]).toMatchObject({ page: 1, minPrice: 0, maxPrice: 25.5 });
      wrapper.vm.handleCurrentChange(2);
      expect(mockFetchItems.mock.lastCall[0]).toMatchObject({ page: 2, minPrice: 0, maxPrice: 25.5 });
      await wrapper.get('.filter-btn-mobile').trigger('click');
      await wrapper.get('.drawer .btn-secondary').trigger('click');
      expect(mockFetchItems.mock.lastCall[0].page).toBe(1);
      expect(mockFetchItems.mock.lastCall[0].minPrice).toBeUndefined();
      expect(mockFetchItems.mock.lastCall[0].maxPrice).toBeUndefined();
    });

    it('非法区间保留在抽屉中，取消后排序不会应用未确认的价格', async () => {
      const wrapper = mountItems();
      await flushPromises();
      await wrapper.get('.filter-btn-mobile').trigger('click');
      await wrapper.get('[placeholder="最低价"]').setValue('80');
      await wrapper.get('[placeholder="最高价"]').setValue('60');
      await wrapper.get('.drawer .btn-primary').trigger('click');
      expect(wrapper.get('.drawer.open [role="alert"]').text()).toContain('最低价不能高于最高价');
      expect(mockFetchItems).toHaveBeenCalledTimes(1);
      await wrapper.get('.overlay').trigger('click');
      await wrapper.findAll('.sort-option')[1].trigger('click');
      expect(mockFetchItems.mock.lastCall[0].minPrice).toBeUndefined();
      expect(mockFetchItems.mock.lastCall[0].maxPrice).toBeUndefined();
    });

    it('兼容分类编号链接，返回全部时清空关键词和分类并回到第一页', async () => {
      mockRoute.query = { keyword: '耳机', category: '3', subCategory: '12' };
      const wrapper = mountItems();
      await flushPromises();
      expect(mockFetchItems).toHaveBeenCalledOnce();
      expect(mockFetchItems).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: '耳机', categoryId: 12, page: 1 }));
      expect(wrapper.get('#category-trigger-3').text()).toBe('配件 50%');
      wrapper.vm.handleCurrentChange(2);
      await flushPromises();
      expect(mockFetchItems).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));

      mockRoute.query = {};
      await flushPromises();
      const filters = mockFetchItems.mock.lastCall[0];
      expect(filters).toMatchObject({ page: 1, keyword: undefined });
      expect(filters).not.toHaveProperty('categoryId');
      expect(wrapper.get('[aria-label="筛选分类：全部分类"]').attributes('aria-pressed')).toBe('true');
      expect(wrapper.get('#category-trigger-3').text()).toBe('数码产品');
    });

    it('按已解码的分类名称筛选，查询参数变化也会重新加载商品', async () => {
      mockRoute.name = 'ItemsByCategory';
      mockRoute.params = { categoryName: childCategory.name };
      const wrapper = mountItems();
      await flushPromises();
      expect(mockFetchItems).toHaveBeenLastCalledWith(expect.objectContaining({ categoryId: 12 }));
      expect(wrapper.findComponent({ name: 'CategoryNavigation' }).props('activeSubCategory')).toBe(12);
      expect(wrapper.get('#category-trigger-3').text()).toBe('配件 50%');
      expect(wrapper.get('#category-trigger-3').attributes('aria-label')).toBe('筛选分类：配件 50%');
      expect(document.title).toBe('配件 50% - 闲物校园');

      mockRoute.query = { keyword: '充电线' };
      await flushPromises();
      expect(mockFetchItems).toHaveBeenCalledTimes(2);
      expect(mockFetchItems).toHaveBeenLastCalledWith(expect.objectContaining({ categoryId: 12, keyword: '充电线' }));
    });

    it('切换每页条数后按新条数请求第一页', async () => {
      const wrapper = mountItems();
      await flushPromises();
      wrapper.vm.handleCurrentChange(3);
      wrapper.vm.handleSizeChange(48);
      await flushPromises();
      expect(mockFetchItems).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, size: 48 }));
    });

    it('旧请求先结束时，继续显示当前筛选的加载状态', async () => {
      const wrapper = mountItems();
      await flushPromises();
      let finishEarlier;
      let finishCurrent;
      mockFetchItems
        .mockReturnValueOnce(new Promise(resolve => { finishEarlier = resolve; }))
        .mockReturnValueOnce(new Promise(resolve => { finishCurrent = resolve; }));
      await wrapper.get('.sort-option:nth-child(2)').trigger('click');
      await wrapper.get('.sort-option:nth-child(3)').trigger('click');

      finishEarlier(pageOf({ ...item, title: '旧结果' }));
      await flushPromises();
      expect(wrapper.find('.skeleton-card').exists()).toBe(false);
      expect(wrapper.get('.items-results').attributes('aria-busy')).toBe('true');
      expect(wrapper.get('.item-card-title').text()).toBe(item.title);
      expect(wrapper.text()).not.toContain('旧结果');

      finishCurrent(pageOf({ ...item, title: '最新结果' }));
      await flushPromises();
      expect(wrapper.find('.skeleton-card').exists()).toBe(false);
      expect(wrapper.get('.items-results').attributes('aria-busy')).toBe('false');
      expect(wrapper.get('.item-card-title').text()).toBe('最新结果');
    });
  });

  // 注意：Items.vue 未定义 isNew/getDiscount/getConditionText/getDeliveryText/parseTags 等方法
  // 这些方法由各自组件通过 props 或独立的 utils 实现
  // 因此对应的辅助方法测试已移除
});
