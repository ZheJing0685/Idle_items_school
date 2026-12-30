<template>
  <div class="admin-shell" @keydown.esc="closeMenu">
    <div v-if="menuOpen" class="menu-shade" @click="closeMenu"></div>
    <aside
      id="admin-sidebar"
      class="admin-sidebar"
      :class="{ 'is-collapsed': isCollapsed }"
      aria-label="管理导航"
    >
      <div class="sidebar-brand">
        <button
          ref="sidebarToggle"
          type="button"
          class="brand-mark clickable"
          :aria-label="isMobile ? '关闭管理导航' : '切换侧边栏'"
          @click="toggleSidebar"
        >
          <X v-if="isMobile" :size="24" />
          <img v-else :src="mark" alt="" width="32" height="32" />
        </button>
        <transition name="label-fade">
          <div v-if="!isCollapsed" class="brand-text">
            <span class="brand-name">{{ campus.name }}</span>
            <span class="brand-tagline">管理后台</span>
          </div>
        </transition>
      </div>

      <nav class="sidebar-nav" @click="onMenuClick">
        <div
          v-for="group in navigationGroups"
          :key="group.label"
          class="nav-group"
        >
          <span v-if="!isCollapsed" class="nav-label">{{ group.label }}</span>
          <router-link
            v-for="link in group.links"
            :key="link.path"
            :to="link.path"
            :title="pageTitles[link.path]"
            class="nav-item"
            :class="{ 'is-active': route.path === link.path }"
            :aria-current="route.path === link.path ? 'page' : undefined"
          >
            <component
              :is="link.icon"
              class="nav-icon"
              :size="20"
              stroke-width="1.5"
            />
            <span v-if="!isCollapsed" class="nav-text">{{
              pageTitles[link.path]
            }}</span>
          </router-link>
        </div>
        <NavigationIndicator selector=".nav-item.is-active" variant="background" />
      </nav>

      <div class="sidebar-footer">
        <div class="user-card" v-if="!isCollapsed">
          <div class="user-avatar">
            {{ userStoreInstance.user?.nickname?.charAt(0) || '管' }}
          </div>
          <div class="user-info">
            <span class="user-name">{{
              userStoreInstance.user?.nickname || '管理员'
            }}</span>
            <span class="user-role">{{ getRoleText() }}</span>
          </div>
        </div>
        <button class="logout-btn" aria-label="退出登录" @click="handleLogout">
          <LogOut :size="20" stroke-width="1.5" />
          <span v-if="!isCollapsed">退出登录</span>
        </button>
      </div>
    </aside>

    <div
      class="admin-main"
      :class="{ 'sidebar-collapsed': isCollapsed }"
      :inert="menuOpen"
    >
      <header class="admin-header">
        <div class="header-left">
          <button
            v-if="isMobile"
            ref="menuTrigger"
            type="button"
            class="menu-trigger"
            aria-label="打开管理导航"
            aria-controls="admin-sidebar"
            :aria-expanded="menuOpen"
            @click="openMenu"
          >
            <Menu :size="22" />
          </button>
          <span class="admin-crumb">管理后台　/</span>
          <h1 class="page-title">{{ currentPageTitle }}</h1>
          <router-link to="/admin" class="mobile-admin-brand"
            >{{ campus.name }}<span>管理端</span></router-link
          >
        </div>
        <div class="header-right">
          <router-link
            class="admin-tool"
            to="/user/notifications"
            aria-label="通知"
            ><Bell :size="19"
          /></router-link>
          <router-link class="admin-tool" to="/user" aria-label="账号"
            ><CircleUserRound :size="20" /><span>{{
              userStoreInstance.user?.nickname || '管理员'
            }}</span></router-link
          >
          <button
            class="admin-tool"
            aria-label="退出登录"
            @click="handleLogout"
          >
            <LogOut :size="18" />
          </button>
          <router-link to="/" class="back-home-btn" aria-label="返回首页">
            <Home :size="18" />
            <span>返回首页</span>
          </router-link>
        </div>
      </header>

      <main class="admin-content">
        <StableRouterView />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import StableRouterView from '@/components/common/StableRouterView.vue';
