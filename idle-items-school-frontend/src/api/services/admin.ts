import { get, post, put, del, getBlob } from '../config/http';
import type { AdminLogInfo, PageResponse, UserInfo, VerificationRecord } from '@/types/api';
import type { DisputeStats } from '@/types/dispute';
import type {
  AdminCategory, AdminCategoryFeedback, AdminDispute, AdminItem, AdminItemStats,
  AdminOrder, AdminOrderStats, AdminVerificationStats, CategoryChangeLog, CategoryStats,
  DashboardData, AdminItemReport, ItemReportAction, ItemReportStatus,
} from '@/types/admin';

const admin = {
  statistics: {
    getDashboard: (params?: Record<string, unknown>) =>
      get<DashboardData>('/admin/statistics/dashboard', { params }),
    getOverview: (params?: Record<string, unknown>) =>
      get<unknown>('/admin/statistics/overview', { params }),
    getMonthly: (params?: Record<string, unknown>) =>
      get<unknown>('/admin/statistics/monthly', { params }),
    getCategories: () => get<unknown[]>('/admin/statistics/categories'),
    getHotItems: (params?: Record<string, unknown>) =>
      get<unknown[]>('/admin/statistics/hot-items', { params }),
  },
  users: {
    getUsers: (params?: Record<string, unknown>) =>
      get<PageResponse<UserInfo>>('/admin/users', { params }),
    getUser: (userId: number | string) =>
      get<UserInfo>(`/admin/users/${userId}`),
    getUserStats: () => get<{ total: number; active: number; banned: number; verified: number; newThisWeek: number; todayNew?: number }>('/admin/users/stats'),
    createUser: (data: Partial<UserInfo> & { password?: string }) => post<UserInfo>('/admin/users', data),
    updateUser: (userId: number | string, data: Partial<UserInfo>) =>
      put<UserInfo>(`/admin/users/${userId}`, data),
    updateStatus: (userId: number | string, status: string) =>
      post<null>(`/admin/users/${userId}/status`, { status }),
    batchUpdateStatus: (userIds: number[], status: string) =>
      post<null>('/admin/batch/users/status', { userIds, status }),
    deleteUsers: (userIds: number[]) =>
      post<null>('/admin/batch/delete', userIds),
    batchDelete: (userIds: number[]) =>
      post<null>('/admin/batch/delete', userIds),
    exportUsers: (params?: Record<string, unknown>) =>
      getBlob('/admin/users/export', { params }),
  },
  itemReports: {
    list: (status: ItemReportStatus, page: number, size: number) =>
      get<PageResponse<AdminItemReport>>('/admin/item-reports', { params: { status, page, size } }),
    review: (id: number, action: ItemReportAction) =>
      post<AdminItemReport>(`/admin/item-reports/${id}/review`, { action }),
  },
  items: {
    getItems: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminItem>>('/admin/items', { params }),
    getItemStats: () => get<AdminItemStats>('/admin/items/stats'),
    updateStatus: (itemId: number | string, status: string) =>
      put<null>(`/admin/items/${itemId}/status`, { status }),
    approveItem: (itemId: number | string) =>
      post<null>(`/admin/items/${itemId}/approve`),
    rejectItem: (itemId: number | string, reason: string) =>
      post<null>(`/admin/items/${itemId}/reject`, { reason }),
    offShelfItem: (itemId: number | string, reason?: string) =>
      post<null>(`/admin/items/${itemId}/off-shelf`, { reason }),
    deleteItem: (itemId: number | string) =>
      del<null>(`/admin/items/${itemId}`),
    batchApprove: (itemIds: number[]) =>
      post<null>('/admin/batch/items/approve', { itemIds }),
    batchReject: (itemIds: number[], reason: string) =>
      post<null>('/admin/batch/items/reject', { itemIds, reason }),
    batchOffShelf: (itemIds: number[], reason?: string) =>
      post<null>('/admin/batch/items/off-shelf', { itemIds, reason }),
    exportItems: (params?: Record<string, unknown>) =>
      getBlob('/admin/items/export', { params }),
  },
  orders: {
    getOrders: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminOrder>>('/admin/orders', { params }),
    cancelOrder: (orderId: number | string, reason: string) =>
      post<AdminOrder>(`/admin/orders/${orderId}/cancel`, { reason }),
    approveRefund: (orderId: number | string) =>
      post<AdminOrder>(`/admin/orders/${orderId}/refund/approve`),
    batchCancel: (orderIds: number[], reason: string) =>
      post<null>('/admin/batch/orders/cancel', { orderIds, reason }),
    getStats: () => get<AdminOrderStats>('/admin/orders/stats'),
    getOrder: (orderId: number | string) =>
      get<AdminOrder>('/admin/orders/' + orderId),
  },
  categories: {
    getCategories: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminCategory> | AdminCategory[]>('/admin/categories', { params }),
    createCategory: (data: Partial<AdminCategory>) =>
      post<AdminCategory>('/admin/categories', data),
    updateCategory: (categoryId: number | string, data: Partial<AdminCategory>) =>
      put<AdminCategory>(`/admin/categories/${categoryId}`, data),
    updateStatus: (categoryId: number | string, status: boolean) =>
      post<null>(`/admin/categories/${categoryId}/status`, { status }),
    moveUp: (categoryId: number | string) =>
      post<null>(`/admin/categories/${categoryId}/move-up`),
    moveDown: (categoryId: number | string) =>
      post<null>(`/admin/categories/${categoryId}/move-down`),
    deleteCategory: (categoryId: number | string) =>
      del<null>(`/admin/categories/${categoryId}`),
    batchEnable: (ids: (number | string)[]) =>
      post<null>('/admin/categories/batch/enable', { ids }),
    batchDisable: (ids: (number | string)[]) =>
      post<null>('/admin/categories/batch/disable', { ids }),
    getFeedbacks: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminCategoryFeedback>>('/admin/categories/feedback', { params }),
    reviewFeedback: (feedbackId: number | string, data: { status: string; reply: string }) =>
      post<AdminCategoryFeedback>(`/admin/categories/feedback/${feedbackId}/review`, {
        action: data.status,
        reply: data.reply,
      }),
    exportCategories: () =>
      getBlob('/admin/categories/export'),
    getCategoryStats: () =>
      get<CategoryStats>('/admin/categories/stats'),
    getChangeLogs: (params?: Record<string, unknown>) =>
      get<PageResponse<CategoryChangeLog> | CategoryChangeLog[]>('/admin/categories/change-logs', { params }),
    batchDelete: (ids: (number | string)[]) =>
      del<null>('/admin/categories/batch', { data: { ids } }),
    importCategories: (formData: FormData) =>
      post<unknown>('/admin/categories/import', formData),
  },
  verifications: {
    getVerifications: (params?: Record<string, unknown>) =>
      get<PageResponse<VerificationRecord>>('/admin/verifications', { params }),
    approveVerification: (verificationId: number | string) =>
      post<null>(`/admin/verifications/${verificationId}/approve`),
    rejectVerification: (verificationId: number | string, reason: string) =>
      post<null>(`/admin/verifications/${verificationId}/reject`, null, { params: { reason } }),
    batchApprove: (verificationIds: number[]) =>
      post<null>('/admin/verifications/batch/approve', verificationIds),
    batchReject: (verificationIds: number[], reason: string) =>
      post<null>('/admin/verifications/batch/reject', { verificationIds, reason }),
    getStats: () => get<AdminVerificationStats>('/admin/verifications/stats'),
  },
  logs: {
    getLogs: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminLogInfo>>('/admin/logs', { params }),
    getLogStats: () => get<unknown>('/admin/logs/analysis'),
    getExport: (params?: Record<string, unknown>) =>
      getBlob('/admin/logs/export', { params }),
  },
  disputes: {
    list: (params?: Record<string, unknown>) =>
      get<PageResponse<AdminDispute>>('/admin/disputes', { params }),
    stats: () => get<DisputeStats>('/admin/disputes/stats'),
    handleDispute: (disputeId: number | string, data: {
      result: string;
      action: 'CLOSED' | 'RESOLVED';
      processRemark: string;
    }) => post<AdminDispute>(`/admin/disputes/${disputeId}/handle`, data),
    batchApprove: (disputeIds: number[]) =>
      post<null>('/admin/disputes/batch/approve', { disputeIds }),
    batchClose: (disputeIds: number[]) =>
      post<null>('/admin/disputes/batch/close', { disputeIds }),
    export: (params?: Record<string, unknown>) =>
      getBlob('/admin/disputes/export', { params }),
  },
};

export default admin;
