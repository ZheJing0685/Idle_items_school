import type { RouteRecordRaw } from 'vue-router';

export const adminRoute: RouteRecordRaw = {
  path: '/admin',
  name: 'Admin',
  component: () => import('./pages/Admin.vue'),
  meta: { requiresAuth: true, requiresAdmin: true, title: '管理后台' },
  children: [
    {path:'settings',name:'PlatformSettings',component:()=>import('./pages/PlatformSettings.vue'),meta:{requiresAuth:true,requiresAdmin:true,title:'平台设置'}},
    {path:'announcements',name:'Announcements',component:()=>import('./pages/Announcements.vue'),meta:{requiresAuth:true,requiresAdmin:true,title:'公告管理'}},
    {
      path: '',
      name: 'Dashboard',
      component: () => import('./pages/Dashboard.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '数据仪表盘' },
    },
    {
      path: 'users',
      name: 'UserManagement',
      component: () => import('./pages/UserManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '用户管理' },
    },
    {
      path: 'items',
      name: 'ItemManagement',
      component: () => import('./pages/ItemManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '商品审核' },
    },
    {
      path: 'item-reports',
      name: 'ItemReportManagement',
      component: () => import('./pages/ItemReportManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '举报与投诉' },
    },
    {
      path: 'statistics',
      name: 'Statistics',
      component: () => import('./pages/Statistics.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '统计分析' },
    },
    {
      path: 'categories',
      name: 'CategoryManagement',
      component: () => import('./pages/CategoryManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '分类管理' },
    },
    {
      path: 'category-feedbacks',
      name: 'CategoryFeedbackManagement',
      component: () => import('./pages/CategoryFeedbackManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '意见反馈管理' },
    },
    {
      path: 'orders',
      name: 'OrderManagement',
      component: () => import('./pages/OrderManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '订单管理' },
    },
    {
      path: 'verification',
      name: 'VerificationManagement',
      component: () => import('./pages/VerificationManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '实名认证审核' },
    },
    {
      path: 'logs',
      name: 'LogManagement',
      component: () => import('./pages/LogManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '操作日志管理' },
    },
    {
      path: 'disputes',
      name: 'DisputeManagement',
      component: () => import('./pages/DisputeManagement.vue'),
      meta: { requiresAuth: true, requiresAdmin: true, title: '纠纷管理' },
    },
  ],
};
