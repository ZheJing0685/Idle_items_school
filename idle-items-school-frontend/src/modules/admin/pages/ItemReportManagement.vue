<template>
  <section class="content-card" aria-label="物品举报" :aria-busy="loading">
    <div class="filters-bar">
      <div class="status-tabs">
        <button v-for="tab in tabs" :key="tab.value" type="button" class="status-tab"
                :class="{ active: status === tab.value }" :aria-pressed="status === tab.value"
                :disabled="reviewing" @click="selectStatus(tab.value)">
          {{ tab.label }}
        </button>
        <NavigationIndicator selector=".status-tab.active" variant="background" />
      </div>
      <span class="data-range" aria-live="polite">共 {{ total }} 条记录</span>
    </div>
    <div v-if="failed" class="empty" role="alert">
      加载举报记录失败
      <button type="button" class="btn btn-secondary btn-sm" @click="loadReports">重新加载</button>
    </div>
    <p v-else-if="initialLoading" class="empty" role="status">正在加载举报记录…</p>
    <p v-else-if="!reports.length" class="empty" role="status">暂无举报记录</p>
    <article v-for="report in reports" :key="report.id" class="report-row">
      <div class="report-info">
        <router-link class="item-link" :to="{ name: 'ItemDetail', params: { id: report.itemId } }"
                     target="_blank" rel="noopener">
          {{ report.itemTitle }} <ExternalLink :size="14" aria-hidden="true" />
        </router-link>
        <p class="reason">{{ report.reason }}</p>
        <div class="report-meta">
          <span>物品 #{{ report.itemId }}</span>
          <span>举报人 #{{ report.reporterId }}</span>
          <time :datetime="report.createdAt">{{ formatDateTime(report.createdAt) }}</time>
        </div>
      </div>
      <button class="btn btn-ghost" @click="current=report">查看详情</button>
      <div v-if="report.status === 'PENDING'" class="actions">
        <button type="button" class="btn btn-secondary btn-sm" :disabled="reviewing || loading" @click="review(report, 'DISMISS')">驳回举报</button>
        <button type="button" class="btn btn-danger btn-sm" :disabled="reviewing || loading" @click="review(report, 'TAKE_DOWN')">下架物品</button>
      </div>
      <div v-else class="report-meta">
        <span>处理人 #{{ report.reviewerId }}</span>
        <time :datetime="report.reviewedAt">{{ formatDateTime(report.reviewedAt) }}</time>
      </div>
    </article>
    <el-dialog :model-value="!!current" title="举报详情" width="480px" @close="current=null">
      <div v-if="current" class="complaint-info">
        <strong>{{current.itemTitle}} · #{{current.itemId}}</strong>
        <p>举报人 #{{current.reporterId}} · {{formatDateTime(current.createdAt)}}</p>
        <p>{{current.reason}}</p><el-tag>{{tabs.find(tab=>tab.value===current?.status)?.label}}</el-tag>
      </div>
      <template #footer><el-button @click="current=null">关闭</el-button>
      <template v-if="current?.status==='PENDING'"><el-button :disabled="reviewing" @click="processCurrent('DISMISS')">驳回举报</el-button><el-button type="danger" :disabled="reviewing" @click="processCurrent('TAKE_DOWN')">下架商品</el-button></template></template>
    </el-dialog>
    <div v-if="total > pageSize" class="pagination-wrapper">
      <el-pagination layout="prev, pager, next" :pager-count="5" :disabled="loading || reviewing"
                     :page-size="pageSize" :total="total" :current-page="page" @current-change="changePage" />
    </div>
  </section>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import { onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ExternalLink } from 'lucide-vue-next';
import api from '@/api';
import type { AdminItemReport, ItemReportAction, ItemReportStatus } from '@/types/admin';
import { formatDateTime } from '../dateFormat';

const current=ref<AdminItemReport|null>(null);
async function processCurrent(action:ItemReportAction){
  if(!current.value)return;
  const report=current.value;
  await review(report,action);
  if(!reports.value.some(row=>row.id===report.id))current.value=null;
}
const tabs = [
  { value: 'PENDING', label: '待处理' },
  { value: 'TAKEN_DOWN', label: '已下架' },
  { value: 'DISMISSED', label: '已驳回' },
] as const;
const pageSize = 10;
const status = ref<ItemReportStatus>('PENDING');
const page = ref(1);
const total = ref(0);
const reports = ref<AdminItemReport[]>([]);
const loading = ref(true);
const initialLoading = ref(true);
const reviewing = ref(false);
const failed = ref(false);
let lastRequest = 0;

async function loadReports() {
  const requestId = ++lastRequest;
  loading.value = true;
  failed.value = false;
  try {
    const { code, data } = await api.admin.itemReports.list(status.value, page.value, pageSize);
    if (requestId !== lastRequest) return;
    if (code !== 200 || !data) {
      failed.value = true;
      return;
    }
    total.value = data.totalElements;
    const lastPage = Math.max(1, Math.ceil(total.value / pageSize));
    if (page.value > lastPage) {
      changePage(lastPage);
      return;
    }
    reports.value = data.content;
  } catch {
    if (requestId === lastRequest) failed.value = true;
  } finally {
    if (requestId === lastRequest) {
      loading.value = false;
      initialLoading.value = false;
    }
  }
}

function changePage(next: number) {
  page.value = next;
  void loadReports();
}

function selectStatus(next: ItemReportStatus) {
  if (status.value === next) return;
  status.value = next;
  changePage(1);
}

async function review(report: AdminItemReport, action: ItemReportAction) {
  if (reviewing.value) return;
  reviewing.value = true;
  const takeDown = action === 'TAKE_DOWN';
  const message = takeDown ? '确认下架《' + report.itemTitle + '》？' : '确认驳回对《' + report.itemTitle + '》的举报？';
  try {
    await ElMessageBox.confirm(message, '处理物品举报', {
      type: 'warning', cancelButtonText: '取消', confirmButtonText: takeDown ? '确认下架' : '确认驳回',
    });
  } catch {
    reviewing.value = false;
    return;
  }
  try {
    const result = await api.admin.itemReports.review(report.id, action);
    if (result.code === 200) ElMessage.success(takeDown ? '物品已下架' : '举报已驳回');
    else ElMessage.error(result.message || '操作失败');
  } catch {
    // 请求层已提示错误，重新拉取记录以同步其他管理员的处理结果。
  } finally {
    reviewing.value = false;
    await loadReports();
  }
}

onMounted(loadReports);
</script>

<style scoped src="../styles/admin-feedback-management.css"></style>
<style scoped>
.complaint-info{display:grid;gap:16px;overflow-wrap:anywhere}.complaint-info .el-tag{justify-self:start}
.report-row, .report-meta, .actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.report-row {
  justify-content: space-between;
  padding: var(--space-5);
  border-bottom: 1px solid var(--border-subtle);
}

.report-info { flex: 1 1 340px; min-width: 0; overflow-wrap: anywhere; }
.item-link { color: var(--color-primary); font-weight: 600; }
.item-link:hover { text-decoration: underline; }
.reason { white-space: pre-wrap; margin: 8px 0; line-height: 1.6; }
.report-meta, .empty { color: var(--content-secondary); font-size: 13px; }
.empty { padding: 48px 16px; text-align: center; }
.status-tabs { flex-wrap: wrap; }
</style>
