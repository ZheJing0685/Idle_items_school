import { get, post } from '../config/http';
import type { PageResponse } from '@/types/api';
import type { CanDisputeResult, DisputeItem } from '@/types/dispute';

interface DisputeListParams {
  page?: number
  size?: number
  status?: string
  [key: string]: unknown
}

const dispute = {
  list: (params?: DisputeListParams) =>
    get<PageResponse<DisputeItem>>('/disputes', { params }),
  get: (id: number | string) =>
    get<DisputeItem>(`/disputes/${id}`),
  getByOrder: (orderId: number | string) =>
    get<DisputeItem | null>(`/disputes/orders/${orderId}/dispute`),
  canDispute: (orderId: number | string) =>
    get<CanDisputeResult>(`/disputes/orders/${orderId}/can-dispute`),
  create: (data: Record<string, unknown>) =>
    post<unknown>('/disputes', data),
  reply: (id: number | string, data: Record<string, unknown>) =>
    post<unknown>(`/disputes/${id}/reply`, data),
  satisfaction: (id: number | string, data: Record<string, unknown>) =>
    post<unknown>(`/disputes/${id}/satisfaction`, data),
};

export default dispute;
