import {
  OrderStatus,
  getOrderStatusOptions,
  getOrderStatusText,
  normalizeOrder,
  type OrderLike,
  type SelectOption,
} from '@/utils/business/orderFlow';

export { getOrderStatusText as getAdminOrderStatusText, normalizeOrder as normalizeAdminOrder };

export interface AdminAction {
  key: string
  label: string
  tone: 'primary' | 'danger' | 'warning'
}

interface AdminOrder extends OrderLike {
  paymentTime?: string
  shipTime?: string
  completeTime?: string
  refundTime?: string
}

export const ADMIN_ORDER_PAYMENT_OPTIONS: SelectOption[] = [
  { label: '线上支付', value: 'ONLINE' },
  { label: '线下支付', value: 'OFFLINE' },
  { label: '微信支付', value: 'WECHAT' },
  { label: '支付宝', value: 'ALIPAY' },
];

export const ADMIN_ORDER_STATUS_OPTIONS = getOrderStatusOptions();

export const canAdminApproveRefund = (status: string): boolean => {
  return status === OrderStatus.REFUND_REQUESTED;
};

export const getAdminOrderStatusTime = (order: AdminOrder | null): string => {
  if (!order) return '';
  const statusTimes: Record<string, string | undefined> = {
    [OrderStatus.PENDING_PAYMENT]: order.createdAt,
    [OrderStatus.PENDING_SHIPMENT]: order.paymentTime,
    [OrderStatus.SHIPPED]: order.shipTime,
    [OrderStatus.COMPLETED]: order.completeTime,
    [OrderStatus.CANCELLED]: order.createdAt,
    [OrderStatus.REFUND_REQUESTED]: order.createdAt,
    [OrderStatus.REFUNDED]: order.refundTime,
  };
  return statusTimes[order.orderStatus || ''] || order.createdAt || '';
};

export const getAdminPaymentText = (paymentMethod?: string): string => {
  const option = ADMIN_ORDER_PAYMENT_OPTIONS.find(item => item.value === paymentMethod);
  return option?.label || '未知支付方式';
};

export const canAdminCancelOrder = (status: string): boolean => {
  return ([OrderStatus.PENDING_PAYMENT, OrderStatus.PENDING_SHIPMENT, OrderStatus.SHIPPED] as string[]).includes(status);
};

export const getAdminOrderActions = (order: string | OrderLike): AdminAction[] => {
  const status = typeof order === 'string' ? order : order.orderStatus || '';
  const actions: AdminAction[] = [];
  actions.push({ key: 'view', label: '查看详情', tone: 'primary' });

  if (canAdminCancelOrder(status)) {
    actions.push({ key: 'cancel', label: '取消订单', tone: 'danger' });
  }

  if (canAdminApproveRefund(status)) {
    actions.push({ key: 'approveRefund', label: '处理退款', tone: 'warning' });
  }

  return actions;
};

export const getAdminOrderStatusClass = (status: string): string => {
  const classes: Record<string, string> = {
    [OrderStatus.PENDING_PAYMENT]: 'admin-status-pending',
    [OrderStatus.PENDING_SHIPMENT]: 'admin-status-processing',
    [OrderStatus.SHIPPED]: 'admin-status-shipped',
    [OrderStatus.COMPLETED]: 'admin-status-completed',
    [OrderStatus.CANCELLED]: 'admin-status-cancelled',
    [OrderStatus.REFUND_REQUESTED]: 'admin-status-refunding',
    [OrderStatus.REFUNDED]: 'admin-status-refunded',
  };
  return classes[status] || 'admin-status-unknown';
};
