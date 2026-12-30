<template>
  <div class="orders-page">
    <PageHeader :title="'我的订单'" :subtitle="pageSubtitle">
      <template #action>
        <div class="view-switch">
          <button
            class="view-btn"
            :class="{ active: currentView === 'buyer' }"
            @click="setView('buyer')"
          >
            我买到的
          </button>
          <button
            class="view-btn"
            :class="{ active: currentView === 'seller' }"
            @click="setView('seller')"
          >
            我卖出的
          </button>
          <NavigationIndicator selector=".view-btn.active" :variant="isMobile ? 'underline' : 'background'" />
        </div>
      </template>
    </PageHeader>

    <FilterTabs variant="underline" :modelValue="currentTab" :tabs="tabs" @update:modelValue="handleTabChange" />

    <div :aria-label="currentViewLabel" class="orders-panel" v-loading="initialLoading" :aria-busy="loading || initialLoading" aria-live="polite">
      <div class="orders-list" v-if="orders.length > 0">
        <div v-for="order in orders" :key="order.id" class="order-card">
          <div class="order-header">
            <div class="order-info">
              <img v-if="order.partnerAvatar" class="partner-avatar" :src="order.partnerAvatar" alt="" />
              <strong class="partner-name">{{ order.partnerNickname || (currentView === 'buyer' ? '卖家 #' + order.sellerId : '买家 #' + order.buyerId) }}</strong>
              <span class="order-time">{{ formatTime(order.createdAt) }}</span>
            </div>
            <span class="order-status" :class="getOrderStatusClass(order.orderStatus)">
              {{ getOrderStatusText(order.orderStatus) }}
            </span>
          </div>

          <div class="order-body">
            <router-link class="order-item" :to="'/item/' + order.itemId">
              <img
                :src="order.itemCover || fallbackCover"
                :alt="order.itemTitle"
                class="item-image"
                loading="lazy"
              />
              <div class="item-details">
                <h4 class="item-title">{{ order.itemTitle }}</h4>
                <p class="item-meta order-number">订单号：{{ order.orderNo }}</p>
              </div>
            </router-link>

            <div class="order-price">
              <span class="price-label">金额</span>
              <span class="price-value">¥{{ formatPrice(order.price) }}</span>
            </div>

            <div class="order-actions">
              <p v-if="getOrderHint(order)" class="order-hint">
                {{ getOrderHint(order) }}
              </p>
              <div class="action-buttons">
                <el-button
                  v-for="action in getActions(order)"
                  :key="action.key"
                  :type="action.type"
                  size="small"
                  :class="action.className"
                  @click="handleAction(action.key, order)"
                >
                  {{ action.label }}
                </el-button>
                <el-button
                  size="small"
                  plain
                  @click="viewDetail(order)"
                  class="detail-btn"
                >
                  查看商品
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <EmptyState
        v-else-if="!initialLoading"
        :title="emptyTitle"
        :description="emptyDesc"
      >
        <template #action>
          <router-link to="/items" class="empty-action-btn">浏览物品</router-link>
        </template>
      </EmptyState>
    </div>

    <div class="pagination-wrap" v-if="total > pageSize">
      <el-pagination
        v-model:current-page="currentPage"
        :page-size="pageSize"
        layout="prev, pager, next"
        :total="total"
        @current-change="handlePageChange"
        class="custom-pagination"
      />
    </div>

    <el-dialog
      v-model="showReviewDialog"
      title="评价商品"
      width="480px"
      class="review-dialog"
    >
      <div class="review-form">
        <div class="review-item-info">
          <img
            :src="currentReviewOrder?.itemCover || fallbackCover"
            class="review-item-image"
            loading="lazy"
          />
          <span class="review-item-title">
            {{ currentReviewOrder?.itemTitle }}
          </span>
        </div>
        <div class="rating-section">
          <span class="rating-label">商品评分</span>
          <div class="rating-stars">
            <Star
              v-for="i in 5"
              :key="i"
              :size="32"
              :fill="i <= reviewRating ? 'var(--accent-color)' : 'var(--border-default)'"
              :color="i <= reviewRating ? 'var(--accent-color)' : 'var(--border-default)'"
              class="star-icon"
              @click="reviewRating = i"
            />
          </div>
        </div>
        <el-input
          v-model="reviewContent"
          type="textarea"
          :rows="4"
          placeholder="分享你的购买体验..."
          maxlength="200"
          show-word-limit
        />
      </div>
      <template #footer>
        <el-button @click="showReviewDialog = false">取消</el-button>
        <el-button type="primary" @click="submitReview" class="submit-review-btn">
          提交评价
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import type { OrderSummary } from '@/types/order';
import { useOrderActions } from '../composables/useOrderActions';
import { fallbackCover, formatPrice } from '../orderDisplay';
import api from '@/api';
import { Star } from 'lucide-vue-next';
import {
  getOrderActions,
  getOrderHint as buildOrderHint,
  getOrderStatusClass,
  getOrderStatusOptions,
  getOrderStatusText,
  normalizeOrder,
  sanitizeOrderStatus,
  sanitizeOrderView,
} from '@/utils/business/orderFlow';
import PageHeader from '@/components/common/PageHeader.vue';
import FilterTabs from '@/components/common/FilterTabs.vue';
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import { useMobileViewport } from '@/composables/useMobileViewport';
import EmptyState from '@/components/common/EmptyState.vue';

