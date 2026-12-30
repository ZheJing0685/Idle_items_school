<template>
  <button
    type="button"
    class="view-screenshots"
    :disabled="loading"
    @click="open"
  >
    <Images :size="16" aria-hidden="true" />
    {{ loading ? '正在加载截图…' : '查看截图（' + count + '）' }}
  </button>
  <el-image-viewer
    v-if="urls.length"
    :url-list="urls"
    teleported
    hide-on-click-modal
    @close="close"
  />
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { Images } from 'lucide-vue-next';
import api from '@/api';

const props = defineProps<{ feedbackId: number; count: number }>();
const loading = ref(false);
const urls = ref<string[]>([]);
let disposed = false;

async function open() {
  if (loading.value) return;
  loading.value = true;
  try {
    const images = await Promise.all(
      Array.from({ length: props.count }, (_, index) =>
        api.category.getFeedbackImage(props.feedbackId, index)
      )
    );
    if (!disposed)
      urls.value = images.map((image) => URL.createObjectURL(image));
  } catch {
    // 接口错误由统一请求拦截器提示，保留按钮以便重试。
  } finally {
    loading.value = false;
  }
}

function close() {
  urls.value.forEach((url) => URL.revokeObjectURL(url));
  urls.value = [];
}

onBeforeUnmount(() => {
  disposed = true;
  close();
});
</script>

<style scoped>
.view-screenshots {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--primary-color);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
.view-screenshots:hover {
  text-decoration: underline;
}
</style>
