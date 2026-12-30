<template>
  <div class="item-detail-page">
    <div class="container">
      <header class="mobile-detail-title">
        <router-link to="/items" aria-label="返回列表"><ChevronLeft /></router-link>
        <h1>商品详情</h1>
      </header>
      <router-link to="/items" class="detail-back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M19 12H5m7-7l-7 7 7 7" />
        </svg>
        返回列表
      </router-link>

      <!-- Loading State -->
      <div v-if="loading" class="loading-state" aria-live="polite" role="status">
        <span style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0;">正在加载物品详情…</span>
        <div class="loading-grid">
          <div class="loading-image loading-skeleton"></div>
          <div class="loading-info">
            <div class="loading-skeleton" style="height: 40px; width: 80%"></div>
            <div class="loading-skeleton" style="height: 60px; width: 50%; margin-top: 16px"></div>
            <div class="loading-skeleton" style="height: 120px; margin-top: 24px"></div>
          </div>
        </div>
      </div>

      <!-- Item Detail -->
      <div v-else-if="item" class="detail-layout">
        <!-- Gallery -->
        <div class="detail-gallery">
          <div class="gallery-stage">
          <button v-if="allImages.length>1" class="previous" aria-label="上一张" @click="prevImage"><ChevronLeft/></button>
          <button v-if="allImages.length>1" class="next" aria-label="下一张" @click="nextImage"><ChevronRight/></button>
          <div class="detail-main-img" role="button" tabindex="0" :aria-label="'查看大图，共 ' + allImages.length + ' 张'" @click="openLightbox" @keydown.enter="openLightbox" @keydown.space.prevent="openLightbox">
            <img v-if="currentImage" :src="currentImage" :alt="item.title" class="main-img" loading="eager" />
            <div v-else class="img-placeholder" :style="{ background: getGalleryBg() }">
              <CategoryIcon :name="categoryName"/>
            </div>
            <div class="img-count" v-if="allImages.length > 1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              {{currentThumb+1}} / {{allImages.length}}
            </div>
          </div>
          </div><div class="detail-thumbs" v-if="allImages.length > 1" role="tablist" aria-label="图片缩略图">
            <div
              v-for="(img, index) in allImages"
              :key="index"
              class="detail-thumb"
              :class="{ active: currentThumb === index }"
              role="tab"
              tabindex="0"
              :aria-selected="currentThumb === index"
              :aria-label="'图片 ' + (index + 1)"
              @click="currentThumb = index"
              @keydown.enter="currentThumb = index"
              @keydown.space.prevent="currentThumb = index"
            >
              <img :src="img" :alt="'图片 ' + (index + 1)" loading="lazy" />
            </div>
          </div>
        </div>

        <!-- Lightbox -->
        <div class="lightbox" v-if="showLightbox" role="dialog" aria-modal="true" aria-label="图片灯箱" tabindex="-1" @click="closeLightbox" @keydown.escape="closeLightbox">
          <div class="lightbox-content" @click.stop>
            <button class="lightbox-close" @click="closeLightbox" aria-label="关闭灯箱" ref="closeBtnRef">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
            <button class="lightbox-prev" v-if="allImages.length > 1" @click="prevImage" aria-label="上一张图片">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <img :src="currentImage" :alt="item.title" class="lightbox-img" loading="lazy" />
            <button class="lightbox-next" v-if="allImages.length > 1" @click="nextImage" aria-label="下一张图片">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
            <div class="lightbox-counter" aria-live="polite">{{ currentThumb + 1 }} / {{ allImages.length }}</div>
          </div>
        </div>

        <!-- Info -->
        <div class="detail-info">
          <div>
            <div class="detail-heading">
              <div class="detail-title">{{ item.title }}</div>
              <ItemTools :key="item.id" :item="item" />
            </div>
            <div class="detail-tags" style="margin-top:10px">
              <span class="tag tag-condition">{{ getConditionText(item.condition) }}</span>
              <span class="tag tag-category">
              <CategoryIcon :name="categoryName"/>
              <template v-if="categoryPath.length > 0">
                <span
                  v-for="(cat, idx) in categoryPath"
                  :key="cat.id"
                  class="category-path-segment"
                >
                  <router-link
                    v-if="idx === categoryPath.length - 1"
                    :to="`/items/category/${encodeURIComponent(cat.name)}`"
                    class="category-path-link"
                  >
                    {{ cat.name }}
                  </router-link>
                  <template v-else>
                    <router-link
                      :to="`/items/category/${encodeURIComponent(cat.name)}`"
                      class="category-path-link"
                    >
                      {{ cat.name }}
                    </router-link>
                    <span class="category-path-sep"> / </span>
                  </template>
                </span>
              </template>
              <template v-else>{{ categoryName }}</template>
            </span>
            </div>
          </div>

          <div class="detail-price-row">
            <div class="detail-price">
              <span class="unit">¥</span>{{ item.price?.toLocaleString() }}
            </div>
            <div v-if="item.originalPrice" class="detail-original-price">
              原价 ¥{{ item.originalPrice?.toLocaleString() }}
            </div>
          </div>

          <p class="delivery-line">{{getDeliveryText(item.deliveryMethod)}} · {{item.location || '地点与卖家协商'}} · {{getTimeAgo(item.createdAt)}}</p>
          <!-- Seller Card -->
          <div class="seller-card">
            <div class="seller-avatar"><img v-if="item.sellerAvatar" :src="item.sellerAvatar" alt=""/><template v-else>{{ item.sellerNickname?.charAt(0) || '卖' }}</template></div>
            <div class="seller-info">
              <div class="seller-name">{{ item.sellerNickname || '匿名用户' }} <span v-if="item.sellerVerified" class="tag tag-condition">已认证</span></div>
              <div class="seller-school">{{ item.sellerSchool || '校园卖家' }}</div>
              <div class="seller-rating">
                {{ item.sellerRating ? '评分 ' + item.sellerRating.toFixed(1) : '暂无评分' }}
                <span v-if="item.sellerItemsCount != null"> · 已发布 {{ item.sellerItemsCount }} 件</span>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" @click="viewSellerProfile">查看主页</button>
          </div>

          <section><h3>商品描述</h3><p class="detail-desc">{{item.description || '暂无详细描述'}}</p></section>
          <aside class="trade-note"><strong><ShieldCheck :size="18"/>交易说明</strong><span class="trade-rules">{{campus.rules}}</span></aside>
          <!-- Actions -->
          <div class="detail-actions">
            <button class="btn btn-secondary btn-lg" :disabled="favoritePending" :aria-pressed="isFavorited" @click="toggleFavorite">
              <svg width="18" height="18" viewBox="0 0 24 24" :fill="isFavorited ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
              </svg>
              {{ isFavorited ? '已收藏' : '收藏' }}
            </button>
            <button class="btn btn-secondary btn-lg" @click="handleChat">
              <MessageCircle :size="18"/> 私聊
            </button>
            <button class="btn btn-primary btn-lg" :disabled="unavailable" @click="handleBuy">
              {{ unavailable ? '已停售' : '立即下单' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Related Items -->
      <div class="related-section" v-if="similarItems.length > 0 || sellerItems.length > 0">
        <div class="related-block" v-if="similarItems.length > 0">
          <h3 class="related-title">相似推荐</h3>
          <div class="related-grid">
            <router-link
              v-for="r in similarItems"
              :key="r.id"
              :to="`/item/${r.id}`"
              class="related-card"
            >
              <div class="related-card-img">
                <img v-if="r.coverImage" :src="r.coverImage" :alt="r.title" loading="lazy" />
                <div v-else class="related-img-placeholder">{{ r.title?.charAt(0) || '物' }}</div>
              </div>
              <div class="related-card-body">
                <div class="related-card-title">{{ r.title }}</div>
                <div class="related-card-price">¥{{ r.price?.toLocaleString() }}</div>
                <div class="related-card-seller">{{ r.sellerNickname || '未知卖家' }}</div>
              </div>
            </router-link>
          </div>
        </div>
        <div class="related-block" v-if="sellerItems.length > 0">
          <h3 class="related-title">卖家其他好物</h3>
          <div class="related-grid">
            <router-link
              v-for="r in sellerItems"
              :key="r.id"
              :to="`/item/${r.id}`"
              class="related-card"
            >
              <div class="related-card-img">
                <img v-if="r.coverImage" :src="r.coverImage" :alt="r.title" loading="lazy" />
                <div v-else class="related-img-placeholder">{{ r.title?.charAt(0) || '物' }}</div>
              </div>
              <div class="related-card-body">
                <div class="related-card-title">{{ r.title }}</div>
                <div class="related-card-price">¥{{ r.price?.toLocaleString() }}</div>
                <div class="related-card-seller">{{ r.sellerNickname || '未知卖家' }}</div>
              </div>
            </router-link>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { campus } from '@/campus';
import CategoryIcon from '../components/CategoryIcon.vue';
import { MessageCircle, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { confirmPurchase } from '../purchase';
import api from '@/api';
import { useUserStore } from '@/store/user';
import { getCategoryColorById, getConditionText, getDeliveryText, getTimeAgo } from '../itemDisplay';
import { useCategoryStore } from '@/store/category';
import type { ItemInfo, ItemSummary } from '@/types/api';
import { useItemGallery } from '../composables/useItemGallery';
import { useItemLikes } from '../composables/useItemLikes';
import ItemTools from '../components/ItemTools.vue';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const categoryStore = useCategoryStore();

const loading = ref(true);
const item = ref<ItemInfo | null>(null);
const unavailable = computed(() => !!item.value?.status && item.value.status !== 'ON_SALE');
const {
  allImages, currentThumb, currentImage, showLightbox, closeBtnRef,
  openLightbox, closeLightbox, prevImage, nextImage,
} = useItemGallery(item);
const similarItems = ref<ItemSummary[]>([]);
const sellerItems = ref<ItemSummary[]>([]);

/** 当前物品的分类路径（一级 > 二级） */
const categoryPath = computed(() => {
  if (!item.value?.categoryId) return [];
  return categoryStore.getCategoryPath(item.value.categoryId);
});
const categoryName = computed(() => {
  const path = categoryPath.value;
  return path[path.length - 1]?.name || item.value?.categoryName || '未分类';
});

const getGalleryBg = () => {
  const id = item.value?.categoryId ?? 0;
  return getCategoryColorById(id);
};

const fetchItemDetail = async () => {
  const itemId = route.params.id;
  if (typeof itemId !== 'string') return;
  closeLightbox();
  currentThumb.value = 0;
  item.value = null;
  similarItems.value = [];
  sellerItems.value = [];
  loading.value = true;
  try {
    const response = await api.item.getItem(itemId);
    if (itemId !== route.params.id) return;
    item.value = response.data;
    if (response.data.categoryId) void categoryStore.fetchAll();
    fetchRelatedItems(itemId);
  } catch (error: unknown) {
    if (itemId !== route.params.id) return;
    ElMessage.error(error instanceof Error ? error.message : '获取物品详情失败');
    router.push('/');
  } finally {
    if (itemId === route.params.id) loading.value = false;
  }
};

const fetchRelatedItems = async (itemId: number | string) => {
  try {
    const res = await api.item.getRelatedItems(itemId);
    if (itemId === route.params.id && res.data) {
      const data = res.data;
      similarItems.value = (data.similarItems || []).slice(0, 6);
      sellerItems.value = (data.sellerItems || []).slice(0, 4);
    }
  } catch {
    // Non-critical data, silent fail
  }
};

const { likedItems, pendingItems, toggleLike } = useItemLikes(() => item.value?.id);
const isFavorited = computed(() => !!item.value && likedItems.value.has(item.value.id));
const favoritePending = computed(() => !!item.value && pendingItems.value.has(item.value.id));
function toggleFavorite() {
  if (item.value) return toggleLike(item.value.id);
}

const handleChat = async () => {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录');
    router.push('/login');
    return;
  }
  try {
    const detail = item.value;
    if (!detail?.userId) {
      ElMessage.error('无法获取卖家信息');
      return;
    }
    const response = await api.chat.createChat(detail.userId, detail.id);
    if (response.code === 200 && response.data) {
      const chatId = response.data.id || response.data;
      router.push(`/user/chat?chatId=${chatId}`);
    }
  } catch (error: unknown) {
    ElMessage.error(error instanceof Error ? error.message : '联系卖家失败');
  }
};

const handleBuy = async () => {
  if (!item.value || unavailable.value) return;
  const itemId = item.value.id;
  if (!userStore.isLoggedIn) {
    sessionStorage.setItem('pendingPurchase', JSON.stringify({ itemId }));
    ElMessage.warning('请先登录');
    router.push('/login');
    return;
  }
  if (await confirmPurchase(itemId)) {
    ElMessage.success('下单成功');
    router.push('/user/orders');
  }
};

const viewSellerProfile = () => {
  if (item.value?.userId) {
    router.push(`/seller/${item.value.userId}`);
  }
};

watch(() => route.params.id, fetchItemDetail, { immediate: true });
</script>

<style scoped src="../styles/item-detail.css"></style>

<style scoped>
.category-path-link {
  color: inherit;
  text-decoration: none;
  transition: color 0.2s;
}
.category-path-link:hover {
  color: var(--accent, #4f46e5);
  text-decoration: underline;
}
.category-path-sep {
  margin: 0 2px;
  opacity: 0.5;
}

.related-section {
  margin-top: 48px;
  padding-top: 32px;
  border-top: 1px solid var(--border, #e5e7eb);
}

.related-block {
  margin-bottom: 32px;
}

.related-title {
  font-size: 1.125rem;
  font-weight: 600;
  margin-bottom: 16px;
  color: var(--text-primary, #111827);
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 16px;
}

.related-card {
  text-decoration: none;
  color: inherit;
  border-radius: 10px;
  overflow: hidden;
  background: var(--surface, #fff);
  border: 1px solid var(--border, #e5e7eb);
  transition: transform 0.15s, box-shadow 0.15s;
}

.related-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.related-card-img {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--surface-alt, #f3f4f6);
}

.related-card-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.related-img-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  color: var(--text-tertiary, #9ca3af);
  background: var(--surface-alt, #f3f4f6);
}

.related-card-body {
  padding: 10px 12px 12px;
}

.related-card-title {
  font-size: 0.8125rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-primary, #111827);
}

.related-card-price {
  font-size: 1rem;
  font-weight: 700;
  color: var(--accent, #4f46e5);
  margin-top: 4px;
}

.related-card-seller {
  font-size: 0.75rem;
  color: var(--text-tertiary, #9ca3af);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
