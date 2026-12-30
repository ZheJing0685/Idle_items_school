<template>
  <div class="chat-page">
    <div class="chat-container" :class="{ 'has-chat': currentChat }">
      <!-- 左侧会话列表 -->
      <div class="chat-sidebar">
        <div class="sidebar-header">
          <h3>消息<router-link to="/user/notifications" aria-label="消息通知"><Bell :size="20" /></router-link></h3>
          <input v-model.trim="search" type="search" placeholder="搜索联系人或商品" aria-label="搜索联系人或商品"/>
          <div class="chat-filters"><button :aria-pressed="!unreadOnly" @click="unreadOnly=false">全部会话</button><button :aria-pressed="unreadOnly" @click="unreadOnly=true">未读 {{unreadTotal}}</button></div>
        </div>
        <div class="chat-list">
          <button
            v-for="chat in filteredChats"
            :key="chat.id"
            type="button"
            class="chat-item"
            :class="{ active: currentChat?.id === chat.id }"
            @click="selectChat(chat)"
          >
            <div class="chat-avatar">
              <img v-if="getOtherUser(chat).avatar" :src="getOtherUser(chat).avatar" alt="" loading="lazy" />
              <el-avatar v-else :size="40">{{ getOtherUser(chat).nickname?.charAt(0) || getOtherUser(chat).username?.charAt(0) || '用' }}</el-avatar>
            </div>
            <span class="unread" v-if="chat.unreadCount">{{chat.unreadCount}}</span>
            <div class="chat-info">
              <div class="chat-name">{{ getOtherUser(chat).nickname || getOtherUser(chat).username }}</div>
              <div v-if="hidePreview" class="chat-last-message">消息内容已隐藏</div>
              <div v-else class="chat-last-message">
                <span v-if="chat.lastMessageSenderId && Number(chat.lastMessageSenderId) !== Number(currentUserId)">{{ getOtherUser(chat).nickname || getOtherUser(chat).username }}：</span>{{ chat.lastMessage || '暂无消息' }}
              </div>
            </div>
            <img v-if="chat.itemImage" class="chat-cover" :src="chat.itemImage" :alt="chat.itemTitle || '商品'"/>
            <div class="chat-time">{{ formatTime(chat.lastMessageTime || chat.updatedAt) }}</div>
          </button>
          <div v-if="!filteredChats.length" class="empty-chat">{{chatList.length ? '没有匹配的会话' : '暂无聊天记录'}}</div>
        </div>
      </div>

      <!-- 右侧聊天窗口 -->
      <div ref="chatPanel" class="chat-main">
        <template v-if="currentChat">
          <div class="chat-header">
            <button type="button" class="chat-back" aria-label="返回会话列表" @click="backToChats">
              <ArrowLeft :size="22" />
            </button>
            <el-avatar :size="36" :src="getOtherUser(currentChat).avatar">{{ getOtherUser(currentChat).nickname?.charAt(0) || '同' }}</el-avatar>
            <div class="header-info">
              <span class="user-name">{{ getOtherUser(currentChat).nickname || getOtherUser(currentChat).username }}</span>
            </div>
          </div>

          <div v-if="currentChat.itemId" class="chat-product">
            <router-link :to="'/item/'+currentChat.itemId" class="chat-product-link">
              <img class="chat-cover" v-if="currentChat.itemImage" :src="currentChat.itemImage" alt=""/>
              <strong>{{currentChat.itemTitle || '关联商品'}}
                <b v-if="currentChat.itemPrice != null">¥{{currentChat.itemPrice.toLocaleString()}}</b>
              </strong>
            </router-link>
            <button v-if="currentChat.buyerId === currentUserId && currentChat.itemStatus === 'ON_SALE'" type="button" :disabled="purchasing" @click="buy(currentChat.itemId)">立即下单</button>
            <router-link v-else :to="'/item/'+currentChat.itemId"><span>查看商品</span></router-link>
          </div>
          <div class="message-list" ref="messageList" @scroll="handleScroll">
            <div v-if="loadingMore" class="loading-more">加载中...</div>
            <template v-for="item in messagesWithSeparators" :key="item.key">
              <div v-if="item.type === 'separator'" class="date-separator">
                <span class="date-separator-text">{{ formatDateSeparator(item.date) }}</span>
              </div>
              <div
                v-else
                class="message-item"
                :class="{ 'is-mine': item.msg.senderId === currentUserId }"
              >
                <div class="message-avatar">
                  <img v-if="getMessageAvatar(item.msg)" :src="getMessageAvatar(item.msg)" alt="" loading="lazy" />
                  <el-avatar v-else :size="40">{{ item.msg.senderId === currentUserId ? (userStore.user?.nickname?.charAt(0) || userStore.user?.username?.charAt(0) || '我') : (getOtherUser(currentChat)?.nickname?.charAt(0) || getOtherUser(currentChat)?.username?.charAt(0) || '对') }}</el-avatar>
                </div>
                <div class="message-content">
                  <div v-if="item.msg.messageType === 'IMAGE'" class="message-image">
                    <img :src="item.msg.content" alt="图片" loading="lazy" @click="previewImage(item.msg.content)" />
                  </div>
                  <div v-else-if="item.msg.messageType === 'VIDEO'" class="message-video">
                    <video :src="item.msg.content" controls preload="metadata"></video>
                  </div>
                  <div v-else class="message-text">{{ item.msg.content }}</div>
                  <div class="message-time">{{ formatMessageTime(item.msg.createdAt) }}</div>
                </div>
              </div>
            </template>
          </div>

          <div class="message-input">
            <div class="input-toolbar">
              <el-upload
                :show-file-list="false"
                :before-upload="handleImageUpload"
                accept="image/jpeg,image/png,image/webp"
              >
                <el-button class="toolbar-btn" title="发送图片">
                  <ImageIcon :size="18" stroke-width="1.5" />
                </el-button>
              </el-upload>
              <el-upload
                :show-file-list="false"
                :before-upload="handleVideoUpload"
                accept="video/mp4,video/quicktime,video/webm"
              >
                <el-button class="toolbar-btn" title="发送视频">
                  <VideoIcon :size="18" stroke-width="1.5" />
                </el-button>
              </el-upload>
            </div>
            <el-input v-model="newMessage" placeholder="输入消息..." @keydown.enter="onMessageEnter">
              <template #append>
                <el-button @click="sendMessage" :disabled="sending || !newMessage.trim()">发送</el-button>
              </template>
            </el-input>
          </div>
        </template>
        <template v-else>
          <div class="no-chat-selected">
            <MessageSquare :size="64" stroke-width="1.5" />
            <p>选择一个会话开始聊天</p>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Bell, ArrowLeft, MessageSquare, Image as ImageIcon, Video as VideoIcon } from 'lucide-vue-next';
