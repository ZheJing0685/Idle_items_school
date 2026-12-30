<template>
  <div class="filter-tabs" :class="{ 'filter-tabs--underline': variant === 'underline' }">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      class="filter-tab"
      :class="{ active: modelValue === tab.value }"
      @click="$emit('update:modelValue', tab.value)"
    >
      {{ tab.label }}
      <span class="tab-count" v-if="tab.count !== undefined">{{ tab.count }}</span>
    </button>
    <NavigationIndicator selector=".filter-tab.active" :variant="variant" />
  </div>
</template>

<script setup lang="ts">
import type { PropType } from 'vue';
import NavigationIndicator from './NavigationIndicator.vue';

export interface TabItem {
  value: string | number
  label: string
  count?: number
}

defineProps({
  variant: {
    type: String as PropType<'background' | 'underline'>,
    default: 'background',
  },
  tabs: {
    type: Array as PropType<TabItem[]>,
    required: true,
    validator: (v: TabItem[]) => v.every(t => 'value' in t && 'label' in t)
  },
  modelValue: {
    type: [String, Number],
    default: ''
  }
});

defineEmits(['update:modelValue']);
</script>

<style scoped>
.filter-tabs {
  --navigation-indicator-background: var(--primary-color);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-6);
}

.filter-tab {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: 36px;
  padding: 0 var(--space-5);
  background: transparent;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-full);
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color 240ms ease, border-color 240ms ease, background-color 240ms ease;
}

.filter-tab:hover {
  background: var(--bg-muted);
  border-color: var(--primary-light);
  color: var(--text-primary);
}

.filter-tab.active {
  background: transparent;
  border-color: var(--primary-color);
  color: var(--text-inverse);
}

.filter-tabs--underline .filter-tab.active {
  color: var(--primary-color);
}

.tab-count {
  font-size: var(--text-xs);
  padding: 2px 6px;
  background: oklch(0% 0 0 / 0.1);
  border-radius: var(--radius-full);
}

.filter-tab.active .tab-count {
  background: var(--color-primary-alpha-15);
}
</style>
