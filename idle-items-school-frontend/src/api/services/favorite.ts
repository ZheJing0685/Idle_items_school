import { get, post, del } from '../config/http';
import type { FavoriteInfo } from '../../types/api';

const favorite = {
  getFavorites: (page?: number, size?: number) =>
    get<{ content: FavoriteInfo[]; totalElements: number }>('/favorites', { params: { page, size } }),
  getStatuses: (itemIds: number[]) =>
    get<Record<number, boolean>>('/favorites/statuses', { params: { itemIds: itemIds.join(',') } }),
  addFavorite: (itemId: number | string) => post<Pick<FavoriteInfo, 'id' | 'userId' | 'itemId' | 'createdAt'>>(`/favorites/${itemId}`),
  removeFavorite: (itemId: number | string) => del<null>(`/favorites/${itemId}`),
  async checkFavorite(itemId: number | string) {
    const response = await get<boolean | { isFavorited: boolean }>(`/favorites/${itemId}/status`);
    const data = typeof response.data === 'boolean' ? { isFavorited: response.data } : response.data;
    return { ...response, data };
  },
};

export default favorite;
