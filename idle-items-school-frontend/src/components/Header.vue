<template>
  <header class="top-nav" aria-label="校园导航">
    <div class="nav-inner">
      <router-link to="/" class="nav-logo"
        ><img v-if="campus.name===defaults.name" :src="brand" :alt="campus.name"/><span v-else class="site-brand" :title="campus.name"><img :src="mark" alt=""/><strong>{{campus.name}}</strong></span></router-link>
      <form class="nav-search" role="search" @submit.prevent="handleSearch">
        <router-link to="/items" class="browse"
          >分类 <ChevronDown :size="14"
        /></router-link>
        <Search :size="18" />
        <input
          type="search"
          placeholder="搜索教材、耳机、自行车"
          aria-label="搜索校园好物"
          v-model="searchKeyword"
        />
        <button>搜索</button>
      </form>
      <div class="nav-actions">
        <router-link to="/user/chat" class="wide-action"
          ><MessageSquare :size="18" />消息</router-link
        >
        <router-link to="/user/orders" class="wide-action"
          ><ClipboardList :size="18" />订单</router-link
        >
        <router-link to="/publish" class="wide-action new-item"
          ><Plus :size="18" />发布闲置</router-link
        >
        <button class="theme-toggle" @click="toggleTheme" aria-label="切换主题">
          <Moon v-if="!isDark" :size="18" /><Sun v-else :size="18" />
        </button>
        <button
          class="nav-icon-btn"
          aria-label="消息通知"
          @click="handleNavigate('/user/notifications')"
        >
          <Bell :size="20" />
        </button>
        <template v-if="store.isLoggedIn">
          <div
            class="nav-avatar-wrapper"
            @keydown.esc="showUserMenu = false"
            @focusout="leaveMenu"
            @mouseenter="showUserMenu = true"
            @mouseleave="showUserMenu = false"
          >
            <button
              class="nav-avatar"
              aria-label="个人中心"
              @click="handleNavigate('/user')"
              @focus="showUserMenu = true"
              :title="getUserName()"
            >
              <img
                v-if="store.user?.avatar"
                :src="store.user.avatar"
                alt="头像"
                class="avatar-img"
              />
              <span v-else>{{ getAvatarText() }}</span>
            </button>
            <transition name="dropdown">
              <div v-if="showUserMenu" class="avatar-dropdown">
                <!-- 用户信息头部 -->
                <div class="dropdown-user-header">
                  <div class="dropdown-avatar">
                    <img
                      v-if="store.user?.avatar"
                      :src="store.user.avatar"
                      alt="头像"
                      class="dropdown-avatar-img"
                    />
                    <span v-else>{{ getAvatarText() }}</span>
                  </div>
                  <div class="dropdown-user-info">
                    <div class="dropdown-nickname">{{ getUserName() }}</div>
                    <div class="dropdown-credit">
                      信用分 {{ store.user?.creditScore || 100 }}
                    </div>
                  </div>
                </div>
                <div class="dropdown-divider"></div>
                <!-- 菜单项 -->
                <router-link
                  to="/user"
                  class="dropdown-item"
                  @click="showUserMenu = false"
                >
                  <User :size="18" stroke-width="2" />
                  个人中心
                </router-link>
                <router-link
                  to="/user/items"
                  class="dropdown-item"
                  @click="showUserMenu = false"
                >
                  <Package :size="18" stroke-width="2" />
                  我的发布
                </router-link>
                <router-link
                  to="/user/orders"
                  class="dropdown-item"
                  @click="showUserMenu = false"
                >
                  <ClipboardList :size="18" stroke-width="2" />
                  我的订单
                </router-link>
                <router-link
                  to="/user/favorites"
                  class="dropdown-item"
                  @click="showUserMenu = false"
                >
                  <Heart :size="18" stroke-width="2" />
                  我的收藏
                </router-link>
                <router-link
                  to="/user/chat"
                  class="dropdown-item"
                  @click="showUserMenu = false"
                >
                  <MessageSquare :size="18" stroke-width="2" />
                  消息中心
                </router-link>
                <div class="dropdown-divider"></div>
                <router-link to="/user/settings" class="dropdown-item"
                  >设置</router-link
                >
                <router-link
                  v-if="store.isAdmin"
                  to="/admin"
                  class="dropdown-item"
                  >管理后台</router-link
                >
                <button
                  class="dropdown-item dropdown-logout"
                  @click="handleLogout"
                >
                  <LogOut :size="18" stroke-width="2" />
                  退出登录
                </button>
              </div>
            </transition>
          </div>
        </template>
        <template v-else>
          <router-link to="/login" class="nav-link">登录</router-link>
        </template>
      </div>
    </div>
  </header>

  <nav class="bottom-bar" aria-label="底部导航">
    <router-link
      v-for="tab in tabs"
      :key="tab.path"
      :to="tab.path"
      class="tab-item"
      :class="{
        active: tab.path === route.path || (tab.path === '/user' && inAccount),
      }"
    >
      <component :is="tab.icon" :size="22" /><span>{{ tab.label }}</span>
    </router-link>
    <NavigationIndicator selector=".tab-item.active svg" variant="background" />
  </nav>
