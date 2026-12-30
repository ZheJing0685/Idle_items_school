<template>
  <div class="category-feedback-management" :aria-busy="loading">
    <div class="page-intro">
      <h2 class="section-title">意见反馈管理</h2>
    </div>

    <section class="content-card" aria-label="反馈列表">
      <div class="filters-bar">
        <div class="status-tabs">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            class="status-tab"
            :class="{ active: currentStatus === tab.value }"
            :aria-pressed="currentStatus === tab.value"
            @click="handleStatusChange(tab.value)"
          >
            {{ tab.label }}
          </button>
          <NavigationIndicator
            selector=".status-tab.active"
            variant="background"
          />
        </div>
        <el-select
          v-model="currentType"
          aria-label="反馈类型"
          class="type-filter"
          placeholder="全部反馈类型"
          clearable
          @change="resetPage"
        >
          <el-option label="全部反馈类型" value="" />
          <el-option
            v-for="topic in feedbackTopics"
            :key="topic.value"
            :value="topic.value"
            :label="topic.label"
          />
        </el-select>
        <span v-if="!failed" class="data-range" aria-live="polite"
          >共 {{ total }} 条记录</span
        >
      </div>

      <div v-if="failed" class="empty-state" role="alert">
        <span>反馈列表加载失败</span>
        <el-button @click="fetchFeedbacks">重新加载</el-button>
      </div>
      <div v-else class="table-wrapper">
        <el-table
          class="record-table"
          :data="feedbacks"
          style="width: 100%"
          row-key="id"
        >
          <el-table-column
            label="用户"
            class-name="feedback-author"
            width="104"
          >
            <template #default="{ row }">
              <span class="user-name">{{
                row.username || '用户 #' + row.userId
              }}</span>
            </template>
          </el-table-column>
          <el-table-column
            label="反馈类型"
            class-name="feedback-type"
            width="104"
          >
            <template #default="{ row }">
              <span class="type-tag" :class="getTypeClass(row.type)">
                {{ getTypeLabel(row.type) }}
              </span>
              <span v-if="row.categoryName" class="category-name">{{
                row.categoryName
              }}</span>
            </template>
          </el-table-column>
          <el-table-column
            label="反馈内容"
            class-name="feedback-description"
            min-width="156"
          >
            <template #default="{ row }">
              <span class="desc-text" :title="row.description">
                {{ truncateText(row.description, 40) }}
              </span>
              <FeedbackImages
                v-if="row.imageCount"
                :feedback-id="row.id"
                :count="row.imageCount"
              />
              <div
                v-if="row.adminReply"
                class="reply-text"
                :title="row.adminReply"
              >
                <strong>管理员回复</strong>
                {{ truncateText(row.adminReply, 36) }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" class-name="feedback-status" width="88">
            <template #default="{ row }">
              <span class="status-badge" :class="getStatusClass(row.status)">
                {{ getStatusLabel(row.status) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column
            label="提交时间"
            class-name="feedback-time"
            width="146"
          >
            <template #default="{ row }">
              <span class="create-time">{{ formatDate(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <!-- @vue-generic {AdminCategoryFeedback} -->
          <el-table-column label="操作" class-name="feedback-action" width="66">
            <template #default="{ row }">
              <button
                type="button"
                class="review-button"
                :disabled="loading || submitting"
                @click="handleReview(row)"
              >
                {{ row.status === 'PENDING' ? '审核' : '查看' }}
              </button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <ClipboardCheck :size="48" />
              <span>{{ loading ? '正在加载反馈…' : '暂无反馈数据' }}</span>
            </div>
          </template>
        </el-table>
      </div>

      <div
        v-if="total > (mobileView ? pageSize : 10) && !failed"
        class="pagination-wrapper"
      >
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          :disabled="loading"
          :pager-count="5"
          :layout="
            mobileView
              ? 'prev, pager, next'
              : 'sizes, prev, pager, next, jumper'
          "
          @size-change="resetPage"
          @current-change="fetchFeedbacks"
        />
      </div>
    </section>

    <el-dialog
      v-model="reviewDialogVisible"
      :title="pendingReview ? '审核反馈' : '反馈详情'"
      width="560px"
      class="review-dialog"
    >
      <div class="review-detail" v-if="currentFeedback">
        <div class="detail-section">
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">反馈类型</span>
              <span class="info-value">
                <span
                  class="type-tag"
                  :class="getTypeClass(currentFeedback.type)"
                >
                  {{ getTypeLabel(currentFeedback.type) }}
                </span>
              </span>
            </div>
            <div v-if="currentFeedback.categoryName" class="info-item">
              <span class="info-label">关联分类</span>
              <span class="info-value">{{ currentFeedback.categoryName }}</span>
            </div>
            <div class="info-item info-item-full">
              <span class="info-label">描述内容</span>
              <span class="info-value">{{
                currentFeedback.description || '无'
              }}</span>
              <FeedbackImages
                v-if="currentFeedback.imageCount"
                :key="currentFeedback.id"
                :feedback-id="currentFeedback.id"
                :count="currentFeedback.imageCount"
              />
            </div>
            <div v-if="!pendingReview" class="info-item info-item-full">
              <span class="info-label">{{
                getStatusLabel(currentFeedback.status)
              }}</span>
              <span v-if="currentFeedback.adminReply" class="info-value">{{
                currentFeedback.adminReply
              }}</span>
            </div>
          </div>
        </div>

        <div v-if="pendingReview" class="detail-section">
          <div class="review-form">
            <div class="form-item">
              <label class="form-label">审核结果</label>
              <el-radio-group v-model="reviewForm.status" aria-label="审核结果">
                <el-radio value="ACCEPTED">采纳</el-radio>
                <el-radio value="REJECTED">拒绝</el-radio>
              </el-radio-group>
            </div>
            <div class="form-item">
              <label class="form-label" for="feedback-reply">回复内容</label>
              <el-input
                id="feedback-reply"
                v-model="reviewForm.adminReply"
                type="textarea"
                :rows="4"
                maxlength="500"
                show-word-limit
                placeholder="请输入回复内容（可选）"
              />
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="reviewDialogVisible = false">{{
            pendingReview ? '取消' : '关闭'
          }}</el-button>
          <el-button
            v-if="pendingReview"
            type="primary"
            @click="handleSubmitReview"
            :loading="submitting"
          >
            确认
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import api from '@/api';
import type { AdminCategoryFeedback } from '@/types/admin';
import { formatDateTime as formatDate } from '../dateFormat';
import { useDictStore } from '@/store/dict';
import { useMobileViewport } from '@/composables/useMobileViewport';
import FeedbackImages from '@/modules/feedback/FeedbackImages.vue';
import {
  feedbackStatuses,
  feedbackTopics,
  feedbackTypeText,
  normalizeFeedbackType,
  statusText as getStatusLabel,
} from '@/modules/feedback/feedbackTypes';
import { ClipboardCheck } from 'lucide-vue-next';

const dictStore = useDictStore();
const mobileView = useMobileViewport();
const currentType = ref('');
const currentStatus = ref('');
const loading = ref(true);
const failed = ref(false);
let lastRequest = 0;
const feedbacks = ref<AdminCategoryFeedback[]>([]);
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const reviewDialogVisible = ref(false);
const currentFeedback = ref<AdminCategoryFeedback | null>(null);
const pendingReview = computed(
  () => currentFeedback.value?.status === 'PENDING'
);
const submitting = ref(false);

const reviewForm = ref({
  status: 'ACCEPTED',
  adminReply: '',
});

const statusTabs = [{ label: '全部', value: '' }, ...feedbackStatuses];
const typeClasses: Record<string, string> = {
  INVALID: 'type-warning',
  MISSING: 'type-info',
  CATEGORY: 'type-info',
  BUG: 'type-warning',
  SUGGESTION: 'type-info',
};

function getTypeLabel(type = '') {
  const value = normalizeFeedbackType(type);
  const label = dictStore.getDictLabel('CATEGORY_FEEDBACK_TYPE', value);
  return label && label !== value ? label : feedbackTypeText(value);
}

function getTypeClass(type = '') {
  return typeClasses[normalizeFeedbackType(type)] ?? 'type-default';
}

function getStatusClass(status: string) {
  return feedbackStatuses.some((option) => option.value === status)
    ? 'status-' + status.toLowerCase()
    : '';
}

const truncateText = (text: string, length: number) => {
  if (!text) return '';
  return text.length > length ? text.slice(0, length) + '...' : text;
};

const fetchFeedbacks = async () => {
  const request = ++lastRequest;
  loading.value = true;
  failed.value = false;
  try {
    const params: Record<string, unknown> = {
      page: page.value,
      size: pageSize.value,
    };
    if (currentStatus.value) params.status = currentStatus.value;
    if (currentType.value) params.feedbackType = currentType.value;

    const res = await api.admin.categories.getFeedbacks(params);
    if (request !== lastRequest) return;
    if (res.code !== 200 || !res.data) {
      failed.value = true;
      return;
    }
    feedbacks.value = (res.data.content || []).map((feedback) => ({
      ...feedback,
      type: feedback.type || feedback.feedbackType,
    }));
    total.value = res.data.totalElements || 0;
    const lastPage = Math.max(1, Math.ceil(total.value / pageSize.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      await fetchFeedbacks();
    }
  } catch {
    if (request === lastRequest) {
      failed.value = true;
      ElMessage.error('网络错误');
    }
  } finally {
    if (request === lastRequest) loading.value = false;
  }
};

const handleStatusChange = (status: string) => {
  currentStatus.value = status;
  resetPage();
};

const resetPage = () => {
  page.value = 1;
  fetchFeedbacks();
};

const handleReview = (feedback: AdminCategoryFeedback) => {
  currentFeedback.value = { ...feedback };
  reviewForm.value = {
    status: 'ACCEPTED',
    adminReply: '',
  };
  reviewDialogVisible.value = true;
};

const handleSubmitReview = async () => {
  if (!currentFeedback.value || !pendingReview.value || submitting.value)
    return;
  submitting.value = true;
  try {
    const res = await api.admin.categories.reviewFeedback(
      currentFeedback.value.id,
      {
        status: reviewForm.value.status,
        reply: reviewForm.value.adminReply,
      }
    );
    if (res.code === 200) {
      ElMessage.success('审核完成');
      reviewDialogVisible.value = false;
      fetchFeedbacks();
    } else {
      ElMessage.error(res.message || '操作失败');
    }
  } catch {
    ElMessage.error('网络错误');
  } finally {
    submitting.value = false;
  }
};

onMounted(() => {
  void dictStore
    .fetchDictByType('CATEGORY_FEEDBACK_TYPE')
    .catch(() => undefined);
  void fetchFeedbacks();
});
</script>

<style scoped src="../styles/admin-feedback-management.css"></style>
