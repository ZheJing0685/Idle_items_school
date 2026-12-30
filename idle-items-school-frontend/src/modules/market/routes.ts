import type { RouteRecordRaw } from 'vue-router';

export const marketRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: () => import('./pages/Home.vue'),
    meta: { requiresAuth: false, title: '首页' },
  },
  {
    path: '/seller/:id',
    name: 'SellerStore',
    component: () => import('./pages/SellerStore.vue'),
    meta: { requiresAuth: false, title: '卖家店铺' },
  },
  {
    path: '/items',
    name: 'Items',
    component: () => import('./pages/Items.vue'),
    meta: { requiresAuth: false, title: '浏览闲置' },
  },
  {
    path: '/items/category/:categoryName',
    name: 'ItemsByCategory',
    component: () => import('./pages/Items.vue'),
    meta: { requiresAuth: false, title: '分类浏览' },
  },
  {
    path: '/item/:id',
    name: 'ItemDetail',
    component: () => import('./pages/ItemDetail.vue'),
    meta: { requiresAuth: false, title: '商品详情' },
  },
  {
    path: '/feedback',
    name: 'CategoryFeedback',
    component: () => import('./pages/CategoryFeedback.vue'),
    meta: { requiresAuth: true, title: '意见反馈' },
  },
  {
    path: '/publish',
    name: 'Publish',
    component: () => import('./pages/Publish.vue'),
    meta: { requiresAuth: true, title: '发布闲置' },
  },
];
