<template>
  <div class="items-page">
    <div class="container">
      <header class="items-page-heading">
        <button
          type="button"
          class="items-back"
          aria-label="返回"
          @click="$router.back()"
        >
          <ChevronLeft :size="22" />
        </button>
        <h1>{{ route.params.categoryName || '浏览闲置' }}</h1>
        <router-link to="/feedback">意见反馈</router-link>
      </header>
      <!-- Search and Filter Header -->
      <div class="items-header">
        <form class="items-search-mobile" @submit.prevent="handleFilter">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="search"
            placeholder="搜索商品或关键词"
            v-model="keyword"
            autocomplete="off"
            aria-label="搜索校园好物"
          />
          <button type="submit" class="items-search-submit">搜索</button>
        </form>
      </div>

      <!-- Search Category Suggestions (M-4) -->
      <div
        class="search-suggestions"
        v-if="keyword && keyword.trim() && searchCategorySuggestions.length > 0"
      >
        <div class="suggestion-label">猜你想找分类</div>
        <div class="suggestion-chips">
          <span
            v-for="cat in searchCategorySuggestions"
            :key="cat.id"
            class="suggestion-chip"
            @click="selectCategorySuggestion(cat)"
            role="button"
            tabindex="0"
            :aria-label="'分类：' + cat.name"
          >
            <span class="suggestion-chip-icon"
              ><CategoryIcon :name="cat.name"
            /></span>
            {{ cat.name }}
          </span>
        </div>
      </div>

      <CategoryNavigation
        :active-category="activeCategory"
        :active-sub-category="activeSubCategory"
        @select="selectCategory"
        @select-subcategory="selectSubCategory"
        @retry="loadCategories(true)"
      />
      <section
        class="items-results"
        aria-label="闲置物品"
        :aria-busy="loadingItems || initialLoading"
      >
        <!-- Sort Toolbar -->
        <div class="items-toolbar">
          <div class="items-sort">
            <button
              v-for="option in sortOptions"
              :key="option.value"
              class="sort-option"
              :class="{ active: sortBy === option.value }"
              :aria-pressed="sortBy === option.value"
              @click="
                sortBy = option.value;
                handleFilter();
              "
            >
              {{ option.label }}
            </button>
            <NavigationIndicator selector=".sort-option.active" />
          </div>
          <span class="items-count" aria-live="polite"
            >共 {{ total }} 件</span
          >
          <button
            ref="filterButton"
            type="button"
            class="filter-btn-mobile"
            :class="{ active: hasFilters }"
            aria-controls="item-filters"
            :aria-expanded="showDrawer"
            @click="openFilters"
          >
            <SlidersHorizontal :size="17" />筛选
          </button>
        </div>

        <!-- Items Grid -->
        <div class="items-grid" v-if="initialLoading">
          <div
            v-for="n in 12"
            :key="'skel-' + n"
            class="card item-card skeleton-card"
          >
            <div class="item-card-img skeleton-img"></div>
            <div class="item-card-body">
              <div class="skeleton-line skeleton-title"></div>
              <div class="skeleton-line skeleton-price"></div>
            </div>
            <div class="item-card-seller">
              <div class="skeleton-line skeleton-seller"></div>
            </div>
          </div>
        </div>
        <div
          class="items-grid"
          v-else-if="items.length > 0"
          role="list"
          aria-label="闲置物品列表"
        >
          <div
            v-for="(column, columnIndex) in itemColumns"
            :key="columnIndex"
            class="items-column"
          >
            <div
              v-for="item in column"
              :key="item.id"
              class="card card-clickable item-card"
              role="button"
              tabindex="0"
              :aria-label="'查看 ' + item.title"
              @click="$router.push(`/item/${item.id}`)"
              @keydown.enter.self="$router.push(`/item/${item.id}`)"
              @keydown.space.self.prevent="$router.push(`/item/${item.id}`)"
            >
              <div class="item-card-img">
                <img
                  v-if="item.coverImage"
                  :src="item.coverImage"
                  :alt="item.title"
                  class="item-img"
                  loading="lazy"
                />
                <div
                  v-else
                  class="img-placeholder"
                  :style="{ background: getItemColor(item) }"
                >
                  <PhotoIcon :size="30" />
                </div>
                <button
                  class="fav-btn"
                  :class="{ liked: likedItems.has(item.id) }"
                  :disabled="pendingItems.has(item.id)"
                  :aria-pressed="likedItems.has(item.id)"
                  :aria-label="likedItems.has(item.id) ? '取消收藏' : '收藏'"
                  @click.stop="toggleLike(item.id)"
                >
                  <svg
                    viewBox="0 0 24 24"
                    :fill="likedItems.has(item.id) ? 'currentColor' : 'none'"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path
                      d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"
                    />
                  </svg>
                </button>
              </div>
              <div class="item-card-body">
                <div class="item-card-title">{{ item.title }}</div>
                <div class="item-card-meta">
                  <div class="item-card-price">
                    <span class="unit">¥</span
                    >{{ item.price?.toLocaleString() }}
                    <span v-if="item.originalPrice" class="original"
                      >¥{{ item.originalPrice?.toLocaleString() }}</span
                    >
                  </div>
                  <span v-if="item.condition" class="condition">{{
                    getConditionText(item.condition)
                  }}</span>
                </div>
              </div>
              <div v-if="item.location || item.city" class="item-card-seller">
                <MapPin :size="14" /><span class="seller-name">{{
                  item.location || item.city
                }}</span
                ><time class="item-time">{{
                  getTimeAgo(item.createdAt)
                }}</time>
              </div>
              <div v-else class="item-card-seller">
                <span class="mini-avatar">{{
                  item.sellerNickname?.charAt(0) || '卖'
                }}</span>
                <span class="seller-name">{{
                  item.sellerNickname || '未知卖家'
                }}</span>
                <span class="item-time">{{
                  getTimeAgo(item.createdAt)
                }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div class="empty-state" v-else aria-live="assertive">
          <template v-if="hasFilters">
            <div class="empty-state-title">没有符合筛选条件的物品</div>
            <button class="btn btn-secondary" @click="resetFilters">
              清除筛选条件
            </button>
          </template>
          <template v-else-if="keyword.trim()">
            <div class="empty-state-icon">🔍</div>
            <div class="empty-state-title">没有匹配"{{ keyword }}"的物品</div>
            <div class="empty-state-desc">
              试试缩短或更换关键词，或者浏览全部分类看看
            </div>
            <button
              class="btn btn-secondary"
              @click="
                keyword = '';
                handleFilter();
              "
              style="min-width: 140px"
            >
              清除搜索
            </button>
          </template>
          <template v-else-if="activeCategory !== 'all'">
            <div class="empty-state-icon">📭</div>
            <div class="empty-state-title">
              「{{ currentCategory?.name || '' }}」暂无物品
            </div>
            <div class="empty-state-desc">
              该分类还没有上架物品，看看其他分类吧
            </div>
            <button
              class="btn btn-secondary"
              @click="selectCategory('all')"
              style="min-width: 140px"
            >
              查看全部物品
            </button>
          </template>
          <template v-else>
            <div class="empty-state-icon">📦</div>
            <div class="empty-state-title">这里什么都没有</div>
            <div class="empty-state-desc">
              还没有人发布闲置物品，快来当第一个吧！
            </div>
            <button
              class="btn btn-primary"
              @click="$router.push('/publish')"
              style="min-width: 140px"
            >
              发布物品
            </button>
          </template>
        </div>

        <!-- Pagination -->
        <div class="pagination-wrap" v-if="total > pageSize">
          <el-pagination
            v-model:current-page="currentPage"
            v-model:page-size="pageSize"
            :page-sizes="[12, 24, 36, 48]"
            layout="prev, pager, next, sizes"
            :total="total"
            @size-change="handleSizeChange"
            @current-change="handleCurrentChange"
          />
        </div>
      </section>
    </div>

    <!-- Filter Drawer -->
    <div
      class="overlay"
      :class="{ open: showDrawer }"
      @click="closeFilters"
    ></div>
    <div
      id="item-filters"
      class="drawer"
      :class="{ open: showDrawer }"
      :inert="!showDrawer"
      role="dialog"
      :aria-label="drawerTitle"
      @keydown.esc="closeFilters"
    >
      <div class="drawer-handle"></div>
      <div class="drawer-title">{{ drawerTitle }}</div>
      <div class="drawer-category-tag" v-if="activeCategory !== 'all'">
        <span class="tag-icon">{{
          currentCategory?.icon ||
          categoryStore.getCategoryIcon(currentCategory?.name || '') ||
          '📂'
        }}</span>
        <span class="tag-label">{{ currentCategory?.name || '' }}</span>
        <button
          class="tag-clear"
          @click="selectCategory('all')"
          aria-label="清除分类筛选"
        >
          ×
        </button>
      </div>
      <!-- Subcategories Panel -->
      <div class="drawer-subcategories" v-if="hasSubCategories">
        <div
          class="subcategory-header"
          role="button"
          tabindex="0"
          aria-controls="drawer-subcategory-body"
          :aria-expanded="subcategoriesExpanded"
          @click="subcategoriesExpanded = !subcategoriesExpanded"
          @keydown.enter="subcategoriesExpanded = !subcategoriesExpanded"
        >
          <span>细分分类</span>
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            :style="{
              transform: subcategoriesExpanded
                ? 'rotate(180deg)'
                : 'rotate(0deg)',
            }"
          >
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              stroke-width="2"
              fill="none"
            />
          </svg>
        </div>
        <div
          id="drawer-subcategory-body"
          class="subcategory-body"
          v-show="subcategoriesExpanded"
        >
          <span
            v-for="sub in subCategories"
            :key="sub.id"
            class="radio-pill subcategory-pill"
            :class="{ active: activeSubCategory === sub.id }"
            @click="selectSubCategory(sub.id)"
          >
            {{ sub.name }}
          </span>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">价格范围</label>
        <div class="form-row">
          <input
            ref="minInput"
            class="form-input"
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            aria-label="最低价"
            placeholder="最低价"
            v-model="priceMin"
            @keydown.enter="applyFilters"
          />
          <input
            ref="maxInput"
            class="form-input"
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            aria-label="最高价"
            placeholder="最高价"
            v-model="priceMax"
            @keydown.enter="applyFilters"
          />
        </div>
        <p v-if="priceError" class="price-error" role="alert">
          {{ priceError }}
        </p>
      </div>
      <div class="form-group">
        <label class="form-label">新旧程度</label>
        <div class="radio-group">
          <span
            v-for="option in conditionOptions"
            :key="option.value"
            class="radio-pill"
            :class="{ active: condition === option.value }"
            role="radio"
            tabindex="0"
            :aria-checked="condition === option.value"
            :aria-label="'新旧程度：' + option.label"
            @click="condition = option.value"
            @keydown.enter="condition = option.value"
            @keydown.space.prevent="condition = option.value"
          >
            {{ option.label }}
          </span>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">交易方式</label>
        <div class="radio-group">
          <span
            v-for="option in deliveryOptions"
            :key="option.value"
            class="radio-pill"
            :class="{ active: deliveryMethod === option.value }"
            role="radio"
            tabindex="0"
            :aria-checked="deliveryMethod === option.value"
            :aria-label="'交易方式：' + option.label"
            @click="deliveryMethod = option.value"
            @keydown.enter="deliveryMethod = option.value"
            @keydown.space.prevent="deliveryMethod = option.value"
          >
            {{ option.label }}
          </span>
        </div>
      </div>
      <div style="display: flex; gap: 12px; margin-top: 24px">
        <button class="btn btn-secondary btn-block" @click="resetFilters">
          重置
        </button>
        <button class="btn btn-primary btn-block" @click="applyFilters">
          确认筛选
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import CategoryIcon from '../components/CategoryIcon.vue';
import CategoryNavigation from '../components/CategoryNavigation.vue';
import {
  MapPin,
  ChevronLeft,
  SlidersHorizontal,
  Image as PhotoIcon,
} from 'lucide-vue-next';