import { campus } from '@/campus';
import { ref, computed, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { userStore } from '@/store';

import { useMobileViewport } from '@/composables/useMobileViewport';
import {
  Bell,
  CircleUserRound,
  Settings,
  Megaphone,
  LayoutDashboard,
  Users,
  CheckCircle,
  Package,
  Flag,
  Menu,
  MessageSquare,
  ClipboardList,
  AlertTriangle,
  TrendingUp,
  FileText,
  LogOut,
  Home,
  X,
} from 'lucide-vue-next';

const mark = import.meta.env.BASE_URL + 'campus-mark.png';
const route = useRoute();
const router = useRouter();
const isMobile = useMobileViewport();
const isCollapsed = ref(isMobile.value);
const menuOpen = computed(() => isMobile.value && !isCollapsed.value);
const menuTrigger = ref<HTMLButtonElement>();
const sidebarToggle = ref<HTMLButtonElement>();
const userStoreInstance = userStore();

const pageTitles = {
  '/admin/settings': '平台设置',
  '/admin/announcements': '公告管理',
  '/admin': '数据仪表盘',
  '/admin/users': '用户管理',
  '/admin/verification': '实名认证审核',
  '/admin/items': '商品审核',
  '/admin/item-reports': '举报与投诉',
  '/admin/categories': '分类管理',
  '/admin/category-feedbacks': '意见反馈管理',
  '/admin/orders': '订单管理',
  '/admin/disputes': '纠纷管理',
  '/admin/statistics': '统计分析',
  '/admin/logs': '操作日志',
};
type NavigationPath = keyof typeof pageTitles;
const navigationGroups: Array<{
  label: string;
  links: Array<{ path: NavigationPath; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: '工作台',
    links: [
      { path: '/admin', icon: LayoutDashboard },
      { path: '/admin/statistics', icon: TrendingUp },
    ],
  },
  {
    label: '交易管理',
    links: [
      { path: '/admin/users', icon: Users },
      { path: '/admin/verification', icon: CheckCircle },
      { path: '/admin/items', icon: Package },
      { path: '/admin/orders', icon: ClipboardList },
      { path: '/admin/disputes', icon: AlertTriangle },
      { path: '/admin/item-reports', icon: Flag },
    ],
  },
  {
    label: '平台运营',
    links: [
      { path: '/admin/categories', icon: LayoutDashboard },
      { path: '/admin/category-feedbacks', icon: MessageSquare },
      { path: '/admin/announcements', icon: Megaphone },
      { path: '/admin/logs', icon: FileText },
      { path: '/admin/settings', icon: Settings },
    ],
  },
];

const currentPageTitle = computed(() => {
  return (pageTitles as Record<string, string>)[route.path] || '管理后台';
});

const getRoleText = () => {
  if (userStoreInstance.user?.role === 'ADMIN') {
    return '管理员';
  }
  return '管理员';
};

const handleLogout = () => {
  userStoreInstance.logout();
  router.push('/login');
  ElMessage.success('已安全退出');
};

async function openMenu() {
  isCollapsed.value = false;
  await nextTick();
  sidebarToggle.value?.focus();
}

async function closeMenu() {
  if (!menuOpen.value) return;
  isCollapsed.value = true;
  await nextTick();
  menuTrigger.value?.focus({ preventScroll: true });
}

function toggleSidebar() {
  if (isMobile.value) return closeMenu();
  isCollapsed.value = !isCollapsed.value;
}

function onMenuClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('a'))
    void closeMenu();
}

watch(() => route.path, closeMenu);
watch(isMobile, (mobile) => {
  isCollapsed.value = mobile;
});
</script>

<style scoped src="../styles/admin.css"></style>