const route = useRoute();
const router = useRouter();
const isMobile = useMobileViewport();

const currentView = ref(sanitizeOrderView(route.query.view as string));
const currentTab = ref(sanitizeOrderStatus(route.query.status as string | undefined));
const currentPage = ref(1);
const pageSize = ref(10);
const total = ref(0);
const orders = ref<OrderSummary[]>([]);
const loading = ref(false);
const initialLoading = ref(true);
let latestRequest = 0;

const currentViewLabel = computed(() =>
  currentView.value === 'buyer' ? '买家视角' : '卖家视角'
);

const pageSubtitle = computed(() =>
  currentView.value === 'buyer' ? '跟进支付、收货与评价' : '处理发货与成交进度'
);

const tabs = computed(() =>
  getOrderStatusOptions(currentView.value).map((tab) => ({
    ...tab,
    label: tab.value === 'SHIPPED' && currentView.value === 'buyer' ? '待收货'
      : tab.value === 'CANCELLED' ? '已关闭' : tab.label,
    count: tab.value === 'ALL' && currentTab.value === 'ALL' ? total.value : undefined,
  }))
);

const emptyTitle = computed(() =>
  currentView.value === 'buyer' ? '暂无买到的订单' : '暂无卖出的订单'
);

const emptyDesc = computed(() =>
  currentView.value === 'buyer'
    ? '你还没有相关订单，去挑一件心仪的闲置吧'
    : '暂时还没有成交订单，商品卖出后会在这里出现'
);

const formatTime = (time: string) => {
  if (!time) return '';
  return new Date(time).toLocaleDateString();
};

const syncQuery = async () => {
  const query: Record<string, string> = {};

  if (currentView.value === 'seller') {
    query.view = 'seller';
  }

  if (currentTab.value !== 'ALL') {
    query.status = currentTab.value;
  }

  await router.replace({ path: '/user/orders', query });
};

const loadOrders = async () => {
  const request = ++latestRequest;
  loading.value = true;

  try {
    const params: Record<string, unknown> = {
      page: currentPage.value,
      size: pageSize.value,
    };

    if (currentTab.value !== 'ALL') {
      params.status = currentTab.value;
    }

    const response =
      currentView.value === 'seller'
        ? await api.order.getSellerOrders(params)
        : await api.order.getBuyerOrders(params);

    if (request !== latestRequest) return;
    const pageData = response.data;
    orders.value = (pageData?.content || []).map(order => normalizeOrder(order));
    total.value = pageData?.totalElements ?? pageData?.total ?? orders.value.length;
  } catch (error: unknown) {
    if (request !== latestRequest) return;
    orders.value = [];
    total.value = 0;
    ElMessage.error(error instanceof Error ? error.message : '获取订单失败');
  } finally {
    if (request === latestRequest) {
      loading.value = false;
      initialLoading.value = false;
    }
  }
};

const setView = async (view: string) => {
  const nextView = sanitizeOrderView(view);
  if (currentView.value === nextView) return;

  currentView.value = nextView;
  await resetOrders();
};

const handleTabChange = async (value: string) => {
  const nextStatus = sanitizeOrderStatus(value);
  if (currentTab.value === nextStatus) return;

  currentTab.value = nextStatus;
  currentPage.value = 1;
  await syncQuery();
  await loadOrders();
};

async function resetOrders() {
  currentTab.value = 'ALL';
  currentPage.value = 1;
  await syncQuery();
  await loadOrders();
}

const {
  handleAction,
  showReviewDialog,
  currentReviewOrder,
  reviewRating,
  reviewContent,
  submitReview,
} = useOrderActions(resetOrders);

const getActions = (order: OrderSummary) =>
  getOrderActions(order.orderStatus, currentView.value);

const getOrderHint = (order: OrderSummary) =>
  buildOrderHint(order.orderStatus, currentView.value);

const viewDetail = (order: OrderSummary) => {
  router.push(`/item/${order.itemId}`);
};

const handlePageChange = async (page: number) => {
  currentPage.value = page;
  await syncQuery();
  await loadOrders();
};

onMounted(async () => {
  await loadOrders();
});
</script>

<style scoped src="../styles/orders.css"></style>
