import type { RouteRecordRaw } from 'vue-router';

export const accountRoutes: RouteRecordRaw[] = [
  { path:'settings', name:'UserSettings', component:()=>import('./pages/Settings.vue'), meta:{requiresAuth:true,title:'设置'} },
  {
    path: 'profile',
    name: 'UserProfile',
    component: () => import('./pages/Profile.vue'),
    meta: { requiresAuth: true, title: '个人信息' },
  },
  {
    path: 'items',
    name: 'UserItems',
    component: () => import('./pages/Items.vue'),
    meta: { requiresAuth: true, title: '我的发布' },
  },
  {
    path: 'favorites',
    name: 'UserFavorites',
    component: () => import('./pages/Favorites.vue'),
    meta: { requiresAuth: true, title: '我的收藏' },
  },
  {
    path: 'verification',
    name: 'UserVerification',
    component: () => import('./pages/Verification.vue'),
    meta: { requiresAuth: true, title: '实名认证' },
  },
  {
    path: 'feedback',
    name: 'MyFeedbacks',
    component: () => import('./pages/MyFeedbacks.vue'),
    meta: { requiresAuth: true, title: '我的反馈' },
  },
  {
    path: 'change-password',
    name: 'ChangePassword',
    component: () => import('./pages/ChangePassword.vue'),
    meta: { requiresAuth: true, title: '修改密码' },
  },
];
