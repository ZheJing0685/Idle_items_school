<template>
  <div class="items-page" :aria-busy="loading || initialLoading">
    <PageHeader title="我的发布" subtitle="您发布的物品会显示在这里，方便您管理">
      <template #action>
        <el-button type="primary" @click="$router.push('/publish')">
          <el-icon><Plus /></el-icon>
          发布新物品
        </el-button>
      </template>
    </PageHeader>

    <FilterTabs v-model="statusFilter" :tabs="filterTabs" @update:modelValue="handleStatusChange" />

    <!-- 加载状态 -->
    <div v-if="initialLoading" class="loading-grid">
      <div v-for="i in 6" :key="i" class="skeleton-card">
        <div class="skeleton-image"></div>
        <div class="skeleton-content">
          <div class="skeleton-title"></div>
          <div class="skeleton-price"></div>
          <div class="skeleton-meta"></div>
        </div>
      </div>
    </div>

    <!-- 错误提示 -->
    <el-alert v-else-if="error" :title="error" type="error" show-icon class="error-alert" />

    <!-- 空状态 -->
    <EmptyState v-else-if="items.length === 0" title="您还没有发布任何物品" description="发布闲置物品，让它们找到新主人">
      <template #action>
        <el-button type="primary" @click="$router.push('/publish')">去发布物品</el-button>
      </template>
    </EmptyState>

    <!-- 物品列表 -->
    <div v-else class="items-grid">
      <ItemCard
        v-for="item in items"
        :key="item.id"
        :id="item.id"
        :title="item.title"
        :price="item.price"
        :coverImage="item.coverImage"
        :status="item.status"
        :statusText="getStatusText(item.status)"
        :viewCount="item.viewCount"
        :time="formatDate(item.createdAt)"
        @click="goToItemDetail(item.id)"
      >
        <template #actions>
          <el-button size="small" @click.stop="goToItemDetail(item.id)">详细</el-button>
          <el-button size="small" :disabled="!canEdit(item)" @click.stop="editItem(item.id)">编辑</el-button>
          <el-button v-if="canToggleShelf(item)" size="small" @click.stop="toggleShelf(item)">
            {{ item.status === 'ON_SALE' ? '下架' : '上架' }}
          </el-button>
          <el-button v-if="canDelete(item)" size="small" type="danger" @click.stop="deleteItem(item.id)">删除</el-button>
        </template>
      </ItemCard>
    </div>

    <!-- 分页 -->
    <div v-if="!initialLoading && !error && items.length > 0" class="pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[12, 24, 36]"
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
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import api from '@/api';
import { useDictStore } from '@/store/dict';
import PageHeader from '@/components/common/PageHeader.vue';
import FilterTabs from '@/components/common/FilterTabs.vue';
import ItemCard from '../components/ItemCard.vue';
import type { ItemSummary } from '@/types/api';
import EmptyState from '@/components/common/EmptyState.vue';

const router = useRouter();
const dictStore = useDictStore();

const items = ref<ItemSummary[]>([]);
const loading = ref(false);
const initialLoading = ref(true);
let latestRequest = 0;
const error = ref('');
const currentPage = ref(1);
const pageSize = ref(12);
const total = ref(0);
const statusFilter = ref('');

const filterTabs = [
  { value: '', label: '全部' },
  { value: 'ON_SALE', label: '在售' },
  { value: 'SOLD', label: '已售出' },
  { value: 'PENDING', label: '审核中' },
  { value: 'OFF_SHELF', label: '已下架' }
];

const loadItems = async () => {
  const request = ++latestRequest;
  loading.value = true;
  error.value = '';
  try {
    const response = await api.user.getItems(
      statusFilter.value || undefined,
      currentPage.value,
      pageSize.value
    );
    if (request !== latestRequest) return;
    if (response.code === 200) {
      items.value = response.data.content || [];
      total.value = response.data.totalElements || 0;
    } else {
      error.value = response.message || '加载物品失败';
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

const editItem = (id: number | string) => {
  router.push(`/publish?edit=${id}`);
};

const deleteItem = async (id: number | string) => {
  try {
    await ElMessageBox.confirm('确定要删除这个物品吗？删除后无法恢复。', '删除确认', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    });
    const res = await api.item.deleteItem(id);
    if (res.code === 200) {
      items.value = items.value.filter((item) => item.id !== id);
      total.value--;
      ElMessage.success('删除成功');
    } else {
      ElMessage.error(res.message || '删除失败');
    }
  } catch (err: unknown) {
    const apiErr = err as { response?: { status?: number }; message?: string };
    if (apiErr.response?.status === 404) {
      ElMessage.error('删除失败，物品不存在');
    } else if (err !== 'cancel') {
      ElMessage.error('删除失败');
    }
  }
};

const toggleShelf = async (item: ItemSummary) => {
  try {
    const newStatus = item.status === 'ON_SALE' ? 'OFF_SHELF' : 'ON_SALE';
    const action = newStatus === 'ON_SALE' ? '上架' : '下架';
    await ElMessageBox.confirm(`确定要${action}这个物品吗？`, `${action}确认`, {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'info',
    });
    let response;
    if (newStatus === 'OFF_SHELF') {
      response = await api.item.offShelf(item.id);
    } else {
      response = await api.item.onShelf(item.id);
    }
    if (response.code === 200) {
      item.status = response.data?.status ?? newStatus;
      ElMessage.success(item.status === 'PENDING' ? '已提交人工审核' : action + '成功');
      if (statusFilter.value && statusFilter.value !== item.status) await loadItems();
    } else {
      ElMessage.error(response.message || `${action}失败`);
    }
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error('操作失败');
    }
  }
};

const goToItemDetail = (id: number | string) => {
  router.push(`/item/${id}`);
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
  return dictStore.getDictLabel('ITEM_STATUS', status);
};

const canEdit = (item: ItemSummary) => {
  return item.status !== 'SOLD';
};

const canToggleShelf = (item: ItemSummary) => {
  return ['ON_SALE', 'OFF_SHELF', 'DRAFT'].includes(item.status);
};

const canDelete = (item: ItemSummary) => {
  return item.status === 'PENDING' || item.status === 'OFF_SHELF';
};

const handleStatusChange = () => {
  currentPage.value = 1;
  loadItems();
};

const handleSizeChange = (size: number) => {
  pageSize.value = size;
  currentPage.value = 1;
  loadItems();
};

const handleCurrentChange = (page: number) => {
  currentPage.value = page;
  loadItems();
};

onMounted(async () => {
  await dictStore.preloadCommonDicts();
  loadItems();
});
</script>

<style scoped src="../styles/user-items.css"></style>
