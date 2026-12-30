<template>
  <footer class="footer">
    <div class="footer-main">
      <div class="footer-brand">
        <strong>{{campus.name}}</strong> · 校园绿色交易平台
      </div>
      <nav class="footer-links-group" aria-label="帮助与支持">
        <details>
          <summary>帮助与支持</summary>
          <h4>常见问题</h4>
          <p>发布后可在「我的发布」查看审核状态。</p>
          <h4>交易指南</h4>
          <p>{{campus.rules}}</p>
        </details>
        <router-link to="/feedback">意见反馈</router-link>
        <router-link to="/user/settings">设置</router-link>
      </nav>
    </div>
    <div class="footer-bottom">
      <span>© 2026 {{campus.name}}</span>
      <div class="footer-contact">
        联系客服
        <a href="mailto:contact@xianhaowu.com">contact@xianhaowu.com</a>
        <a href="tel:4008886666">400-888-6666</a>
      </div>
    </div>
  </footer>
</template>
<style scoped src="../styles/components/footer.css"></style>

<script setup lang="ts">
import { campus } from '@/campus';
</script>
