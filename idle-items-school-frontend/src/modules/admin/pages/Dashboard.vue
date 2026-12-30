<template>
  <div class="dashboard" :aria-busy="loading">
    <div class="dashboard-heading">
      <h2 class="section-title">数据仪表盘</h2>
      <div class="dashboard-period">
        <span
          >{{ dateRange.startDate.replace(/-/g, '.') }} –
          {{ dateRange.endDate.replace(/-/g, '.') }}</span
        >
        <el-select
          v-model="period"
          aria-label="统计时间范围"
          @change="fetchDashboardData"
        >
          <el-option value="7" label="近 7 天" />
          <el-option value="30" label="近 30 天" />
        </el-select>
        <button
          type="button"
          class="dashboard-refresh"
          aria-label="刷新数据"
          :disabled="loading || todoLoading"
          @click="refresh"
        >
          <RefreshCw :size="18" />
        </button>
      </div>
    </div>
    <div class="stats-grid">
      <div
        v-for="stat in statCards"
        :key="stat.label"
        class="stat-card"
        :class="stat.className"
      >
        <div class="stat-header">
          <span class="stat-label">{{ stat.label }}</span>
          <div class="stat-icon"><component :is="stat.icon" :size="20" /></div>
        </div>
        <div class="stat-value">{{ formatNumber(stat.value) }}</div>
        <div class="stat-change">
          今日新增 {{ formatNumber(stat.today) }} {{ stat.unit
          }}<router-link v-if="stat.href" :to="stat.href"
            >去审核 <ArrowRight :size="15"
          /></router-link>
        </div>
      </div>
    </div>
    <div class="dashboard-layout">
      <section class="trend-panel">
        <h3 class="section-subtitle">订单与成交额趋势</h3>
        <OrderTrendChart v-if="trend.length" :data="trend" />
        <p v-else class="dashboard-empty" role="status">
          {{ todoLoading ? '正在加载…' : '暂无趋势数据' }}
        </p>
      </section>
      <section class="category-panel">
        <header>
          <h3 class="section-subtitle">商品分类分布</h3>
          <span>共 {{ formatNumber(categoryTotal) }} 件</span>
        </header>
        <div v-if="categoryCounts.length" class="category-bars">
          <div
            v-for="(category, index) in categoryCounts"
            :key="category.id"
            class="category-bar"
          >
            <span>{{ category.name }}</span>
            <div class="category-track">
              <i
                :class="{ muted: index > 2 }"
                :style="{
                  width: (category.itemCount / categoryMaximum) * 100 + '%',
                }"
              ></i>
            </div>
            <b>{{ formatNumber(category.itemCount) }}</b>
          </div>
        </div>
        <p v-else class="dashboard-empty">
          {{ loading ? '正在加载…' : '暂无分类数据' }}
        </p>
      </section>
      <section class="todo-section">
        <header>
          <h3 class="section-subtitle">最近待处理</h3>
          <span>全部 {{ todoTotal }} 项</span>
        </header>
        <p v-if="todoLoading" class="dashboard-empty" role="status">加载中…</p>
        <p v-else-if="!todoItems.length" class="dashboard-empty">
          暂无待办事项
        </p>
        <table v-else class="todo-table">
          <thead>
            <tr>
              <th>事项类型</th>
              <th>待处理对象</th>
              <th>提交时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in todoItems" :key="item.id" class="todo-item">
              <td class="todo-type">
                <span :class="['todo-badge', item.type]">{{
                  item.description || todoLabels[item.type] || '待处理'
                }}</span>
              </td>
              <td class="todo-content">
                <h4 class="todo-title">{{ item.title }}</h4>
              </td>
              <td class="todo-time">{{ item.time }}</td>
              <td class="todo-action">
                <router-link
                  v-if="todoLinks[item.type]"
                  :to="todoLinks[item.type]"
                  >{{
                    item.type === 'item' || item.type === 'verification'
                      ? '去审核'
                      : '去处理'
                  }}<ArrowRight :size="15"
                /></router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
    <details class="dashboard-more">
      <summary>快捷操作与最近活动</summary>
      <div class="actions-grid">
        <router-link
          v-for="action in quickActions"
          :key="action.path"
          :to="action.path"
          class="action-card"
          >{{ action.label }}<ChevronRight :size="16"
        /></router-link>
      </div>
      <div v-if="recentActivities.length" class="activity-list">
        <p v-for="activity in recentActivities" :key="activity.id">
          {{ activity.text }} <time>{{ activity.time }}</time>
        </p>
      </div>
      <p v-else class="dashboard-empty">暂无最新活动</p>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import {
  ArrowRight,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Package,
  RefreshCw,
  Users,
} from 'lucide-vue-next';
import api from '@/api';
import type { DashboardData, AdminCategory } from '@/types/admin';
import OrderTrendChart from '../components/OrderTrendChart.vue';
import { logger } from '@/utils/logger';

