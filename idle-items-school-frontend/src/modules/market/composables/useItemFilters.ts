import { campus } from '@/campus';
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useItemStore } from '@/store';
import { useCategoryStore } from '@/store/category';
import type { CategoryInfo, ItemSummary } from '@/types/api';
import { logger } from '@/utils/logger';

interface ListingFilters {
  condition?: string;
  deliveryMethod?: string;
  minPrice?: number;
  maxPrice?: number;
}

function parseCategoryId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function useItemFilters() {
  const route = useRoute();
  const store = useItemStore();
  const categoryStore = useCategoryStore();
  const activeCategory = ref<number | 'all'>('all');
  const activeSubCategory = ref<number | null>(null);
  const sortBy = ref('createdAt');
  const keyword = ref('');
  const filters = ref<ListingFilters>({});
  const currentPage = ref(1);
  const pageSize = ref(24);
  const total = ref(0);
  const items = ref<ItemSummary[]>([]);
  const loadingItems = ref(false);
  const initialLoading = ref(true);
  let latestRequest = 0;
  let initialized = false;
  let disposed = false;

  const currentCategory = computed(() => categoryStore.flatCategories.find(category => category.id === activeCategory.value));
  const subCategories = computed(() => {
    const parent = categoryStore.categoryTree.find(category => category.id === activeCategory.value);
    return parent?.children?.map(categoryChip) ?? [];
  });
  const searchCategorySuggestions = computed(() => {
    const term = keyword.value.trim().toLowerCase();
    if (!term) return [];
    return categoryStore.flatCategories
      .filter(category => category.name.toLowerCase().includes(term))
      .slice(0, 3);
  });

  function categoryChip(category: CategoryInfo) {
    return { id: category.id, name: category.name, icon: category.icon || categoryStore.getCategoryIcon(category.name) };
  }

  async function loadItems() {
    const requestId = ++latestRequest;
    loadingItems.value = true;
    const categoryId = activeSubCategory.value ?? activeCategory.value;
    const params = {
      page: currentPage.value,
      size: pageSize.value,
      sortBy: sortBy.value,
      keyword: keyword.value || undefined,
      ...filters.value,
      ...(categoryId === 'all' ? {} : { categoryId }),
    };

    try {
      const response = await store.fetchItems(params);
      if (requestId !== latestRequest || response?.code !== 200 || !response.data) return;
      items.value = response.data.content;
      total.value = response.data.totalElements;
    } catch (error) {
      if (requestId === latestRequest) logger.error('获取物品失败', error);
    } finally {
      if (requestId === latestRequest) {
        loadingItems.value = false;
        initialLoading.value = false;
      }
    }
  }

  function handleFilter() {
    currentPage.value = 1;
    void loadItems();
  }

  function selectCategory(id: number | 'all') {
    activeCategory.value = id;
    activeSubCategory.value = null;
    handleFilter();
  }

  function selectSubCategory(id: number, parentId?: number) {
    if (parentId !== undefined) activeCategory.value = parentId;
    activeSubCategory.value = id;
    handleFilter();
  }

  function selectCategorySuggestion(category: CategoryInfo) {
    keyword.value = '';
    if (category.parentId != null && category.level === 2) {
      activeCategory.value = category.parentId;
      selectSubCategory(category.id);
    } else {
      selectCategory(category.id);
    }
  }

  function handleSizeChange(size: number) {
    pageSize.value = size;
    handleFilter();
  }

  function handleCurrentChange(page: number) {
    currentPage.value = page;
    void loadItems();
  }

  function syncRouteFilters() {
    keyword.value = typeof route.query.keyword === 'string' ? route.query.keyword : '';
    const name = route.params.categoryName;
    if (typeof name === 'string' && name) {
      // Vue Router 已解码路径参数，分类名称可以包含百分号等字符。
      const category = categoryStore.flatCategories.find(entry => entry.name === name);
      activeCategory.value = category?.parentId ?? category?.id ?? 'all';
      activeSubCategory.value = category && category.level > 1 ? category.id : null;
      document.title = `${name} - ${campus.value.name}`;
    } else {
      activeCategory.value = parseCategoryId(route.query.category) ?? 'all';
      activeSubCategory.value = parseCategoryId(route.query.subCategory);
    }
    handleFilter();
  }

  async function loadCategories(force = false) {
    await categoryStore.fetchAll(force);
    if (disposed) return;
    if (!initialized || (force && categoryStore.loaded && typeof route.params.categoryName === 'string')) {
      initialized = true;
      syncRouteFilters();
    }
  }

  watch([
    () => route.params.categoryName,
    () => route.query.keyword,
    () => route.query.category,
    () => route.query.subCategory,
  ], () => {
    if (initialized) syncRouteFilters();
  });
  onMounted(() => void loadCategories());
  onScopeDispose(() => {
    disposed = true;
    latestRequest++;
  });

  return {
    categoryStore, items, total, loadingItems, initialLoading, keyword, sortBy, filters,
    activeCategory, activeSubCategory, subCategories, searchCategorySuggestions,
    currentPage, pageSize, currentCategory, loadCategories, selectCategory, selectSubCategory,
    selectCategorySuggestion, handleFilter, handleSizeChange, handleCurrentChange,
  };
}
