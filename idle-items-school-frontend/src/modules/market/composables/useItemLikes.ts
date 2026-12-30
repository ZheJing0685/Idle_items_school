import { computed, ref, watch } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '@/api';
import { useUserStore } from '@/store/user';

// 同一件商品可能同时出现在几个分区，或在写入完成前切换到详情页。
const useFavoriteStore = defineStore('market-favorites', () => {
  const user = useUserStore();
  const accountId = computed(() => user.isLoggedIn ? user.user?.id : undefined);
  const likedItems = ref(new Set<number>());
  const pendingItems = ref(new Set<number>());
  const knownItems = new Set<number>();

  watch(accountId, () => {
    likedItems.value.clear();
    pendingItems.value = new Set();
    knownItems.clear();
  }, { flush: 'sync' });

  function setStatus(id: number, liked: boolean) {
    knownItems.add(id);
    if (liked) likedItems.value.add(id);
    else likedItems.value.delete(id);
  }

  async function loadStatuses(ids: number[], single = false) {
    const pending = pendingItems.value;
    const requested = [...new Set(ids)].filter(id => !pending.has(id));
    if (!accountId.value || !requested.length) return;
    for (const id of requested) {
      pending.add(id);
      knownItems.delete(id);
    }
    try {
      if (single) {
        const id = requested[0];
        const { data } = await api.favorite.checkFavorite(id);
        if (pending === pendingItems.value) setStatus(id, data?.isFavorited === true);
      } else {
        const { data } = await api.favorite.getStatuses(requested);
        if (pending !== pendingItems.value) return;
        for (const id of requested) {
          if (typeof data?.[id] === 'boolean') setStatus(id, data[id]);
        }
      }
    } catch {
      // 网络错误由请求层提示。再次点击时先确认服务端状态。
    } finally {
      requested.forEach(id => pending.delete(id));
    }
  }

  async function toggle(id: number) {
    const pending = pendingItems.value;
    if (pending.has(id)) return;
    if (!knownItems.has(id)) await loadStatuses([id], true);
    if (pending !== pendingItems.value || !knownItems.has(id) || pending.has(id)) return;
    const removing = likedItems.value.has(id);
    pending.add(id);
    try {
      const response = removing ? await api.favorite.removeFavorite(id) : await api.favorite.addFavorite(id);
      if (pending !== pendingItems.value) return;
      if (response.code !== 200) {
        knownItems.delete(id);
        ElMessage.error(response.message || '收藏操作失败');
        return;
      }
      setStatus(id, !removing);
      ElMessage.success(removing ? '已取消收藏' : '收藏成功');
    } catch {
      if (pending === pendingItems.value) knownItems.delete(id);
    } finally {
      pending.delete(id);
    }
  }

  return { accountId, likedItems, pendingItems, loadStatuses, toggle };
});

export function useItemLikes(source: () => number[] | number | undefined) {
  const route = useRoute();
  const router = useRouter();
  const favorites = useFavoriteStore();
  const { accountId, likedItems, pendingItems } = storeToRefs(favorites);

  watch([accountId, source], ([userId, ids]) => {
    if (!userId || ids === undefined) return;
    if (Array.isArray(ids)) void favorites.loadStatuses(ids);
    else void favorites.loadStatuses([ids], true);
  }, { immediate: true });

  function toggleLike(id: number) {
    if (accountId.value) return favorites.toggle(id);
    localStorage.setItem('redirectPath', route.fullPath);
    ElMessage.warning('请先登录');
    void router.push('/login');
  }

  return { likedItems, pendingItems, toggleLike };
}
