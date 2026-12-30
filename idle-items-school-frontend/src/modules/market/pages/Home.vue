<template>
  <div class="home">
    <button
      v-if="campus.enabled"
      type="button"
      class="hero"
      @click="noticeOpen = true"
    >
      <span class="hero-tag"
        ><Megaphone :size="16" />校园公告 <ChevronRight :size="14"
      /></span>
      <strong>{{ banners[0]?.title || campus.banner }}</strong>
      <span class="banner-summary" v-if="banners.length">{{
        banners[0].content
      }}</span>
      <span v-else class="hero-stat-item"
        ><strong>{{ onSaleTotal?.toLocaleString('zh-CN') ?? '--' }}</strong>
        件物品在售 · 校内交易指南</span
      >
    </button>
    <el-dialog v-model="noticeOpen" title="校园公告" width="460px">
      <article v-for="notice in banners" :key="notice.id" class="campus-notice">
        <h3>{{ notice.title }}</h3>
        <p>{{ notice.content }}</p>
      </article>
      <h3>校内交易指南</h3>
      <p class="trade-rules">{{ campus.rules }}</p>
      <template #footer
        ><el-button type="primary" @click="noticeOpen = false"
          >知道了</el-button
        ></template
      >
    </el-dialog>
    <!-- Error Alert -->
    <div class="container" v-if="error">
      <el-alert
        :title="error"
        type="error"
        show-icon
        closable
        @close="error = ''"
        style="margin-top: 16px"
      />
    </div>

    <section
      class="home-products container"
      aria-labelledby="home-products-title"
    >
      <header class="home-feed-header">
        <h2 id="home-products-title">
          <button
            type="button"
            :class="{ active: homeSort === 'createdAt' }"
            :aria-pressed="homeSort === 'createdAt'"
            @click="homeSort = 'createdAt'"
          >
            最新发布
          </button>
        </h2>
        <div class="home-feed-controls" aria-label="商品排序">
          <button
            type="button"
            class="home-price-sort"
            :class="{ active: homeSort !== 'createdAt' }"
            :aria-pressed="homeSort !== 'createdAt'"
            :title="
              homeSort === 'priceAsc'
                ? '点击切换为价格从高到低'
                : '点击切换为价格从低到高'
            "
            @click="
              homeSort = homeSort === 'priceAsc' ? 'priceDesc' : 'priceAsc'
            "
          >
            <span>{{
              homeSort === 'priceDesc' ? '价格从高到低' : '价格从低到高'
            }}</span>
            <span class="home-price-sort-arrows" aria-hidden="true">
              <ChevronUp
                :size="12"
                :stroke-width="2.5"
                :class="{ 'is-active': homeSort === 'priceAsc' }"
              />
              <ChevronDown
                :size="12"
                :stroke-width="2.5"
                :class="{ 'is-active': homeSort === 'priceDesc' }"
              />
            </span>
          </button>
          <router-link to="/items">浏览全部</router-link>
        </div>
        <NavigationIndicator
          class="home-sort-indicator"
          selector="button.active"
        />
      </header>
      <div
        class="home-products-grid"
        role="list"
        aria-label="校园闲置物品"
        :aria-busy="loading"
      >
        <template v-if="initialLoading"
          ><div
            v-for="n in 10"
            :key="n"
            class="home-item-card"
            aria-hidden="true"
          >
            <div class="home-item-image skeleton-shimmer"></div>
            <div class="home-item-copy">
              <div class="skeleton-label"></div>
            </div></div
        ></template>
        <div
          v-for="(column, columnIndex) in homeColumns"
          v-show="latestItems.length"
          :key="columnIndex"
          class="home-product-column"
        >
          <article
            v-for="item in column"
            :key="item.id"
            class="home-item-card"
            role="listitem"
          >
            <router-link :to="'/item/' + item.id" class="home-item-link">
              <div class="home-item-image">
                <img
                  v-if="item.coverImage"
                  :src="item.coverImage"
                  :alt="item.title"
                  loading="lazy"
                />
                <CategoryIcon v-else :name="item.categoryName || '其他'" />
              </div>
              <div class="home-item-copy">
                <h3>{{ item.title }}</h3>
                <div class="home-item-price">
                  <strong>¥{{ item.price.toLocaleString('zh-CN') }}</strong
                  ><span v-if="item.condition">{{
                    getConditionText(item.condition)
                  }}</span>
                </div>
                <p>
                  <MapPin :size="14" /><span>{{ item.city || '校内见面' }}</span
                  ><time>{{ item.time }}</time>
                </p>
              </div>
            </router-link>
            <button
              type="button"
              class="home-favorite"
              :disabled="pendingItems.has(item.id)"
              :aria-pressed="likedItems.has(item.id)"
              :aria-label="likedItems.has(item.id) ? '取消收藏' : '收藏'"
              @click="toggleLike(item.id)"
            >
              <Heart
                :size="17"
                :fill="likedItems.has(item.id) ? 'currentColor' : 'none'"
              />
            </button>
          </article>
        </div>
        <div
          v-if="!initialLoading && !latestItems.length"
          class="home-empty"
          role="status"
        >
          <span class="home-empty-icon" aria-hidden="true">
            <PackageOpen :size="26" />
          </span>
          <h3>暂无在售物品</h3>
          <p>发布一件闲置，让需要的同学发现它。</p>
          <router-link to="/publish" class="btn btn-primary home-empty-action">
            <Plus :size="16" aria-hidden="true" />发布闲置
          </router-link>
        </div>
      </div>
    </section>
    <section
      v-if="userStore.isLoggedIn && recommendedItems.length"
      class="recommendations"
    >
      <ItemSection
        title="猜你喜欢"
        :items="recommendedItems"
        :loading="loadingRecommended"
        :liked-items="likedItems"
        :pending-items="pendingItems"
        @toggle-like="toggleLike"
      />
    </section>
    <!-- Eco Stats Bar -->
    <section class="eco-section">
      <div class="container">
        <div class="eco-bar">
          <span class="eco-bar-icon"><Leaf :size="18" /></span>
          <div class="eco-bar-text">
            本月校园交易已减少
            <strong>{{
              carbonStatsLoaded ? carbonStats.monthlySavingKg + 'kg' : '--'
            }}</strong>
            碳排放，相当于种植
            <strong>{{
              carbonStatsLoaded ? carbonStats.treeEquivalent : '--'
            }}</strong>
            棵树的年吸碳量。每一次交易都是对地球的一份善意。
          </div>
        </div>
      </div>
    </section>

    <!-- Hot Categories -->
    <section class="hot-categories" v-if="hotCategories.length > 0">
      <div class="container">
        <div class="section-header">
          <h2 class="section-title">热门分类</h2>
        </div>
        <div class="hot-categories-scroll">
          <div
            v-for="cat in hotCategories"
            :key="cat.id"
            class="hot-category-card"
            role="button"
            tabindex="0"
            @keydown.enter="navigateToCategoryByName(cat.name)"
            @keydown.space.prevent="navigateToCategoryByName(cat.name)"
            @click="navigateToCategoryByName(cat.name)"
          >
            <div class="hot-category-icon">
              <CategoryIcon :name="cat.name" />
            </div>
            <div class="hot-category-info">
              <span class="hot-category-name">{{ cat.name }}</span>
              <span class="hot-category-count">{{ cat.itemCount }} 件在售</span>
            </div>
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              stroke-width="2"
              fill="none"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { campus, banners } from '@/campus';
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCategoryStore } from '@/store/category';
import { useUserStore } from '@/store/user';
import api from '@/api';
import { useCarbonStats } from '@/composables/useCarbonStats';
import { useMobileViewport } from '@/composables/useMobileViewport';
import { logger } from '@/utils/logger';
import ItemSection from '../components/ItemSection.vue';
import { useItemLikes } from '../composables/useItemLikes';
import {
  getConditionText,
  toSectionItem,
  type ItemSectionItem,
} from '../itemDisplay';

