import type { ItemSummary } from '@/types/api';

export function toSectionItem(item: ItemSummary) {
  return {
    id: item.id,
    title: item.title,
    price: item.price,
    condition: item.condition,
    city: item.location || item.city,
    originalPrice: item.originalPrice,
    coverImage: item.coverImage,
    categoryId: item.categoryId,
    category: item.categoryName?.toLowerCase() || 'other',
    categoryName: item.categoryName,
    sellerName: item.sellerNickname || '未知卖家',
    time: getTimeAgo(item.createdAt),
  };
}

export type ItemSectionItem = ReturnType<typeof toSectionItem>;

const COLOR_PALETTE = ['#dce8f7', '#f5edd6', '#d8f0e0', '#e8d8f0', '#f0e0d0', '#e0e8d8'];

/** 基于 categoryId 的确定性颜色选择（使用取模运算均匀分配） */
export function getCategoryColorById(categoryId: number): string {
  return COLOR_PALETTE[Math.abs(categoryId) % COLOR_PALETTE.length];
}

// 与初始化脚本的 ITEM_CONDITION 和 DELIVERY_METHOD 字典一致。
export const itemConditions = [
  { value: 'NEW', label: '全新' },
  { value: 'LIKE_NEW', label: '九成新' },
  { value: 'GOOD', label: '八成新' },
  { value: 'FAIR', label: '七成新' },
  { value: 'POOR', label: '六成新及以下' },
];

export const deliveryMethods = [
  { value: 'PICKUP', label: '自提' },
  { value: 'LOCAL_DELIVERY', label: '校内配送' },
];

export function getConditionText(condition: string): string {
  return itemConditions.find(option => option.value === condition)?.label || condition || '未知';
}

/** 获取交易方式文本 */
export function getDeliveryText(method: string | number): string {
  const legacy: Record<string, string> = {
    EXCHANGE: '交换',
    FREE: '免费送',
    HOME_DELIVERY: '上门',
    EXPRESS: '快递',
    MAIL: '邮寄',
  };
  return deliveryMethods.find(option => option.value === method)?.label || legacy[method] || String(method || '未指定');
}

/** 相对时间文本 */
export function getTimeAgo(dateStr: string): string {
  const timestamp = Date.parse(dateStr);
  if (!Number.isFinite(timestamp)) return '--';
  const diff = Date.now() - timestamp;
  if (diff < 60000) return '刚刚';
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  return `${days}天前`;
}
