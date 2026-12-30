import type { FeedbackType } from '@/types/api';

export const feedbackTopics = [
  { value: 'BUG', label: '功能异常' },
  { value: 'SUGGESTION', label: '功能建议' },
  { value: 'TRADE', label: '交易问题' },
  { value: 'ACCOUNT', label: '账号问题' },
  { value: 'CATEGORY', label: '分类反馈' },
  { value: 'OTHER', label: '其他反馈' },
] as const satisfies ReadonlyArray<{ value: FeedbackType; label: string }>;

export const categoryIssues = [
  { value: 'MISSING', label: '缺少分类' },
  { value: 'INVALID', label: '分类无效' },
  { value: 'CATEGORY', label: '调整分类' },
] as const satisfies ReadonlyArray<{ value: FeedbackType; label: string }>;

export type FeedbackTopic = (typeof feedbackTopics)[number]['value'];
export type CategoryIssue = (typeof categoryIssues)[number]['value'];

export function normalizeFeedbackType(type: string) {
  if (type === 'INVALID_CATEGORY') return 'INVALID';
  if (type === 'MISSING_CATEGORY') return 'MISSING';
  return type;
}

export function feedbackTypeText(type: string) {
  const value = normalizeFeedbackType(type);
  return (
    categoryIssues.find((issue) => issue.value === value)?.label ??
    feedbackTopics.find((topic) => topic.value === value)?.label ??
    type
  );
}

export const feedbackStatuses = [
  { value: 'PENDING', label: '待处理', tag: 'warning' },
  { value: 'ACCEPTED', label: '已采纳', tag: 'success' },
  { value: 'REJECTED', label: '已拒绝', tag: 'danger' },
] as const;

export function statusText(status: string) {
  return (
    feedbackStatuses.find((option) => option.value === status)?.label ?? status
  );
}
