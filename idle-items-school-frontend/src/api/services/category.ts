import { get, getBlob, post } from '../config/http';
import requestManager from '../../utils/network/requestManager';
import { API_PATHS } from '../config/paths';
import type { CategoryFeedback, CategoryInfo, PageResponse, SubmitFeedbackRequest } from '@/types/api';

const CACHE_EXPIRY = 5 * 60 * 1000;

const category = {
  getCategories: () =>
    requestManager.request(
      API_PATHS.CATEGORY.LIST,
      () => get<CategoryInfo[]>(API_PATHS.CATEGORY.LIST),
      {
        useCache: true,
        useMerge: true,
        cacheExpiry: CACHE_EXPIRY,
      },
    ),
  getCategoryTree: () =>
    requestManager.request(
      API_PATHS.CATEGORY.TREE,
      () => get<CategoryInfo[]>(API_PATHS.CATEGORY.TREE),
      { useMerge: true },
    ),
  searchCategories: (keyword: string) =>
    get<CategoryInfo[]>(API_PATHS.CATEGORY.SEARCH, { params: { keyword } }),
  /** 分类建议（关键词补全），委托给 searchCategories */
  suggestCategories: (keyword: string) =>
    get<CategoryInfo[]>(API_PATHS.CATEGORY.SEARCH, { params: { keyword } }),
  submitFeedback: (data: SubmitFeedbackRequest, images: File[] = []) => {
    if (!images.length) return post<null>(API_PATHS.CATEGORY.FEEDBACK, data);

    const body = new FormData();
    body.append('feedback', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    images.forEach((image, index) => {
      const extension = image.type === 'image/png' ? '.png' : '.jpg';
      body.append('images', image, 'screenshot-' + (index + 1) + extension);
    });
    return post<null>(API_PATHS.CATEGORY.FEEDBACK, body, { timeout: 60000 });
  },
  getFeedbackImage: (id: number, index: number) =>
    getBlob(API_PATHS.CATEGORY.FEEDBACK + '/' + id + '/images/' + index),
  getMyFeedbacks: (params?: Record<string, unknown>) =>
    get<PageResponse<CategoryFeedback> | CategoryFeedback[]>(API_PATHS.CATEGORY.MY_FEEDBACK, { params }),
};

export default category;
