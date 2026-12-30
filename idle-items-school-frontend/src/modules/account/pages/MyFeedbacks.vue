<template>
  <div class="my-feedbacks" :aria-busy="loading">
    <div class="page-header">
      <h2>我的反馈</h2>
      <el-button type="primary" @click="router.push('/feedback')"
        >提交新反馈</el-button
      >
    </div>

    <div v-if="failed" class="feedback-state" role="alert">
      <p>反馈记录加载失败</p>
      <button type="button" @click="loadFeedbacks">重新加载</button>
    </div>
    <div v-else-if="!feedbacks.length" class="feedback-state" role="status">
      <MessageSquareText :size="36" aria-hidden="true" />
      <p>{{ loading ? '正在加载反馈记录…' : '暂无反馈记录' }}</p>
    </div>
    <article
      v-for="feedback in feedbacks"
      :key="feedback.id"
      class="feedback-record"
    >
      <header>
        <h3>
          {{ feedbackTypeText(feedback.feedbackType) }}
          <template v-if="feedback.categoryName">
            · {{ feedback.categoryName }}</template
          >
        </h3>
        <el-tag :type="statusTag(feedback.status)" round effect="light">
          {{ statusText(feedback.status) }}
        </el-tag>
      </header>
      <time :datetime="feedback.createdAt">{{
        formatTime(feedback.createdAt)
      }}</time>
      <p>{{ feedback.description }}</p>
      <FeedbackImages
        v-if="feedback.imageCount"
        :feedback-id="feedback.id"
        :count="feedback.imageCount"
      />
      <div v-if="feedback.adminReply" class="feedback-reply">
        <strong>管理员回复</strong>
        <p>{{ feedback.adminReply }}</p>
      </div>
    </article>

    <el-pagination
      v-if="total > pageSize"
      v-model:current-page="currentPage"
      :page-size="pageSize"
      :total="total"
      :pager-count="5"
      :disabled="loading"
      layout="prev, pager, next"
      @current-change="loadFeedbacks"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { MessageSquareText } from 'lucide-vue-next';
import api from '@/api';
import type { CategoryFeedback } from '@/types/api';
import FeedbackImages from '@/modules/feedback/FeedbackImages.vue';
import {
  feedbackStatuses,
  feedbackTypeText,
  statusText,
} from '@/modules/feedback/feedbackTypes';

const router = useRouter();
const loading = ref(true);
const failed = ref(false);
const feedbacks = ref<CategoryFeedback[]>([]);
const currentPage = ref(1);
const pageSize = 10;
const total = ref(0);

function statusTag(status: string) {
  return (
    feedbackStatuses.find((option) => option.value === status)?.tag ?? 'info'
  );
}

function formatTime(time: string) {
  if (!time) return '-';
  return new Date(time).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function loadFeedbacks() {
  loading.value = true;
  failed.value = false;
  try {
    const { code, data } = await api.category.getMyFeedbacks({
      page: currentPage.value,
      size: pageSize,
    });
    if (code !== 200 || !data) throw new Error('反馈记录加载失败');
    feedbacks.value = Array.isArray(data) ? data : data.content;
    total.value = Array.isArray(data) ? data.length : data.totalElements;
  } catch {
    feedbacks.value = [];
    total.value = 0;
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(loadFeedbacks);
</script>

<style scoped>
.my-feedbacks {
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr);
}

.page-header,
.feedback-record header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.page-header h2 {
  font-size: 24px;
  margin: 0;
}

.feedback-record,
.feedback-state {
  border: 1px solid var(--border-subtle);
  border-radius: 18px;
  padding: 18px 28px 22px;
  background: var(--bg-surface);
  color: var(--text-secondary);
}

.feedback-record h3 {
  color: var(--text-primary);
  font-size: 16px;
  line-height: 30px;
  margin: 0;
  overflow-wrap: anywhere;
}

.feedback-record time {
  display: block;
  font-size: 13px;
  line-height: 22px;
  margin: 4px 0 6px;
  color: var(--text-muted);
}

.feedback-record p {
  max-width: none;
  font-size: 14px;
  line-height: 24px;
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.feedback-reply {
  margin-top: 14px;
  border-radius: 10px;
  background: var(--bg-muted);
  padding: 10px 14px;
}

.feedback-reply strong {
  display: block;
  font-size: 13px;
  line-height: 22px;
  color: var(--primary-dark);
}

.feedback-state {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 10px;
  min-height: 240px;
  color: var(--text-muted);
  font-size: 15px;
}

.feedback-state button {
  background: transparent;
  color: var(--primary-color);
}

.el-pagination {
  justify-self: center;
}

@media (max-width: 767px) {
  .my-feedbacks {
    gap: 12px;
  }
  .feedback-record,
  .feedback-state {
    border-radius: 15px;
    padding: 14px 16px 16px;
  }
}
</style>