const loading = ref(false);
const todoLoading = ref(false);
const period = ref('7');
const dateRange = computed(() => ({
  startDate: dayjs()
    .subtract(Number(period.value) - 1, 'day')
    .format('YYYY-MM-DD'),
  endDate: dayjs().format('YYYY-MM-DD'),
}));
const trend = ref<DashboardData['orderTrend']>([]);
const todoItems = ref<NonNullable<DashboardData['todoItems']>>([]);
const recentActivities = ref<NonNullable<DashboardData['recentActivities']>>(
  []
);
const categoryCounts = ref<Array<AdminCategory & { itemCount: number }>>([]);
const categoryTotal = computed(() =>
  categoryCounts.value.reduce((sum, category) => sum + category.itemCount, 0)
);
const categoryMaximum = computed(() =>
  Math.max(1, ...categoryCounts.value.map((category) => category.itemCount))
);
const todoTotal = computed(() =>
  todoItems.value.reduce((sum, item) => sum + item.count, 0)
);
const todoLinks: Record<string, string> = {
  item: '/admin/items',
  verification: '/admin/verification',
  order: '/admin/orders',
  report: '/admin/item-reports',
  dispute: '/admin/disputes',
  feedback: '/admin/category-feedbacks',
};
const todoLabels: Record<string, string> = {
  item: '商品审核',
  verification: '实名认证',
  order: '订单',
  report: '举报投诉',
  dispute: '纠纷',
  feedback: '意见反馈',
};
const quickActions = [
  { path: '/admin/users', label: '用户管理' },
  { path: '/admin/verification', label: '实名认证' },
  { path: '/admin/items', label: '物品管理' },
  { path: '/admin/categories', label: '分类管理' },
  { path: '/admin/category-feedbacks', label: '意见反馈' },
  { path: '/admin/orders', label: '订单管理' },
  { path: '/admin/statistics', label: '数据统计' },
  { path: '/admin/logs', label: '操作日志' },
];
const stats = ref({
  completed: 0,
  pending: 0,
  totalUsers: 0,
  newUsersToday: 0,
  totalItems: 0,
  newItemsToday: 0,
  newOrdersToday: 0,
});
const statCards = computed(() => [
  {
    label: '总用户数',
    value: stats.value.totalUsers,
    today: stats.value.newUsersToday,
    unit: '人',
    icon: Users,
    className: 'card-total',
  },
  {
    label: '商品总数',
    value: stats.value.totalItems,
    today: stats.value.newItemsToday,
    unit: '件',
    icon: Package,
    className: 'card-secondary',
  },
  {
    label: '成交订单',
    value: stats.value.completed,
    today: stats.value.newOrdersToday,
    unit: '笔订单',
    icon: ClipboardList,
    className: 'card-success',
  },
  {
    label: '待审核商品',
    value: stats.value.pending,
    today: stats.value.newItemsToday,
    unit: '件商品',
    icon: ClipboardCheck,
    className: 'card-info',
    href: '/admin/items',
  },
]);
const formatNumber = (value: number) =>
  Number(value || 0).toLocaleString('zh-CN');

async function fetchStats() {
  loading.value = true;
  const results = await Promise.allSettled([
    api.admin.users.getUserStats(),
    api.admin.items.getItemStats(),
    api.admin.orders.getStats(),
    api.admin.categories.getCategories(),
  ]);
  const [users, items, orders, categories] = results;
  if (users.status === 'fulfilled' && users.value.code === 200) {
    stats.value.totalUsers = users.value.data.total || 0;
    stats.value.newUsersToday = users.value.data.todayNew || 0;
  }
  if (items.status === 'fulfilled' && items.value.code === 200) {
    stats.value.totalItems = items.value.data.total || 0;
    stats.value.newItemsToday = items.value.data.todayNew || 0;
    stats.value.pending = items.value.data.pending || 0;
  }
  if (orders.status === 'fulfilled' && orders.value.code === 200) {
    const data = orders.value.data;
    stats.value.completed = data.completed || 0;
    stats.value.newOrdersToday = data.todayNew || 0;
  }
  if (categories.status === 'fulfilled' && categories.value.code === 200) {
    const data = categories.value.data;
    const entries = Array.isArray(data) ? data : data.content;
    categoryCounts.value = entries
      .filter((category) => category.parentId == null)
      .map((category) => ({ ...category, itemCount: category.itemCount || 0 }));
  }
  if (results.some((result) => result.status === 'rejected')) {
    logger.error('获取仪表盘统计失败');
    ElMessage.error('部分统计数据加载失败，请刷新重试');
  }
  loading.value = false;
}
let dashboardRequest = 0;
async function fetchDashboardData() {
  const request = ++dashboardRequest;
  todoLoading.value = true;
  try {
    const response = await api.admin.statistics.getDashboard({
      timeRange: 'custom',
      ...dateRange.value,
    });
    if (request !== dashboardRequest) return;
    if (response.code === 200 && response.data) {
      trend.value = response.data.orderTrend || [];
      todoItems.value = response.data.todoItems || [];
      recentActivities.value = response.data.recentActivities || [];
    }
  } catch (error) {
    if (request !== dashboardRequest) return;
    logger.error('获取仪表盘数据失败', error);
    ElMessage.error('趋势与待办加载失败，请刷新重试');
  } finally {
    if (request === dashboardRequest) {
      todoLoading.value = false;
    }
  }
}
function refresh() {
  void fetchStats();
  void fetchDashboardData();
}
onMounted(refresh);
</script>
<style scoped src="../styles/dashboard.css"></style>
