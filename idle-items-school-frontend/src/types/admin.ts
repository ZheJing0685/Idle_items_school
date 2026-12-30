import type { CategoryFeedback, ItemInfo, OrderInfo } from './api';
import type { DisputeItem } from './dispute';

export interface AdminCategory {
  id: number
  name: string
  parentId?: number | string | null
  parentName?: string
  level?: number
  icon?: string
  description?: string
  sort?: number
  status?: boolean | number
  itemCount?: number
  path?: string
  createdAt?: string
  updatedAt?: string
}

export interface CategoryStats {
  total: number
  active: number
  level1: number
  level2: number
}

export interface CategoryChangeLog {
  id: number
  categoryName: string
  action?: string
  details?: string
  operatorId?: number
  operationType?: string
  operatorName?: string
  detail?: string
  createdAt: string
}

export type AdminCategoryFeedback = CategoryFeedback & { type?: string }

export type AdminItem = Omit<ItemInfo, 'tags' | 'images' | 'deliveryMethod'> & {
  reviewMatches?: string[]
  itemCondition?: string
  deliveryMethod: string
  images?: string[] | string
  tags?: string
  isRecommended?: boolean
  sellerVerified?: boolean
  publishTime?: string
  rejectReason?: string
}

export type ItemReportStatus = 'PENDING' | 'TAKEN_DOWN' | 'DISMISSED';
export type ItemReportAction = 'TAKE_DOWN' | 'DISMISS';

export interface AdminItemReport {
  id: number;
  itemId: number;
  itemTitle: string;
  reporterId: number;
  reason: string;
  status: ItemReportStatus;
  createdAt: string;
  reviewerId?: number;
  reviewedAt?: string;
}

export interface AdminItemStats {
  total: number
  pending: number
  onSale: number
  sold: number
  todayNew?: number
}

export type AdminOrder = Omit<OrderInfo, 'itemImage'> & {
  itemCover?: string
  cancelReason?: string
  refundReason?: string
  refundTime?: string
  refundAmount?: number
}

export interface AdminOrderStats {
  total: number
  pendingPayment: number
  pendingShipment: number
  shipped: number
  refundRequested: number
  completed: number
  amount: number
  todayNew?: number
  totalAmount?: number
  todayAmount?: number
}

export interface AdminVerificationStats {
  total: number
  pending: number
  approved: number
  rejected: number
}

export interface AdminDispute extends DisputeItem {
  status?: string
  buyerName?: string
  sellerName?: string
  handleResult?: string
  handleRemark?: string
  processRemark?: string
}

export interface OrderTrendItem {
  date: string
  count: number
  amount: number
}

export interface DashboardData {
  totalOrders: number
  totalAmount: number
  pendingOrders: number
  completedOrders: number
  orderTrend: OrderTrendItem[]
  orderStatusDistribution: Record<string, number>
  recentOrders: Array<{
    id: number
    orderNo: string
    buyerName: string
    sellerName: string
    amount: number
    status: string
    createdAt: string
  }>
  todoItems?: Array<{
    id: number
    title: string
    description: string
    time: string
    count: number
    priority: string
    type: string
  }>
  recentActivities?: Array<{ id: number; type: string; text: string; time: string }>
}
