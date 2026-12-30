<template>
  <div class="verification-status" :class="statusClass">
    <div class="status-icon">
      <ShieldCheck v-if="status === 'approved'" :size="24" />
      <Info v-else-if="status === 'pending'" :size="24" />
      <CircleX v-else :size="24" />
    </div>
    <div class="status-content">
      <h3 class="status-title">{{ title }}</h3>
      <p class="status-desc">{{ description }}</p>
      <p class="status-reason" v-if="reason">驳回原因：{{ reason }}</p>
    </div>
    <div class="status-action" v-if="$slots.action">
      <slot name="action"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ShieldCheck, Info, CircleX } from 'lucide-vue-next';

const props = defineProps({
  status: {
    type: String,
    required: true,
    validator: (v: string) => ['approved', 'pending', 'rejected'].includes(v),
  },
  title: String,
  description: String,
  reason: String,
});

defineEmits(['retry']);

const statusClass = computed(() => `status-${props.status}`);
</script>

<style scoped>
.verification-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 34px 32px 40px;
  min-height: 420px;
  border: 1px solid var(--border-subtle);
  border-radius: 18px;
  background: var(--bg-surface);
  text-align: center;
}
.status-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin-bottom: 22px;
  border-radius: 50%;
  color: var(--primary-color);
  background: var(--accent-subtle);
}
.status-pending .status-icon {
  color: #31699b;
  background: #edf4fc;
}
.status-rejected .status-icon {
  color: var(--error-color);
  background: #fff0f1;
}
.status-content {
  width: min(100%, 580px);
}
.status-title {
  margin: 0 0 12px;
  font-size: 26px;
  line-height: 38px;
  font-weight: 700;
  letter-spacing: 0;
}
.status-desc {
  margin: 0;
  color: var(--text-muted);
  font-size: 14px;
  line-height: 24px;
}
.status-reason {
  margin-top: 28px;
  padding: 18px;
  border-radius: 12px;
  background: var(--bg-muted);
  color: var(--error-color);
  font-size: 14px;
  line-height: 24px;
  text-align: left;
  overflow-wrap: anywhere;
}
.status-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: min(100%, 324px);
  margin-top: auto;
  padding-top: 32px;
}
.status-action :deep(.el-button) {
  min-height: 44px;
  min-width: 270px;
  border-radius: 99px;
}
@media (max-width: 767px) {
  .verification-status {
    padding: 32px 17px 24px;
    min-height: 420px;
    border-radius: 16px;
  }
  .status-title {
    font-size: 22px;
    line-height: 32px;
  }
  .status-action {
    width: 100%;
  }
  .status-action :deep(.el-button) {
    min-width: 0;
    width: 100%;
  }
}
</style>
