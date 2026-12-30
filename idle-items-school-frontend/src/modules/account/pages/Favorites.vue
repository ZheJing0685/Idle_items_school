<template>
  <div class="favorites-page" :aria-busy="loading || initialLoading">
    <PageHeader title="我的收藏" subtitle="收藏的物品会显示在这里，方便您随时查看" />

    <!-- 加载状态 -->
    <div v-if="initialLoading" class="loading-grid">
      <div v-for="i in 6" :key="i" class="skeleton-card">
        <div class="skeleton-image"></div>
        <div class="skeleton-content">
          <div class="skeleton-title"></div>
          <div class="skeleton-price"></div>
        </div>
      </div>
    </div>

    <!-- 错误提示 -->
    <el-alert v-else-if="error" :title="error" type="error" show-icon class="error-alert" />

    <!-- 空状态 -->
    <EmptyState v-else-if="favorites.length === 0" title="您还没有收藏任何物品" description="浏览物品时点击收藏，感兴趣的物品会显示在这里">
      <template #action>
        <el-button type="primary" @click="$router.push('/')">去浏览物品</el-button>
      </template>
    </EmptyState>

    <!-- 收藏列表 -->
    <div v-else class="favorites-grid">
      <ItemCard
        v-for="item in favorites"
        :key="item.id"
        :id="item.itemId"
        :title="item.title"
        :price="item.price"
        :coverImage="item.coverImage"
        :status="item.status"
        :statusText="getStatusText(item.status)"
        :time="formatDate(item.createdAt)"
        @click="goToItemDetail(item.itemId)"
      >
        <template #actions>
          <el-button type="primary" size="small" @click.stop="goToItemDetail(item.itemId)">查看详情</el-button>
          <el-button type="danger" size="small" :loading="removing.has(String(item.itemId))"
                     @click.stop="removeFavorite(item.itemId)">取消收藏</el-button>
        </template>
      </ItemCard>
    </div>

    <!-- 分页 -->
    <div v-if="!initialLoading && !error && favorites.length > 0" class="pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[12, 24, 36]"
        :disabled="removing.size > 0"
        layout="total, sizes, prev, pager, next, jumper"
        :total="total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '@/api';
import type { FavoriteInfo } from '@/types/api';
import { useDictStore } from '@/store/dict';
import PageHeader from '@/components/common/PageHeader.vue';
import ItemCard from '../components/ItemCard.vue';
import EmptyState from '@/components/common/EmptyState.vue';

const router = useRouter();
const dictStore = useDictStore();

const favorites = ref<FavoriteInfo[]>([]);
const loading = ref(false);
const initialLoading = ref(true);
const error = ref('');
const currentPage = ref(1);
const pageSize = ref(12);
const total = ref(0);
const removing = ref(new Set<string>());
let latestRequest = 0;

const loadFavorites = async () => {
  const request = ++latestRequest;
  loading.value = true;
  error.value = '';
  try {
    const response = await api.favorite.getFavorites(
      currentPage.value,
      pageSize.value
    );
    if (request !== latestRequest) return;
    if (response.code === 200) {
      favorites.value = response.data.content || [];
      total.value = response.data.totalElements || 0;
      const lastPage = Math.max(1, Math.ceil(total.value / pageSize.value));
      if (currentPage.value > lastPage) {
        currentPage.value = lastPage;
        await loadFavorites();
      }
    } else {
      error.value = response.message || '加载收藏失败';
    }
  } catch {
    if (request === latestRequest) error.value = '网络错误，请稍后重试';
  } finally {
    if (request === latestRequest) {
      loading.value = false;
      initialLoading.value = false;
    }
  }
};

const removeFavorite = async (itemId: string | number) => {
  const key = String(itemId);
  if (removing.value.has(key)) return;
  removing.value.add(key);
  try {
    const response = await api.favorite.removeFavorite(itemId);
    if (response.code === 200) {
      favorites.value = favorites.value.filter(fav => String(fav.itemId) !== key);
      total.value = Math.max(0, total.value - 1);
      ElMessage.success('取消收藏成功');
    } else {
      ElMessage.error(response.message || '取消收藏失败');
    }
  } catch {
    ElMessage.error('网络错误，请稍后重试');
  } finally {
    removing.value.delete(key);
    if (!removing.value.size && total.value > favorites.value.length) {
      currentPage.value = Math.min(currentPage.value, Math.ceil(total.value / pageSize.value));
      await loadFavorites();
    }
  }
};

const goToItemDetail = (itemId: string | number) => {
  router.push(`/item/${itemId}`);
};

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

const getStatusText = (status: string) => {
  return dictStore.getDictLabel('ITEM_STATUS', status) || status;
};

const handleSizeChange = (size: number) => {
  pageSize.value = size;
  currentPage.value = 1;
  loadFavorites();
};

const handleCurrentChange = (page: number) => {
  currentPage.value = page;
  loadFavorites();
};

onMounted(async () => {
  await dictStore.preloadCommonDicts();
  loadFavorites();
});
</script>

<style scoped src="../styles/user-favorites.css"></style>
