<template>
  <div class="auth-shell">
    <aside class="auth-art">
      <strong>{{ campus.name }}</strong>
      <p>同学之间，买卖闲置。</p>
    </aside>
    <section class="auth-card"><slot /></section>
  </div>
</template>
<script setup lang="ts">
import { campus } from '@/campus';
</script>
<style src="../styles/auth.css"></style>
