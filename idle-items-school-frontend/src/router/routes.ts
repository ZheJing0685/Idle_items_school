import type { RouteRecordRaw } from 'vue-router';
import { accountRoutes } from '@/modules/account/routes';
import { adminRoute } from '@/modules/admin/routes';
import { authRoutes } from '@/modules/auth/routes';
import { marketRoutes } from '@/modules/market/routes';
import { messageRoutes } from '@/modules/messages/routes';
import { orderRoutes } from '@/modules/orders/routes';

export const routes: RouteRecordRaw[] = [
  ...marketRoutes,
  ...authRoutes,
  { path: '/orders', redirect: '/user/orders' },
  {
    path: '/user',
    name: 'UserCenter',
    component: () => import('@/modules/account/pages/UserCenter.vue'),
    meta: { requiresAuth: true, title: '个人中心' },
    children: [...accountRoutes, ...messageRoutes, ...orderRoutes],
  },
  adminRoute,
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('./NotFound.vue'),
    meta: { requiresAuth: false, title: '页面不存在' },
  },
];