import {
  Megaphone,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Leaf,
  Heart,
  MapPin,
  PackageOpen,
  Plus,
} from 'lucide-vue-next';
import CategoryIcon from '../components/CategoryIcon.vue';
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
const noticeOpen = ref(false);
const router = useRouter();
const categoryStore = useCategoryStore();
const userStore = useUserStore();

/** 通过分类名称跳转到分类列表页 */
function navigateToCategoryByName(name: string) {
  router.push('/items/category/' + encodeURIComponent(name));
}

const onSaleTotal = ref<number>();
const hotCategories = computed(() =>
  categoryStore.categoryTree
    .filter((category) => (category.itemCount ?? 0) > 0)
    .sort((a, b) => (b.itemCount ?? 0) - (a.itemCount ?? 0))
    .slice(0, 4)
);
const latestItems = ref<ItemSectionItem[]>([]);
const isMobile = useMobileViewport();
const homeColumns = computed(() => {
  if (!isMobile.value) return [latestItems.value];
  return [
    latestItems.value.filter((_item, index) => index % 2 === 0),
    latestItems.value.filter((_item, index) => index % 2 === 1),
  ];
});
const homeSort = ref<'createdAt' | 'priceAsc' | 'priceDesc'>('createdAt');
const recommendedItems = ref<ItemSectionItem[]>([]);
const loadingRecommended = ref(false);
const { likedItems, pendingItems, toggleLike } = useItemLikes(() =>
  [...recommendedItems.value, ...latestItems.value].map((item) => item.id)
);
const loading = ref(true);
const initialLoading = ref(true);
const error = ref('');
const { carbonStats, carbonStatsLoaded, loadCarbonStats } = useCarbonStats();

async function fetchRecommendedItems(userId: number | undefined) {
  recommendedItems.value = [];
  if (!userId) return;
  loadingRecommended.value = true;
  try {
    const { data } = await api.item.getRecommendedItems();
    if (userStore.user?.id === userId && Array.isArray(data)) {
      recommendedItems.value = data.slice(0, 8).map(toSectionItem);
    }
  } catch (err) {
    logger.error('获取推荐物品失败', err);
  } finally {
    if (userStore.user?.id === userId) loadingRecommended.value = false;
  }
}

watch(
  () => (userStore.isLoggedIn ? userStore.user?.id : undefined),
  fetchRecommendedItems,
  { immediate: true }
);
watch(homeSort, loadLatestItems);
let latestRequest = 0;
async function loadLatestItems() {
  const request = ++latestRequest;
  loading.value = true;
  error.value = '';
  try {
    const response = await api.item.getItems({
      page: 1,
      size: 15,
      sortBy: homeSort.value,
    });
    if (request !== latestRequest) return;
    if (response.code !== 200 || !response.data)
      throw new Error(response.message || '物品加载失败');
    onSaleTotal.value = response.data.totalElements;
    latestItems.value = response.data.content.map(toSectionItem);
  } catch (reason) {
    if (request === latestRequest) {
      error.value = '物品加载失败，请稍后重试';
      logger.error('获取首页物品失败', reason);
    }
  } finally {
    if (request === latestRequest) {
      loading.value = false;
      initialLoading.value = false;
    }
  }
}

onMounted(async () => {
  void categoryStore.fetchAll(true);
  void loadCarbonStats();
  await loadLatestItems();
});

onUnmounted(() => {
  latestRequest++;
});
</script>

<style scoped src="../styles/home.css"></style>
