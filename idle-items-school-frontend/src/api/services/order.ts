import { get, post } from '../config/http';
import type { CreateOrderRequest, PageResponse } from '../../types/api';
import type { OrderSummary } from '../../types/order';

type OrderPage = PageResponse<OrderSummary> & { total?: number };

const order = {
  createOrder: (data: CreateOrderRequest) => post<OrderSummary>('/orders', data),
  getBuyerOrders: (params?: Record<string, unknown>) =>
    get<OrderPage>('/orders', { params }),
  getSellerOrders: (params?: Record<string, unknown>) =>
    get<OrderPage>('/orders/seller', { params }),
  getOrder: (id: number | string) => get<OrderSummary>(`/orders/${id}`),
  payOrder: (id: number | string, paymentMethod: string = 'OFFLINE') =>
    post<OrderSummary>(`/orders/${id}/pay`, null, { params: { paymentMethod } }),
  cancelOrder: (id: number | string, reason: string = '用户主动取消') =>
    post<OrderSummary>(`/orders/${id}/cancel`, { reason }),
  shipOrder: (id: number | string) => post<OrderSummary>(`/orders/${id}/ship`),
  updateShippingInfo: (id: number | string, trackingNumber: string, shippingCompany: string) =>
    post<OrderSummary>(`/orders/${id}/shipping`, null, {
      params: { trackingNumber, shippingCompany },
    }),
  confirmReceive: (id: number | string) => post<OrderSummary>(`/orders/${id}/confirm-receive`),
  applyRefund: (id: number | string, data: { reason: string; description?: string; evidenceImages?: string[] }) =>
    post<OrderSummary>(`/orders/${id}/refund`, data),
};

export default order;
