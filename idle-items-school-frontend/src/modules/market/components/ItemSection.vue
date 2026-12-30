<template>
  <section class="home-section">
    <div class="container">
      <div class="section-header">
        <h2 class="section-title">{{ title }}</h2>
        <router-link
          :to="title === '最新发布' ? '/items?filter=open' : '/items'"
          class="section-more"
          ><SlidersHorizontal :size="16" />
          {{ title === '最新发布' ? '筛选' : '查看更多' }}</router-link
        >
      </div>

      <!-- Skeleton Loading -->
      <div
        v-if="loading"
        class="items-grid"
        role="list"
        :aria-label="title + '加载中'"
      >
        <div
          v-for="n in 8"
          :key="'skeleton-' + title + '-' + n"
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

      <!-- Items Grid -->
      <div v-else class="items-grid" role="list" :aria-label="title + '列表'">
        <div
          v-for="(item, index) in orderedItems"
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
              :style="{ background: getItemColor(item.category, index) }"
            >
              <PhotoIcon :size="30" />
            </div>
            <span class="sr-only">{{ getCategoryPathLabel(item) }}</span>
            <button
              class="fav-btn"
              :disabled="pendingItems.has(item.id)"
              :aria-pressed="likedItems.has(item.id)"
              :class="{ liked: likedItems.has(item.id) }"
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
                <span class="unit">¥</span>{{ item.price.toLocaleString() }}
                <span v-if="item.originalPrice" class="original"
                  >¥{{ item.originalPrice.toLocaleString() }}</span
                >
              </div>
              <span v-if="item.condition" class="condition">{{
                getConditionText(item.condition)
              }}</span>
            </div>
          </div>
          <div v-if="item.city" class="item-card-seller">
            <MapPin :size="14" /><span class="location-text">{{ item.city }}</span>
          </div>
          <div v-else class="item-card-seller">
            <span class="mini-avatar">{{
              item.sellerName?.charAt(0) || '卖'
            }}</span>
            <span class="seller-name">{{ item.sellerName }}</span>
            <span class="item-time">{{ item.time }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useMobileViewport } from '@/composables/useMobileViewport';
import { MapPin, Image as PhotoIcon, SlidersHorizontal } from 'lucide-vue-next';

import { useCategoryStore } from '@/store/category';
import { getConditionText, type ItemSectionItem } from '../itemDisplay';

const props = defineProps<{
  title: string;
  items: ItemSectionItem[];
  loading?: boolean;
  likedItems: Set<number>;
  pendingItems: Set<number>;
}>();

const mobile = useMobileViewport();
// CSS 多列按列填充，把相邻的两件商品依次分到左右列。
const orderedItems = computed(() => {
  if (!mobile.value) return props.items;
  const left = props.items.filter((_, index) => index % 2 === 0);
  const right = props.items.filter((_, index) => index % 2 === 1);
  return left.concat(right);
});

const emit = defineEmits<{
  toggleLike: [id: number];
}>();

const categoryStore = useCategoryStore();

/** 获取分类路径标签文本，格式：'一级 > 二级' 或仅 '一级' */
const getCategoryPathLabel = (item: ItemSectionItem): string => {
  if (!item.categoryId) return '';
  const path = categoryStore.getCategoryPath(item.categoryId);
  if (path.length === 0) return item.categoryName || '';
  const names = path.map((c) => c.name);
  return names.join(' > ');
};

const IMG_COLORS: Record<string, string[]> = {
  digital: ['#dce8f7', '#c4d8f0', '#b0cce8'],
  books: ['#f5edd6', '#ebe0c4', '#e0d3b2'],
  living: ['#d8f0e0', '#c4e8d0', '#b0e0c0'],
  clothing: ['#e8d8f0', '#dcc4e8', '#d0b0e0'],
  sports: ['#f0e0d0', '#e8d4c0', '#e0c8b0'],
  furniture: ['#e0e8d8', '#d4e0c8', '#c8d8b8'],
  other: ['#e8e8e8', '#dcdcdc', '#d0d0d0'],
};

const getItemColor = (category: string, index: number): string => {
  const colors = IMG_COLORS[category] || IMG_COLORS.other;
  return colors[index % colors.length];
};

const toggleLike = (id: number): void => {
  emit('toggleLike', id);
};
</script>

<style scoped src="../styles/item-grid.css"></style>

<style scoped>
.home-section {
  margin-bottom: 28px;
}

.section-more {
  font-size: 14px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.15s;
  text-decoration: none;
}

.section-more:hover {
  color: var(--primary-color);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0 0 16px;
}
.section-title {
  font-size: 20px;
  position: relative;
  padding-bottom: 8px;
}
.section-title::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 40px;
  height: 3px;
  border-radius: 4px;
  background: var(--primary-color);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 767px) {
  .items-grid {
    display: block;
    columns: 2;
    column-gap: 12px;
  }
  .item-card {
    break-inside: avoid;
    display: inline-block;
    width: 100%;
    margin-bottom: 12px;
  }
  .item-card:nth-child(3n + 1) .item-card-img {
    aspect-ratio: 1/1.06;
  }
}
</style>