import { useUserStore } from '@/store';
import { wsManager } from '@/utils/websocket';
import chatApi from '@/api/services/chat';
import type { ChatInfo, ChatMessage } from '@/types/api';
import { formatDateSeparator, formatMessageTime, formatTime } from '../chatTimeline';
import { readRows, useChatHistory } from '../useChatHistory';
import { logger } from '@/utils/logger';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
import { readPrivacy } from '@/modules/account/privacy';
const hidePreview = readPrivacy(userStore.user?.id);
const currentUserId = ref(userStore.user?.id);

const chatList = ref<ChatInfo[]>([]);
const search = ref('');
const unreadOnly = ref(false);
const unreadTotal = computed(()=>chatList.value.filter(chat=>chat.unreadCount).length);
const filteredChats = computed(()=>chatList.value.filter(chat=>{
  if(unreadOnly.value && !chat.unreadCount) return false;
  const other=getOtherUser(chat);
  return [other.nickname,other.username,chat.itemTitle].join(' ').toLowerCase().includes(search.value.toLowerCase());
}));
const currentChat = ref<ChatInfo | null>(null);
const chatPanel = ref<HTMLDivElement | null>(null);
const newMessage = ref('');
const sending = ref(false);
const purchasing = ref(false);
async function buy(itemId: number) {
  if (purchasing.value) return;
  purchasing.value = true;
  try {
    const { confirmPurchase } = await import('@/modules/market/purchase');
    if (await confirmPurchase(itemId)) {
      ElMessage.success('下单成功');
      await router.push('/user/orders');
    }
  } finally {
    purchasing.value = false;
  }
}
const messageList = ref<HTMLDivElement | null>(null);

