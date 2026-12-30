import {campus} from '@/campus';
import { nextTick } from 'vue';
import type { Router } from 'vue-router';
import { ElMessage } from 'element-plus';
import { userStore } from '@/store';
import { logger } from '@/utils/logger';

function isValidRedirectPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//');
}

export function installNavigationGuards(router: Router): void {
  const scrollPositions = new Map<string, number>();


  router.beforeEach(async (to, from) => {
    if (from.fullPath && from.matched.length > 0) {
      scrollPositions.set(from.fullPath, window.scrollY);
    }
    const brandName = campus.value.name;
    const pageTitle = to.meta.title as string;
    document.title = pageTitle ? `${pageTitle} - ${brandName}` : brandName;
    const store = userStore();
    if (!to.matched.some(record => record.meta.requiresAuth)) return;

    const restored = store.isLoggedIn || await store.restoreSession();
    if (!restored) {
      if (isValidRedirectPath(to.fullPath)) {
        localStorage.setItem('redirectPath', to.fullPath);
      }
      return '/login';
    }

    if (!store.user) {
      try {
        await store.restoreSession();
      } catch (error) {
        logger.error('获取用户信息失败', error);
        store.logout();
        return '/login';
      }
    }
    if (to.matched.some(record => record.meta.requiresAdmin) && !store.isAdmin) {
      ElMessage.error('无权限访问管理后台');
      return '/';
    }
  });

  router.afterEach((to) => {
    const savedPosition = scrollPositions.get(to.fullPath);
    if (savedPosition !== undefined) {
      nextTick(() => {
        window.scrollTo({ top: savedPosition, behavior: 'auto' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
}
