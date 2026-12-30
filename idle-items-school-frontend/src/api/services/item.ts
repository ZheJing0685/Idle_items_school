import { get, post, put, del } from '../config/http';
import requestManager from '../../utils/network/requestManager';
import { API_PATHS } from '../config/paths';
import type { ItemInfo, ItemSummary, CreateItemRequest, UpdateItemRequest, PageResponse } from '../../types/api';

const CACHE_EXPIRY = {
  SHORT: 2 * 60 * 1000,
};

const item = {
  getItems: (params?: Record<string, unknown>) =>
    requestManager.request(
      API_PATHS.ITEM.LIST,
      () => get<PageResponse<ItemSummary>>(API_PATHS.ITEM.LIST, { params }),
      { useMerge: true, params },
    ),
  getHotItems: () =>
    requestManager.request(
      API_PATHS.ITEM.HOT,
      () => get<ItemSummary[]>(API_PATHS.ITEM.HOT),
      { useMerge: true },
    ),
  getRecommendedItems: () => get<ItemSummary[]>(API_PATHS.ITEM.RECOMMENDED),
  reportItem: (id: number, reason: string) => post<null>(API_PATHS.ITEM.REPORTS(id), { reason }),
  searchItems: (keyword: string, page?: number, size?: number, sortBy?: string) =>
    requestManager.request(
      API_PATHS.ITEM.SEARCH,
      () =>
        get<PageResponse<ItemSummary>>(API_PATHS.ITEM.SEARCH, {
          params: { keyword, page, size, sortBy },
        }),
      {
        useCache: true,
        useMerge: true,
        params: { keyword, page, size, sortBy },
        cacheExpiry: CACHE_EXPIRY.SHORT,
      },
    ),
  getItem: (id: number | string) =>
    requestManager.request(
      API_PATHS.ITEM.DETAIL(id),
      () => get<ItemInfo>(API_PATHS.ITEM.DETAIL(id)),
      { useMerge: true, params: { id } },
    ),
  createItem: (data: CreateItemRequest) => post<ItemInfo>(API_PATHS.ITEM.CREATE, data),
  updateItem: (id: number | string, data: UpdateItemRequest) => put<ItemInfo>(API_PATHS.ITEM.UPDATE(id), data),
  offShelf: (id: number | string) => post<ItemInfo>(API_PATHS.ITEM.OFF_SHELF(id)),
  onShelf: (id: number | string) => post<ItemInfo>(API_PATHS.ITEM.ON_SHELF(id)),
  uploadImage: (data: FormData) => post<{ url: string }>(API_PATHS.ITEM.UPLOAD, data),
  uploadChunk: (data: FormData) => post<{ uploaded: boolean }>(API_PATHS.ITEM.UPLOAD_CHUNK, data),
  completeUpload: (data: { fileHash: string; uploadId: string; fileName: string; totalChunks: number }) =>
    post<{ url: string }>(API_PATHS.ITEM.UPLOAD_COMPLETE, data),
  checkUploadedChunks: (fileHash: string, uploadId: string) =>
    get<{ uploadedChunks: number[] }>(API_PATHS.ITEM.UPLOAD_CHECK, {
      params: { fileHash, uploadId },
    }),
  getRelatedItems: (id: number | string) =>
    requestManager.request(
      API_PATHS.ITEM.RELATED(id),
      () => get<{ similarItems: ItemSummary[]; sellerItems: ItemSummary[] }>(API_PATHS.ITEM.RELATED(id)),
      { useMerge: true, params: { id } },
    ),
  getItemOrders: (id: number | string) => get<unknown[]>(API_PATHS.ITEM.ORDERS(id)),
  getItemActiveOrders: (id: number | string) => get<unknown[]>(API_PATHS.ITEM.ACTIVE_ORDERS(id)),
  deleteItem: (id: number | string) => del<null>(API_PATHS.ITEM.DETAIL(id)),
};

export default item;