const { messagesWithSeparators, loadingMore, handleScroll, openHistory, appendMessage } =
  useChatHistory(currentChat, messageList);

// 部分手机软键盘只会调整可视视口的高度。
watch(currentChat, (chat, _, onCleanup) => {
  const viewport = window.visualViewport;
  if (!chat || !viewport) return;
  const fitViewport = () => {
    const style = chatPanel.value?.style;
    style?.setProperty('--chat-top', viewport.offsetTop + 'px');
    style?.setProperty('--chat-height', viewport.height + 'px');
  };
  fitViewport();
  viewport.addEventListener('resize', fitViewport);
  viewport.addEventListener('scroll', fitViewport);
  onCleanup(() => {
    viewport.removeEventListener('resize', fitViewport);
    viewport.removeEventListener('scroll', fitViewport);
  });
});

function backToChats() {
  currentChat.value = null;
  newMessage.value = '';
  if (route.query.chatId) {
    void router.replace({ query: { ...route.query, chatId: undefined } });
  }
}

let listRequest = 0;
const loadChatList = async (initial = false) => {
  const request = ++listRequest;
  try {
    const res = await chatApi.getChats();

    if (request !== listRequest) return;
    chatList.value = readRows(res?.data);
    if (currentChat.value) {
      const active = chatList.value.find(row => row.id === currentChat.value?.id);
      if (active) currentChat.value = active;
    }
    if (!initial) return;

    // 检查URL参数中是否有chatId，如果有则自动选中
    const targetChatId = route.query.chatId;

    if (targetChatId && chatList.value.length > 0) {
      const targetChat = chatList.value.find(chat => String(chat.id) === String(targetChatId));
      if (targetChat) {
        await selectChat(targetChat);
      }
    }
  } catch (error) {
    logger.error('加载聊天列表失败:', error);
  }
};

const selectChat = async (chat: ChatInfo) => {
  if (currentChat.value && currentChat.value.id === chat.id) {
    return;
  }

  currentChat.value = chat;
  newMessage.value = '';
  if (await openHistory(chat)) await markRead(chat);
};

function onMessageEnter(event: Event | KeyboardEvent) {
  if (!('isComposing' in event && event.isComposing)) void sendMessage();
}

const sendMessage = async () => {
  if (sending.value || !newMessage.value.trim() || !currentChat.value) return;
  sending.value = true;
  const content = newMessage.value.trim();
  const chat = currentChat.value;
  try {
    const response = await chatApi.sendMessage(chat.id, getReceiverId(), content);
    if (response.data) handleNewMessage(response.data);
    if (currentChat.value?.id === chat.id && newMessage.value.trim() === content) newMessage.value = '';
  } catch {
    ElMessage.error('发送消息失败');
  } finally {
    sending.value = false;
  }
};

const getReceiverId = () => {
  if (!currentChat.value) return '';
  const chat = currentChat.value;
  return String(chat.buyerId === currentUserId.value ? chat.sellerId : chat.buyerId);
};

const sendMediaMessage = async (file: File, messageType: string) => {
  if (!currentChat.value) return;
  const chatId = currentChat.value.id;
  const receiverId = getReceiverId();
  try {
    const res = await chatApi.uploadChatMedia(file);
    const url = res.data?.url;
    if (!url) {
      ElMessage.error('文件上传失败');
      return;
    }
    const response = await chatApi.sendMessage(chatId, receiverId, url, messageType);
    if (response.data) handleNewMessage(response.data);
  } catch {
    ElMessage.error('文件发送失败');
  }
};

