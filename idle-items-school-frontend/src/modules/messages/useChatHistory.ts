import { computed, nextTick, reactive, type Ref } from 'vue';
import chatApi from '@/api/services/chat';
import type { ChatInfo, ChatMessage } from '@/types/api';
import { logger } from '@/utils/logger';
import { buildTimeline } from './chatTimeline';

const PAGE_SIZE = 50;

interface ChatHistory {
  messages: Map<number, ChatMessage>;
  nextPage: number;
  hasMore: boolean;
  loading: boolean;
}

// 聊天列表和消息历史都兼容数组和分页响应。
export function readRows<T>(data: T[] | { content: T[] } | undefined): T[] {
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.content) ? data.content : [];
}

export function useChatHistory(
  currentChat: Ref<ChatInfo | null>,
  messageList: Ref<HTMLDivElement | null>
) {
  const histories = reactive(new Map<string, ChatHistory>());
  const active = computed(() =>
    currentChat.value ? histories.get(String(currentChat.value.id)) : undefined
  );
  const loadingMore = computed(
    () => active.value?.loading && active.value.nextPage > 0
  );
  const messagesWithSeparators = computed(() =>
    buildTimeline(Array.from(active.value?.messages.values() ?? []))
  );

  async function scrollToBottom() {
    await nextTick();
    const el = messageList.value;
    if (el) el.scrollTop = el.scrollHeight;
  }

  async function loadPage(chatId: string, history: ChatHistory) {
    if (history.loading || !history.hasMore) return;
    history.loading = true;
    const page = history.nextPage;
    try {
      const res = await chatApi.getMessages(chatId, { page, size: PAGE_SIZE });
      const rows = readRows<ChatMessage>(Array.isArray(res) ? res : res.data);
      const el = messageList.value;
      const previousHeight = el?.scrollHeight ?? 0;
      // 历史请求可能与新消息同时到达。按 ID 合并，保留已收到的推送。
      for (const msg of [...rows].reverse()) {
        if (!history.messages.has(msg.id)) history.messages.set(msg.id, msg);
      }
      history.nextPage++;
      history.hasMore = rows.length === PAGE_SIZE;
      await nextTick();
      if (active.value !== history || !el || el !== messageList.value) return;
      if (page === 0) el.scrollTop = el.scrollHeight;
      else el.scrollTop += el.scrollHeight - previousHeight;
    } catch (error) {
      logger.error('加载聊天消息失败:', error);
    } finally {
      history.loading = false;
    }
  }

  function historyFor(id: string) {
    let history = histories.get(id);
    if (!history) {
      history = reactive({
        messages: new Map<number, ChatMessage>(),
        nextPage: 0,
        hasMore: true,
        loading: false,
      });
      histories.set(id, history);
    }
    return history;
  }

  async function openHistory(chat: ChatInfo, refresh = false) {
    const id = String(chat.id);
    const history = historyFor(id);
    if ((refresh || chat.unreadCount) && !history.loading) {
      history.nextPage = 0;
      history.hasMore = true;
    }
    if (history.nextPage === 0) {
      await loadPage(id, history);
    } else await scrollToBottom();
    return history.nextPage > 0;
  }

  function handleScroll() {
    const history = active.value;
    const el = messageList.value;
    if (history && el && el.scrollTop < 100 && currentChat.value) {
      void loadPage(String(currentChat.value.id), history);
    }
  }

  function appendMessage(msg: ChatMessage) {
    const history = historyFor(String(msg.chatId));
    if (history.messages.has(msg.id)) return false;
    history.messages.set(msg.id, msg);
    if (history === active.value) void scrollToBottom();
    return true;
  }

  return {
    messagesWithSeparators,
    loadingMore,
    handleScroll,
    openHistory,
    appendMessage,
  };
}
