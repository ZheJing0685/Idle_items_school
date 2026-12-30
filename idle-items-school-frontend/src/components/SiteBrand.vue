<template>
  <router-link to="/" class="nav-logo">
    <img v-if="campus.name === defaults.name" :src="base + 'brand.png'" :alt="campus.name" />
    <span v-else class="site-brand" :title="campus.name">
      <img :src="base + 'campus-mark.png'" alt="" /><strong>{{ campus.name }}</strong>
    </span>
  </router-link>
</template>
<script setup lang="ts">
import { campus, defaults } from '@/campus';
const base = import.meta.env.BASE_URL;
</script>
<style scoped>
.nav-logo > img { display: block; width: 136px; }
@media(max-width:1099px){ .nav-logo > img { width:120px; } }
:global(html.dark .nav-logo img) { filter: brightness(0) invert(1); }
</style>