const handleImageUpload = (file: File) => {
  if (file.size > 10 * 1024 * 1024) {
    ElMessage.error('图片大小不能超过 10MB');
    return false;
  }
  sendMediaMessage(file, 'IMAGE');
  return false;
};

const handleVideoUpload = (file: File) => {
  if (file.size > 100 * 1024 * 1024) {
    ElMessage.error('视频大小不能超过 100MB');
    return false;
  }
  sendMediaMessage(file, 'VIDEO');
  return false;
};

const previewImage = (url: string) => {
  window.open(url, '_blank');
};

const getOtherUser = (chat: ChatInfo | null) => {
  if (!chat) return {};
  return chat.buyerId === currentUserId.value
    ? { id: chat.sellerId, nickname: chat.sellerNickname, username: chat.sellerUsername, avatar: chat.sellerAvatar }
    : { id: chat.buyerId, nickname: chat.buyerNickname, username: chat.buyerUsername, avatar: chat.buyerAvatar };
};

const getMessageAvatar = (msg: ChatMessage) => {
  if (msg.senderId === currentUserId.value) {
    return userStore.user?.avatar;
  }
  return getOtherUser(currentChat.value).avatar;
};

async function markRead(chat: ChatInfo) {
  if (document.hidden || chat.id !== currentChat.value?.id) return;
  try {
    await chatApi.markAsRead(chat.id);
    chat.unreadCount = 0;
  } catch (error) {
    logger.error('更新已读状态失败', error);
  }
}

const handleNewMessage = (payload: unknown) => {
  const msg = payload as ChatMessage;
  if (msg?.id == null || msg.chatId == null) return;
  if (!appendMessage(msg)) return;
  const chatInList = chatList.value.find(c => c.id === msg.chatId);
  if (!chatInList) {
    void loadChatList();
    return;
  }
  if (msg.senderId !== currentUserId.value) {
    chatInList.unreadCount = (chatInList.unreadCount ?? 0) + 1;
    if (chatInList.id === currentChat.value?.id) void markRead(chatInList);
  }
  chatInList.lastMessage = msg.messageType === 'IMAGE' ? '[图片]' : msg.messageType === 'VIDEO' ? '[视频]' : msg.content;
  chatInList.lastMessageTime = msg.createdAt;
  chatInList.lastMessageSenderId = msg.senderId;
  const idx = chatList.value.indexOf(chatInList);
  if (idx > 0) {
    chatList.value.splice(idx, 1);
    chatList.value.unshift(chatInList);
  }
};

let pollingTimer: ReturnType<typeof setInterval> | null = null;

async function catchUp() {
  if (document.hidden) return;
  await loadChatList();
  const chat = currentChat.value;
  if (chat && await openHistory(chat, true)) await markRead(chat);
}

const startPolling = () => {
  stopPolling();
  pollingTimer = setInterval(() => {
    if (!wsManager.isConnected()) void catchUp();
  }, 5000);
};

const stopPolling = () => {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
};

onMounted(() => {
  // 订阅聊天消息
  wsManager.subscribe('chat', handleNewMessage);

  wsManager.subscribe('reconnected', catchUp);
  document.addEventListener('visibilitychange', catchUp);
  void loadChatList(true);
  if (currentUserId.value) {
    wsManager.connect(String(currentUserId.value)).catch((err) => {
      logger.error('WebSocket连接失败:', err);
    });
  }

  // 启动轮询 fallback
  startPolling();
});

onUnmounted(() => {
  wsManager.unsubscribe('chat', handleNewMessage);
  wsManager.unsubscribe('reconnected', catchUp);
  document.removeEventListener('visibilitychange', catchUp);
  wsManager.disconnect();
  stopPolling();
});
</script>

<style scoped src="../styles/chat.css"></style>