</template>

<script setup lang="ts">
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import { campus, defaults } from '@/campus';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { userStore } from '../store';
import { useDarkMode } from '../composables/useDarkMode';
import {
  ChevronDown,
  Search,
  Bell,
  MessageSquare,
  House,
  Plus,
  User,
  LogOut,
  Heart,
  ClipboardList,
  Package,
  Moon,
  Sun,
} from 'lucide-vue-next';
import { logger } from '@/utils/logger';

const router = useRouter();
const route = useRoute();
const store = userStore();
const searchKeyword = ref('');
const mark=import.meta.env.BASE_URL+'campus-mark.png';
const brand = import.meta.env.BASE_URL + 'brand.png';
const tabs = [
  { path: '/', label: '首页', icon: House },
  { path: '/user/chat', label: '消息', icon: MessageSquare },
  { path: '/publish', label: '发布', icon: Plus },
  { path: '/user/orders', label: '订单', icon: ClipboardList },
  { path: '/user', label: '我的', icon: User },
];
const inAccount = computed(
  () =>
    route.path.startsWith('/user/') &&
    !['/user/orders', '/user/chat'].includes(route.path)
);
function leaveMenu(event: FocusEvent) {
  if (
    !(event.currentTarget as HTMLElement).contains(
      event.relatedTarget as Node | null
    )
  )
    showUserMenu.value = false;
}
const showUserMenu = ref(false);

const { isDark, toggle: toggleTheme } = useDarkMode();

const handleSearch = () => {
  if (searchKeyword.value.trim()) {
    showUserMenu.value = false;
    router.push({ path: '/items', query: { keyword: searchKeyword.value } });
  }
};

const handleNavigate = (path: string) => {
  if (store.isLoggedIn) {
    router.push(path);
  } else {
    localStorage.setItem('redirectPath', path);
    router.push('/login');
  }
};

watch(
  () => route.fullPath,
  () => {
    showUserMenu.value = false;
  }
);

const getAvatarText = () => {
  const u = store.user;
  if (u) {
    if (u.nickname && u.nickname.length > 0) return u.nickname.charAt(0);
    if (u.username && u.username.length > 0) return u.username.charAt(0);
  }
  return '陈';
};

const getUserName = () => {
  const u = store.user;
  if (u) {
    if (u.nickname && u.nickname.length > 0) return u.nickname;
    if (u.username && u.username.length > 0) return u.username;
  }
  return '用户';
};

const handleLogout = async () => {
  showUserMenu.value = false;
  try {
    await store.logout();
    router.push('/');
    ElMessage.success('已退出登录');
  } catch (error) {
    logger.error('退出登录失败', error);
    router.push('/');
  }
};
</script>

<style scoped src="../styles/components/header.css"></style>

<style scoped>
/* 头像下拉菜单容器 */
.nav-avatar-wrapper {
  position: relative;
  cursor: pointer;
}

/* 下拉菜单面板 */
.avatar-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  z-index: 1000;
  background: var(--bg-surface, #fff);
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
  min-width: 220px;
  padding: 8px 0;
}

/* 用户信息头部 */
.dropdown-user-header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  gap: 12px;
}

.dropdown-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--primary-color);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
  overflow: hidden;
}

.dropdown-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.dropdown-user-info {
  flex: 1;
  min-width: 0;
}

.dropdown-nickname {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-credit {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

/* 菜单项 */
.dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  font-size: 14px;
  color: var(--text-primary);
  text-decoration: none;
  cursor: pointer;
  transition: background 0.15s;
}

.dropdown-item:hover {
  background: var(--bg-muted);
}

.dropdown-item svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.dropdown-logout:hover {
  color: #e74c3c;
}

/* 分割线 */
.dropdown-divider {
  height: 1px;
  background: var(--border-subtle);
  margin: 4px 0;
}

/* 过渡动画 */
.dropdown-enter-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.dropdown-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.dropdown-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* 移动端退出按钮 */
.tab-logout {
  cursor: pointer;
}
</style>