import { computed, nextTick, ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import type { ItemSummary } from '@/types/api';
import { useItemFilters } from '../composables/useItemFilters';
import { useItemLikes } from '../composables/useItemLikes';
import { useMobileViewport } from '@/composables/useMobileViewport';
import {
  getConditionText,
  deliveryMethods,
  getCategoryColorById,
  getTimeAgo,
  itemConditions,
} from '../itemDisplay';

const {
  categoryStore,
  items,
  total,
  loadingItems,
  initialLoading,
  keyword,
  sortBy,
  filters,
  activeCategory,
  activeSubCategory,
  subCategories,
  searchCategorySuggestions,
  currentPage,
  pageSize,
  currentCategory,
  loadCategories,
  selectCategory,
  selectSubCategory,
  selectCategorySuggestion,
  handleFilter,
  handleSizeChange,
  handleCurrentChange,
} = useItemFilters();
const isMobile = useMobileViewport();
const itemColumns = computed(() => {
  if (!isMobile.value) return [items.value];
  return [
    items.value.filter((_item, index) => index % 2 === 0),
    items.value.filter((_item, index) => index % 2 === 1),
  ];
});
const { likedItems, pendingItems, toggleLike } = useItemLikes(() =>
  items.value.map((item) => item.id)
);
const subcategoriesExpanded = ref(true);
const hasSubCategories = computed(() => subCategories.value.length > 0);
const showDrawer = ref(false);
const filterButton = ref<HTMLButtonElement>();
const minInput = ref<HTMLInputElement>();
const maxInput = ref<HTMLInputElement>();
const condition = ref('');
const deliveryMethod = ref('');
const priceMin = ref<number | ''>('');
const priceMax = ref<number | ''>('');
const hasFilters = computed(() =>
  Object.values(filters.value).some((value) => value !== undefined)
);
const priceError = computed(() => {
  const min = priceMin.value;
  const max = priceMax.value;
  if (
    [min, max].some(
      (value) =>
        value !== '' && !/^[0-9]{1,8}(?:[.][0-9]{1,2})?$/.test(String(value))
    )
  ) {
    return '请输入 0 到 99999999.99 之间的金额，最多保留两位小数';
  }
  return min !== '' && max !== '' && min > max ? '最低价不能高于最高价' : '';
});
const drawerTitle = computed(() =>
  currentCategory.value
    ? `在「${currentCategory.value.name}」中筛选`
    : '筛选条件'
);

function getItemColor(item: ItemSummary) {
  return getCategoryColorById(item.categoryId ?? 1);
}

const route = useRoute();

onMounted(() => {
  if (route.query.filter === 'open') void openFilters();
});
async function openFilters() {
  condition.value = filters.value.condition ?? '';
  deliveryMethod.value = filters.value.deliveryMethod ?? '';
  priceMin.value = filters.value.minPrice ?? '';
  priceMax.value = filters.value.maxPrice ?? '';
  showDrawer.value = true;
  await nextTick();
  minInput.value?.focus({ preventScroll: true });
}

function closeFilters() {
  showDrawer.value = false;
  filterButton.value?.focus({ preventScroll: true });
}

function applyFilters() {
  if (priceError.value) return;
  filters.value = {
    condition: condition.value || undefined,
    deliveryMethod: deliveryMethod.value || undefined,
    minPrice: priceMin.value === '' ? undefined : priceMin.value,
    maxPrice: priceMax.value === '' ? undefined : priceMax.value,
  };
  closeFilters();
  handleFilter();
}

function resetFilters() {
  priceMin.value = '';
  priceMax.value = '';
  condition.value = '';
  deliveryMethod.value = '';
  filters.value = {};
  closeFilters();
  handleFilter();
}

const sortOptions = [
  { value: 'createdAt', label: '最新' },
  { value: 'priceAsc', label: '价格↑' },
  { value: 'priceDesc', label: '价格↓' },
  { value: 'viewCount', label: '浏览量' },
];

const conditionOptions = [{ value: '', label: '不限' }, ...itemConditions];

const deliveryOptions = [
  { value: '', label: '不限' },
  ...deliveryMethods,
  { value: 'EXCHANGE', label: '交换' },
  { value: 'FREE', label: '免费送' },
];
</script>

<style scoped src="../styles/items.css"></style>

<style scoped src="../styles/item-grid.css"></style>

<style scoped>
/* Search Suggestions (M-4) */
.search-suggestions {
  margin: -8px 0 4px;
  padding: 10px 14px;
  background: var(--bg-surface, #fff);
  border: 1px solid var(--border-subtle, #e5e5e5);
  border-radius: 12px;
  box-shadow: var(--shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.08));
}

.suggestion-label {
  font-size: 12px;
  color: var(--text-muted, #999);
  margin-bottom: 8px;
  font-weight: 500;
}

.suggestion-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.suggestion-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border-radius: 9999px;
  border: 1.5px solid var(--border-default, #ddd);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
  background: var(--bg-surface, #fff);
  color: var(--text-primary, #333);
}

.suggestion-chip:hover {
  border-color: var(--primary-color, #4f46e5);
  background: var(--primary-alpha-10, rgba(79, 70, 229, 0.06));
  color: var(--primary-color, #4f46e5);
}

.suggestion-chip-icon {
  font-size: 15px;
}
</style>
<style scoped src="../styles/browse.css"></style>
