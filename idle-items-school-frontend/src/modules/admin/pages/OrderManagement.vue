<template>
  <div class="order-management">
    <div class="page-intro">
      <h2 class="section-title">订单管理</h2>
      <p class="section-desc">按统一状态机查看订单、处理退款审批和管理员取消</p>
    </div>

    <div class="stats-grid stats-grid-primary order-summary" aria-label="按订单状态筛选">
      <button v-for="card in statusCards" :key="card.status" class="stat-card" type="button"
        :aria-pressed="(orderStatus || '') === card.status" :disabled="loading"
        @click="orderStatus = card.status; handleSearch()">
        <span class="stat-label">{{card.label}}</span>
        <strong class="stat-value">{{card.value}}</strong>
      </button>
      <div class="stat-card"><span class="stat-label">成交总额</span>
        <strong class="stat-value">¥{{Number(stats.amount || 0).toLocaleString()}}</strong>
      </div>
    </div>

    <div class="content-card" aria-live="polite">
      <div class="filters-bar" :class="{'is-open':filtersOpen}">
        <div class="filter-search">
          <Search class="search-icon" :size="16" />
          <input
            v-model="searchKeyword"
            class="search-input"
            type="text"
            placeholder="搜索订单号、物品名称或买家姓名"
            @keyup.enter="handleSearch"
          />
        </div>
        <button v-if="mobileView" class="btn btn-ghost toggle-filters" :aria-expanded="filtersOpen" @click="filtersOpen=!filtersOpen">{{filtersOpen?'收起':'筛选'}}</button>
        <div v-show="!mobileView || filtersOpen" class="filter-selects">
          <el-select v-model="orderStatus" placeholder="全部状态" clearable>
            <el-option
              v-for="option in ADMIN_ORDER_STATUS_OPTIONS"
              :key="option.value || 'all-status'"
              :value="option.value"
              :label="option.label"
            />
          </el-select>
          <el-select v-model="paymentMethod" placeholder="全部支付方式" clearable>
            <el-option
              v-for="option in ADMIN_ORDER_PAYMENT_OPTIONS"
              :key="option.value || 'all-payment'"
              :value="option.value"
              :label="option.label"
            />
          </el-select>
        </div>
        <div v-show="!mobileView || filtersOpen" class="filter-actions">
          <button class="btn btn-primary btn-sm" @click="handleSearch();filtersOpen=false">查询</button>
          <button class="btn btn-ghost btn-sm" @click="handleReset">重置</button>
        </div>
      </div>

      <div class="bulk-bar" v-if="selectedOrders.length">
        <span>已选择 {{ selectedOrders.length }} 项</span>
        <button class="btn btn-warning" @click="handleBulkCancel" :disabled="bulkLoading">
          {{ bulkLoading ? '处理中...' : '批量取消' }}
        </button>
      </div>

      <div class="column-choice"><el-checkbox v-model="expandedColumns">显示更多字段</el-checkbox></div>
      <el-table class="record-table"
        :data="orders"
        row-key="id"
        v-loading="loading"
        @selection-change="handleSelectionChange"
        :stripe="!mobileView"
        empty-text="暂无符合条件的订单"
      >
        <el-table-column type="selection" width="50" :selectable="(row: AdminOrder) => canAdminCancelOrder(row.orderStatus)" />
        <el-table-column label="订单号" class-name="field-订单号" width="158">
          <template #default="{ row }">
            <div class="mono">{{ row.orderNo }}</div>
            <div class="subtext">#{{ row.id }}</div>
          </template>
        </el-table-column>
        <el-table-column label="物品" class-name="field-物品" min-width="200">
          <template #default="{ row }">
            <div class="item-cell">
              <img :src="row.itemCover || fallbackCover" :alt="row.itemTitle" class="thumb" loading="lazy" />
              <div>
                <div>{{ row.itemTitle }}</div>
                <div class="subtext">商品ID {{ row.itemId }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="金额" class-name="field-金额" width="100">
          <template #default="{ row }">
            <span class="price">¥{{ formatPrice(row.price) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="expandedColumns" label="支付方式" class-name="field-支付方式" width="120">
          <template #default="{ row }">
            <div>{{ getAdminPaymentText(row.paymentMethod) }}</div>
            <div :class="row.paymentTime ? 'status-paid' : 'status-unpaid'" class="pay-flag">
              {{ row.paymentTime ? '已支付' : '未支付' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" class-name="field-状态" width="120">
          <template #default="{ row }">
            <span class="badge" :class="getAdminOrderStatusClass(row.orderStatus)">
              {{ getAdminOrderStatusText(row.orderStatus) }}
            </span>
            <div v-if="getStatusTime(row)" class="subtext">{{ formatDateTime(getStatusTime(row)) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="买家" class-name="field-买家" width="132">
          <template #default="{ row }">
            <div>{{ row.buyerName || `用户#${row.buyerId}` }}</div>
            <div class="subtext">{{ row.buyerPhone || '未填写' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="卖家" class-name="field-卖家" width="100">
          <template #default="{ row }">
            {{ row.sellerName || ('卖家 #' + row.sellerId) }}
          </template>
        </el-table-column>
        <el-table-column v-if="expandedColumns" label="创建时间" class-name="field-创建时间" width="170">
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <!-- @vue-generic {AdminOrder} -->
        <el-table-column label="操作" class-name="field-操作" width="176" fixed="right">
          <template #default="{ row }">
            <div class="actions">
              <button v-for="action in getAdminOrderActions(row)" :key="action.key"
                class="action-btn" :class="`action-btn-${action.tone}`"
                @click="handleAction(action.key, row)">
                {{ action.label }}
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="footer-bar">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :page-sizes="[4, 8, 10, 20, 50]"
          :total="total"
           :layout="mobileView?'total, prev, next':'total, sizes, prev, pager, next, jumper'"
          @current-change="changePage"
          @size-change="handleSizeChange"
        />
      </div>
    </div>

    <el-dialog v-model="detailDialogVisible" title="订单详情" width="680px">
      <div v-if="currentOrder" class="detail">
        <div class="detail-row">
          <span>订单号</span><strong>{{ currentOrder.orderNo }}</strong>
        </div>
        <div class="detail-row">
          <span>状态</span
          ><span
            class="badge"
            :class="getAdminOrderStatusClass(currentOrder.orderStatus)"
            >{{ getAdminOrderStatusText(currentOrder.orderStatus) }}</span
          >
        </div>
        <div class="detail-row">
          <span>物品</span><strong>{{ currentOrder.itemTitle }}</strong>
        </div>
        <div class="detail-row">
          <span>金额</span
          ><strong>¥{{ formatPrice(currentOrder.price) }}</strong>
        </div>
        <div class="detail-row">
          <span>支付方式</span
          ><span>{{ getAdminPaymentText(currentOrder.paymentMethod) }}</span>
        </div>
        <div class="detail-row">
          <span>买家</span
          ><span>{{
            currentOrder.buyerName || `用户#${currentOrder.buyerId}`
          }}</span>
        </div>
        <div class="detail-row">
          <span>卖家</span><span>{{currentOrder.sellerName}} #{{currentOrder.sellerId}}</span>
        </div>
        <div class="detail-row">
          <span>电话</span
          ><span>{{ currentOrder.buyerPhone || '未填写' }}</span>
        </div>
        <div class="detail-row">
          <span>地址</span
          ><span>{{ currentOrder.buyerAddress || '未填写' }}</span>
        </div>
        <div v-if="currentOrder.cancelReason" class="remark">
          取消原因：{{ currentOrder.cancelReason }}
        </div>
        <div v-if="currentOrder.refundReason" class="remark">
          退款原因：{{ currentOrder.refundReason }}
        </div>
      </div>
      <template #footer>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
        <el-button
          v-if="currentOrder && canAdminApproveRefund(currentOrder.orderStatus)"
          type="primary"
          @click="handleApproveRefund(currentOrder)"
          >审批退款</el-button
        >
        <el-button
          v-if="currentOrder && canAdminCancelOrder(currentOrder.orderStatus)"
          type="danger"
          @click="handleCancel(currentOrder)"
          >取消订单</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useMobileViewport } from '@/composables/useMobileViewport';
const mobileView = useMobileViewport();
const expandedColumns = ref(false);
const filtersOpen = ref(false);
import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import api from '@/api';
import type { AdminOrder } from '@/types/admin';
import { Search } from 'lucide-vue-next';
import {
  ADMIN_ORDER_PAYMENT_OPTIONS,
  ADMIN_ORDER_STATUS_OPTIONS,
  canAdminApproveRefund,
  canAdminCancelOrder,
  getAdminOrderActions,
  getAdminOrderStatusClass,
  getAdminOrderStatusText,
  getAdminOrderStatusTime,
  getAdminPaymentText,
  normalizeAdminOrder,
} from '../orderFlow';

const fallbackCover =
  import.meta.env.BASE_URL + 'placeholder.png';
const searchKeyword = ref('');
const orderStatus = ref('');
const paymentMethod = ref('');
const loading = ref(false);
const orders = ref<AdminOrder[]>([]);
const selectedOrders = ref<number[]>([]);
const page = ref(1);
const pageSize = ref(mobileView.value ? 4 : 8);
const total = ref(0);
const detailDialogVisible = ref(false);
const currentOrder = ref<AdminOrder | null>(null);
const bulkLoading = ref(false);
const stats = ref({
  total: 0,
  pendingPayment: 0,
  pendingShipment: 0,
  shipped: 0,
  refundRequested: 0,
  completed: 0,
  amount: 0,
});

const statusCards = computed(() => [
  { status: '', label: '订单总数', value: stats.value.total },
  { status: 'PENDING_PAYMENT', label: '待支付', value: stats.value.pendingPayment },
  { status: 'PENDING_SHIPMENT', label: '待发货', value: stats.value.pendingShipment },
  { status: 'SHIPPED', label: '待收货', value: stats.value.shipped },
  { status: 'REFUND_REQUESTED', label: '退款中', value: stats.value.refundRequested },
  { status: 'COMPLETED', label: '已完成', value: stats.value.completed },
]);

const formatPrice = (price: number) => {
  const value = Number(price || 0);
  return Number.isInteger(value) ? `${value}` : value.toFixed(2);
};
const formatDateTime = (value: string) =>
  value ? new Date(value).toLocaleString() : '';
const getStatusTime = getAdminOrderStatusTime;

function actionError(error: unknown, fallback: string) {
  const message = error && typeof error === 'object' && 'message' in error && error.message;
  return typeof message === 'string' && message ? message : fallback;
}

const fetchOrders = async () => {
  loading.value = true;
  try {
    const params = {
      page: page.value,
      size: pageSize.value,
      keyword: searchKeyword.value.trim() || undefined,
      status:
        orderStatus.value && orderStatus.value !== 'ALL'
          ? orderStatus.value
          : undefined,
      paymentMethod: paymentMethod.value || undefined,
    };
    const response = await api.admin.orders.getOrders(params);
    const orderData = response.data;
    orders.value = (orderData.content || []).map(order => normalizeAdminOrder(order));
    total.value = orderData.totalElements || 0;
    selectedOrders.value = selectedOrders.value.filter((id) =>
      orders.value.some(
        (order) => order.id === id && canAdminCancelOrder(order.orderStatus)
      )
    );
  } catch (error) {
    ElMessage.error(actionError(error, '获取订单失败'));
  } finally {
    loading.value = false;
  }
};

const fetchStats = async () => {
  const response = await api.admin.orders.getStats();
  stats.value = { ...stats.value, ...response.data };
};

const fetchOrderDetail = async (orderId: number) => {
  const response = await api.admin.orders.getOrder(orderId);
  return normalizeAdminOrder(response.data);
};

const refreshData = async () => {
  try {
    await Promise.all([fetchOrders(), fetchStats()]);
  } catch (error) {
    ElMessage.error(actionError(error, '刷新数据失败'));
  }
};

const handleSearch = async () => {
  page.value = 1;
  await fetchOrders();
};
const handleReset = async () => {
  searchKeyword.value = '';
  orderStatus.value = '';
  paymentMethod.value = '';
  page.value = 1;
  await fetchOrders();
};
const handleSizeChange = async () => {
  page.value = 1;
  await fetchOrders();
};
const changePage = async (nextPage: number) => {
  page.value = nextPage;
  await fetchOrders();
};
const handleSelectionChange = (selection: AdminOrder[]) => {
  selectedOrders.value = selection.map(order => order.id);
};

const handleView = async (order: AdminOrder) => {
  try {
    currentOrder.value = await fetchOrderDetail(order.id);
    detailDialogVisible.value = true;
  } catch (error) {
    ElMessage.error(actionError(error, '获取详情失败'));
  }
};

const handleApproveRefund = async (order: AdminOrder) => {
  try {
    await ElMessageBox.confirm(
      `确认审批订单 ${order.orderNo} 的退款申请？`,
      '审批退款',
      { type: 'warning' }
    );
    const response = await api.admin.orders.approveRefund(order.id);
    if (currentOrder.value?.id === order.id)
      currentOrder.value = normalizeAdminOrder(response.data);
    ElMessage.success('退款已审批');
    await refreshData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close')
      ElMessage.error(actionError(error, '退款审批失败'));
  }
};

const handleCancel = async (order: AdminOrder) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入取消原因', '取消订单', {
      inputValidator: (input) => !!input || '原因不能为空',
    });
    const response = await api.admin.orders.cancelOrder(order.id, value);
    if (currentOrder.value?.id === order.id)
      currentOrder.value = normalizeAdminOrder(response.data);
    ElMessage.success('订单已取消');
    await refreshData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close')
      ElMessage.error(actionError(error, '取消失败'));
  }
};

const handleBulkCancel = async () => {
  const cancellableIds = orders.value
    .filter(
      (order) =>
        selectedOrders.value.includes(order.id) &&
        canAdminCancelOrder(order.orderStatus)
    )
    .map((order) => order.id);
  if (!cancellableIds.length) {
    ElMessage.warning('请选择可取消的订单');
    return;
  }
  try {
    const { value } = await ElMessageBox.prompt(
      `将批量取消 ${cancellableIds.length} 个订单，请填写原因`,
      '批量取消订单',
      { inputValidator: (input) => !!input || '原因不能为空' }
    );
    bulkLoading.value = true;
    await api.admin.orders.batchCancel(cancellableIds, value);
    selectedOrders.value = [];
    ElMessage.success(`已批量取消 ${cancellableIds.length} 个订单`);
    await refreshData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close')
      ElMessage.error(actionError(error, '批量取消失败'));
  } finally {
    bulkLoading.value = false;
  }
};

const handleAction = async (actionKey: string, order: AdminOrder) => {
  if (actionKey === 'view') return handleView(order);
  if (actionKey === 'approveRefund') return handleApproveRefund(order);
  if (actionKey === 'cancel') return handleCancel(order);
};

onMounted(async () => {
  await refreshData();
});
</script>

<style src="../styles/admin-filters.css"></style>
<style scoped src="../styles/admin-order-management.css"></style>

<style scoped>
.order-management .order-summary .stat-card { flex-direction: row; font: inherit; }
.order-management .order-summary button { cursor: pointer; }
.order-management .order-summary button[aria-pressed='true'] { border-color: var(--primary-color); background: var(--accent-subtle); }
</style>
