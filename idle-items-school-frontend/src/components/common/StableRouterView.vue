<template>
  <router-view v-slot="{ Component }">
    <StableContent>
      <component :is="Component" />
    </StableContent>
  </router-view>
</template>

<script setup lang="ts">
import StableContent from './StableContent.vue';
</script>
