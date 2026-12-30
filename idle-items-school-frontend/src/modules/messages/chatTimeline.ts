import type { ChatMessage } from '@/types/api';

type TimelineEntry =
  | { type: 'separator'; date: string; key: string }
  | { type: 'message'; msg: ChatMessage; key: string };

export const formatTime = (time: string | number | null | undefined) => {
  if (!time) return '';
  const date = new Date(time);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (today.getTime() === msgDay.getTime()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (msgDay.getTime() === yesterday.getTime()) {
    return '昨天 ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) + ' ' +
         date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
};

export const formatMessageTime = (time: string) => {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
};

const getMessageDateKey = (time: string): string => {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export const formatDateSeparator = (time: string): string => {
  const date = new Date(time);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (today.getTime() === msgDay.getTime()) {
    return '今天';
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (msgDay.getTime() === yesterday.getTime()) {
    return '昨天';
  }

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};

export function buildTimeline(messages: readonly ChatMessage[]): TimelineEntry[] {
  const sorted = [...messages].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const entries: TimelineEntry[] = [];
  let lastDateKey = '';
  for (const msg of sorted) {
    const dateKey = getMessageDateKey(msg.createdAt);
    if (dateKey !== lastDateKey) {
      entries.push({ type: 'separator', date: msg.createdAt, key: 'sep-' + dateKey });
      lastDateKey = dateKey;
    }
    entries.push({ type: 'message', msg, key: 'msg-' + msg.id });
  }
  return entries;
}
