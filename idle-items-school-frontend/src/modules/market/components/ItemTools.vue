<template>
  <div class="item-tools">
    <button type="button" class="tool" @click="share">
      <Share2 :size="16" aria-hidden="true" />分享
    </button>
    <button v-if="canReport" type="button" class="tool report" :disabled="submitted" @click="openReport">
      <Flag :size="16" aria-hidden="true" />{{ submitted ? '已举报' : '举报' }}
    </button>

    <dialog ref="reportDialog" aria-labelledby="report-title" @cancel="preventPendingClose">
      <form @submit.prevent="submitReport">
        <h2 id="report-title">举报物品</h2>
        <p class="item-name">{{ item.title }}</p>
        <label for="report-reason">举报原因</label>
        <textarea id="report-reason" v-model="reason" class="form-input" rows="4" maxlength="500"
                  required autofocus :disabled="submitting" placeholder="请描述物品存在的问题，方便管理员核实"></textarea>
        <div class="word-count">{{ reason.length }} / 500</div>
        <p v-if="reportError" role="alert">{{ reportError }}</p>
        <div class="dialog-actions">
          <button type="button" class="btn btn-secondary" :disabled="submitting" @click="reportDialog?.close()">取消</button>
          <button type="submit" class="btn btn-primary" :disabled="submitting || !reason.trim()">
            {{ submitting ? '正在提交…' : '提交举报' }}
          </button>
        </div>
      </form>
    </dialog>

    <dialog ref="shareDialog" aria-labelledby="share-title">
      <h2 id="share-title">分享物品</h2>
      <p class="item-name">请手动复制以下链接</p>
      <input ref="shareInput" :value="shareUrl" class="form-input" readonly aria-label="物品链接"
             @focus="shareInput?.select()" @click="shareInput?.select()" />
      <div class="dialog-actions">
        <button type="button" class="btn btn-primary" @click="shareDialog?.close()">完成</button>
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Flag, Share2 } from 'lucide-vue-next';
import api from '@/api';
import { useUserStore } from '@/store/user';
import type { ItemInfo } from '@/types/api';

const props = defineProps<{ item: ItemInfo }>();
const user = useUserStore();
const route = useRoute();
const router = useRouter();
const shareDialog = ref<HTMLDialogElement>();
const shareInput = ref<HTMLInputElement>();
const shareUrl = ref('');
const reportDialog = ref<HTMLDialogElement>();
const reason = ref('');
const submitting = ref(false);
const submitted = ref(false);
const reportError = ref('');
const accountId = computed(() => user.isLoggedIn ? user.user?.id : undefined);
const canReport = computed(() => props.item.status === 'ON_SALE' && props.item.userId !== accountId.value);

async function share() {
  const { href } = router.resolve({ name: 'ItemDetail', params: { id: props.item.id } });
  shareUrl.value = new URL(href, window.location.origin).href;
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    ElMessage.success('物品链接已复制');
  } catch {
    shareDialog.value?.showModal();
    shareInput.value?.select();
  }
}

watch(accountId, () => {
  reportDialog.value?.close();
  reason.value = '';
  submitted.value = false;
  reportError.value = '';
});

function openReport() {
  if (!accountId.value) {
    localStorage.setItem('redirectPath', route.fullPath);
    void router.push('/login');
    return;
  }
  reportError.value = '';
  reportDialog.value?.showModal();
}

function preventPendingClose(event: Event) {
  if (submitting.value) event.preventDefault();
}

async function submitReport() {
  const reporter = accountId.value;
  const text = reason.value.trim();
  if (!reporter || !canReport.value || submitting.value || submitted.value || !text) return;
  submitting.value = true;
  reportError.value = '';
  try {
    const response = await api.item.reportItem(props.item.id, text);
    if (response.code !== 200) throw response;
    if (reporter !== accountId.value) return;
    submitted.value = true;
    reportDialog.value?.close();
    ElMessage.success('举报已提交，等待管理员审核');
  } catch (error) {
    if (reporter !== accountId.value) return;
    const message = error && typeof error === 'object' && 'message' in error && error.message;
    reportError.value = typeof message === 'string' ? message : '提交失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.item-tools, .tool, .dialog-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tool {
  background: transparent;
  border: 0;
  border-radius: 8px;
  padding: 9px 10px;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 14px;
}

.tool:hover, .tool:focus-visible {
  color: var(--primary-color);
  background: var(--bg-muted);
}

.report:hover, [role="alert"] { color: var(--danger); }
.tool:disabled { opacity: 0.65; cursor: default; }

dialog {
  margin: auto;
  width: min(420px, calc(100vw - 32px));
  max-height: 90dvh;
  padding: 24px;
  background: var(--bg-surface);
  color: var(--text-primary);
  border: 1px solid var(--border-default);
  border-radius: 16px;
  font-size: 14px;
}

dialog::backdrop { background: rgb(15 23 42 / 45%); }
h2 { font-size: 19px; }
.item-name { margin: 8px 0 20px; color: var(--text-secondary); overflow-wrap: anywhere; }
textarea.form-input { height: auto; margin-top: 8px; resize: vertical; line-height: 1.6; }
.word-count { font-size: 12px; text-align: right; color: var(--text-muted); }
.dialog-actions { justify-content: flex-end; margin-top: 20px; gap: 10px; }
</style>
