<template>
  <div class="user-center-page">
    <div class="container">
      <header v-if="subpageTitle" class="mobile-subpage-header">
        <router-link to="/user" aria-label="返回个人中心"
          ><ChevronLeft :size="22"
        /></router-link>
        <h1>{{ subpageTitle }}</h1>
        <router-link v-if="route.path === '/user/items'" to="/publish"
          >发布闲置</router-link
        >
        <router-link v-else-if="route.path === '/user/feedback'" to="/feedback">提交反馈</router-link>
      </header>
      <StableContent>
        <div v-if="route.path === '/user'" class="account-overview">
          <div class="mobile-account-title">
            <h1>我的</h1>
            <router-link to="/user/notifications" aria-label="消息通知"
              ><Bell :size="20" /></router-link
            ><router-link to="/user/settings" aria-label="设置"
              ><Settings :size="20"
            /></router-link>
          </div>
          <div class="profile-header">
            <div class="profile-avatar">
              <img
                v-if="userInfo?.avatar"
                :src="userInfo.avatar"
                alt="头像"
                class="avatar-img"
                loading="lazy"
              />
              <span v-else>{{
                (userInfo?.nickname || userInfo?.username || '我').charAt(0)
              }}</span>
            </div>
            <div class="profile-user-info">
              <div class="profile-name">
                {{ userInfo?.nickname || userInfo?.username }}
                <span v-if="userInfo?.verified" class="profile-verified"
                  >已认证</span
                >
              </div>
              <div class="profile-school">
                {{
                  [userInfo?.schoolName, userInfo?.department]
                    .filter(Boolean)
                    .join(' · ') ||
                  userInfo?.school ||
                  '未知学校'
                }}{{ userInfo?.grade ? ' · ' + userInfo.grade : '' }}
              </div>
              <div v-if="userInfo?.bio" class="profile-bio">
                {{ userInfo.bio }}
              </div>
            </div>
            <router-link class="edit-link" to="/user/profile"
              >编辑资料</router-link
            >
            <router-link
              class="settings-link"
              to="/user/settings"
              aria-label="设置"
              ><Settings :size="17"
            /></router-link>
            <router-link v-if="store.isAdmin" to="/admin" class="admin-btn">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              >
                <path
                  d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
                />
                <path d="M12 8V12" />
                <path d="M12 16H12.01" />
              </svg>
              管理后台
            </router-link>
          </div>

          <nav class="account-shortcuts profile-stats">
            <router-link
              v-for="action in shortcuts"
              :key="action.label"
              :to="action.path"
              ><component :is="action.icon" :size="22" /><span
                >{{ action.label
                }}<small v-if="action.count !== undefined"
                  >{{ action.count }} 件</small
                ></span
              ></router-link
            >
          </nav>
          <AccountPreview />
        </div>
        <div v-else class="account-layout">
          <nav class="profile-tabs" aria-label="个人中心导航">
            <router-link to="/user" class="account-identity">
              <img v-if="userInfo?.avatar" :src="userInfo.avatar" alt="" />
              <b v-else>{{
                (userInfo?.nickname || userInfo?.username || '我').charAt(0)
              }}</b>
              <div>
                <strong>{{ userInfo?.nickname || userInfo?.username }}</strong>
                <small>{{
                  userInfo?.major ||
                  userInfo?.department ||
                  userInfo?.schoolName ||
                  userInfo?.school
                }}</small>
              </div>
            </router-link>
            <router-link
              v-for="tab in tabs"
              :key="tab.path"
              :to="tab.path"
              class="profile-tab"
              :class="{ active: activePath === tab.path }"
              :aria-current="activePath === tab.path ? 'page' : undefined"
            >
              <component :is="tab.icon" :size="18" />{{ tab.label }}
            </router-link>
            <NavigationIndicator selector=".profile-tab.active" variant="background" />
          </nav>
          <div class="tab-content">
            <StableRouterView />
          </div>
        </div>
      </StableContent>
    </div>
  </div>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import StableRouterView from '@/components/common/StableRouterView.vue';
import StableContent from '@/components/common/StableContent.vue';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { userStore } from '@/store';
import api from '@/api';
import AccountPreview from '../components/AccountPreview.vue';
import {
  UserRound,
  Settings,
  Heart,
  Package,
  ShoppingBag,
  Receipt,
  MessageCircleMore,
  ShieldCheck,
  Bell,
  ChevronLeft,
} from 'lucide-vue-next';
import { logger } from '@/utils/logger';

const store = userStore();
const route = useRoute();
const userInfo = computed(() => store.user);
const subpageTitle = computed(
  () =>
    ({
      '/user/profile': '个人信息',
      '/user/items': '我的发布',
      '/user/favorites': '我的收藏',
      '/user/verification': '实名认证',
      '/user/change-password': '修改密码',
      '/user/feedback': '我的反馈',
    })[route.path]
);
const stats = ref<{ totalItems?: number; favorites?: number }>();
const shortcuts = computed(() => [
  {
    path: '/user/items',
    label: '我的发布',
    icon: Package,
    count: stats.value?.totalItems,
  },
  {
    path: '/user/favorites',
    label: '我的收藏',
    icon: Heart,
    count: stats.value?.favorites,
  },
  { path: '/user/orders', label: '买到的订单', icon: Receipt },
  { path: '/user/orders?view=seller', label: '卖出的订单', icon: ShoppingBag },
]);
const tabs = computed(() => [
  { path: '/user', label: '个人中心', icon: UserRound },
  ...shortcuts.value,
  { path: '/user/chat', label: '消息中心', icon: MessageCircleMore },
  { path: '/user/verification', label: '实名认证', icon: ShieldCheck },
  { path: '/user/settings', label: '设置', icon: Settings },
]);
const activePath = computed(() => {
  if (route.path === '/user/orders' && route.query.view === 'seller')
    return '/user/orders?view=seller';
  if (route.path === '/user/notifications') return '/user/chat';
  if (route.path === '/user/profile') return '/user';
  if (['/user/feedback', '/user/change-password'].includes(route.path))
    return '/user/settings';
  if (route.path.startsWith('/user/order/') || route.path.includes('dispute'))
    return '/user/orders';
  return route.path;
});
onMounted(async () => {
  try {
    const result = await api.user.getStats();
    if (result.code === 200) stats.value = result.data;
  } catch (error) {
    logger.error('获取统计数据失败', error);
  }
});
</script>
<style scoped src="../styles/user-center.css"></style>
