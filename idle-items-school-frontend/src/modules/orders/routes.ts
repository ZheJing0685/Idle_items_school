import type { RouteRecordRaw } from 'vue-router';

export const orderRoutes: RouteRecordRaw[] = [
  {
    path: 'orders',
    name: 'UserOrders',
    component: () => import('./pages/OrderList.vue'),
    meta: { requiresAuth: true, title: '我的订单' },
  },
  {
    path: 'order/:id',
    name: 'OrderDetail',
    component: () => import('./pages/OrderDetail.vue'),
    meta: { requiresAuth: true, title: '订单详情' },
  },
  {
    path: 'disputes',
    name: 'MyDisputes',
    component: () => import('./pages/MyDisputes.vue'),
    meta: { requiresAuth: true, title: '我的纠纷' },
  },
  {
    path: 'create-dispute/:orderId',
    name: 'CreateDispute',
    component: () => import('./pages/CreateDispute.vue'),
    meta: { requiresAuth: true, title: '创建纠纷' },
  },
];
