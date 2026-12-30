<template>
  <el-config-provider :locale="zhCn">
    <div class="app" :class="{ market: !admin, standalone: auth, missing }">
      <a href="#main-content" class="skip-link">跳转到主要内容</a>
      <header v-if="auth || missing" class="brand-bar">
        <div><SiteBrand /><router-link v-if="auth" to="/">返回首页</router-link></div>
      </header>
      <Header v-if="!admin && !auth && !missing" />
      <main
        id="main-content"
        class="main-content"
        :class="{ 'no-padding': admin }"
        tabindex="-1"
      >
        <ErrorBoundary>
          <StableRouterView />
        </ErrorBoundary>
      </main>
      <Footer v-if="!admin && !auth && !missing && route.path !== '/user/chat'" />
    </div>
  </el-config-provider>
</template>

<script setup lang="ts">
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import { refreshCampus } from './campus';
import { computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import SiteBrand from './components/SiteBrand.vue';
import Header from './components/Header.vue';
import Footer from './components/Footer.vue';
import ErrorBoundary from './components/common/ErrorBoundary.vue';
import StableRouterView from './components/common/StableRouterView.vue';
import { userStore } from './store';

const route = useRoute();
const store = userStore();

const admin = computed(() => route.matched.some(record => record.path === '/admin'));
const auth = computed(() => ['/login', '/register', '/forgot-password'].includes(route.path));
const missing = computed(() => route.name === 'NotFound');

function refreshVisibleSite() {
  if (!document.hidden) void refreshCampus();
}
let siteChannel: BroadcastChannel | undefined;
let siteTimer: ReturnType<typeof setInterval>;
watch(() => route.path, refreshVisibleSite);
onUnmounted(() => {
  siteChannel?.close();
  clearInterval(siteTimer);
  document.removeEventListener('visibilitychange', refreshVisibleSite);
});
onMounted(async () => {
  if ('BroadcastChannel' in window) {
    siteChannel = new BroadcastChannel('campus-updates');
    siteChannel.onmessage = refreshVisibleSite;
  }
  refreshVisibleSite();
  document.addEventListener('visibilitychange', refreshVisibleSite);
  siteTimer = setInterval(refreshVisibleSite, 30000);
  // 页面刷新后，以服务端 /auth/me 校验结果恢复用户状态。
  await store.restoreSession();
});
</script>

<style scoped>
.app {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-base);
}

.main-content {
  flex: 1;
  max-width: 1304px;
  width: 100%;
  margin: 0 auto;
  padding: 0 16px;
}

.main-content.no-padding {
  max-width: none;
  padding: 0;
}

.main-content:has(> .home) {
  display: flex;
  flex-direction: column;
}

.main-content:focus {
  outline: none;
}

.skip-link {
  position: fixed;
  top: -100%;
  left: var(--space-4);
  z-index: 9999;
  padding: var(--space-2) var(--space-4);
  background: var(--primary-color);
  color: var(--text-inverse);
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  text-decoration: none;
  transition: top 150ms cubic-bezier(0.25, 1, 0.5, 1);
}

.skip-link:focus {
  top: var(--space-2);
}

@media (min-width: 768px) {
  .market .main-content {
    padding-inline: 32px;
  }
}
@media (max-width: 767px) {
  .market:not(.standalone, .missing) {
    padding-bottom: var(--bottom-h);
  }
  .market:has(.detail-actions, .has-chat, .publish-page, .preferences) {
    padding-bottom: 0;
  }
}
.brand-bar { background: var(--bg-surface); border-bottom: 1px solid var(--border-subtle); }
.brand-bar > div { max-width: 1304px; margin: auto; height: 79px; display:flex; align-items:center; justify-content: space-between; padding-inline:32px; font-size:14px; font-weight:500; }
.missing .brand-bar { display:none; }
@media(max-width:767px) {
  .brand-bar, .missing .brand-bar {display:block; background:none; border:0;}
  .brand-bar > div {padding-inline:22px; height:84px;}
  .missing :deep(.top-nav), .missing :deep(.bottom-bar) {display:none;}
  .market:has(.user-center-page, .feedback-page, .seller-store, .items-page) {padding-bottom:0;}
  .market:has(.orders-page, .user-center-page .mobile-account-title, .chat-page:not(.has-chat)) {padding-bottom:var(--bottom-h);}
}
</style>
