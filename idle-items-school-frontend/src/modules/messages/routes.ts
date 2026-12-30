import type { RouteRecordRaw } from 'vue-router';

export const messageRoutes: RouteRecordRaw[] = [
  {
    path: 'chat',
    name: 'UserChat',
    component: () => import('./pages/Chat.vue'),
    meta: { requiresAuth: true, title: '消息中心' },
  },
  {
    path: 'notifications',
    name: 'UserNotifications',
    component: () => import('./pages/Notifications.vue'),
    meta: { requiresAuth: true, title: '消息通知' },
  },
];
