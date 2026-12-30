<template>
  <section v-for="group in groups" :key="group.path" class="preview">
    <header>
      <h2>{{ group.title }}</h2>
      <router-link :to="group.path"
        >查看全部 <ChevronRight :size="16"
      /></router-link>
    </header>
    <p v-if="loading" role="status">加载中…</p>
    <p v-else-if="group.error" role="alert">加载失败，请进入列表重试</p>
    <div v-else-if="group.items.length" class="shelf">
      <router-link
        v-for="item in group.items"
        :key="item.id"
        :to="'/item/' + item.id"
      >
        <img
          v-if="item.coverImage"
          :src="item.coverImage"
          :alt="item.title"
          loading="lazy"
        />
        <div v-else class="photo"><ImageIcon /></div>
        <strong>{{ item.title }}</strong
        ><b>¥{{ item.price }}</b>
        <small v-if="labels[item.status]">{{ labels[item.status] }}</small>
      </router-link>
    </div>
    <p v-else>暂无记录</p>
  </section>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ChevronRight, Image as ImageIcon } from 'lucide-vue-next';
import api from '@/api';
import type { ItemSummary } from '@/types/api';
type Entry = Pick<ItemSummary, 'title' | 'price' | 'coverImage' | 'status'> & {
  id: string | number;
};
const labels: Record<string, string> = {
  PENDING: '待审核',
  SOLD: '已售出',
  REJECTED: '已驳回',
  ON_SALE: '在售',
  OFF_SHELF: '已下架',
  DRAFT: '草稿',
};
const groups = ref([
  {
    title: '我的发布',
    path: '/user/items',
    items: [] as Entry[],
    error: false,
  },
  {
    title: '我的收藏',
    path: '/user/favorites',
    items: [] as Entry[],
    error: false,
  },
]);
const loading = ref(true);
onMounted(async () => {
  const [items, favorites] = await Promise.allSettled([
    api.user.getItems(undefined, 1, 3),
    api.favorite.getFavorites(1, 5),
  ]);
  if (items.status === 'fulfilled' && items.value.code === 200)
    groups.value[0].items = items.value.data.content;
  else groups.value[0].error = true;
  if (favorites.status === 'fulfilled' && favorites.value.code === 200)
    groups.value[1].items = favorites.value.data.content.map(
      (entry) => entry.item ?? { ...entry, id: entry.itemId }
    );
  else groups.value[1].error = true;
  loading.value = false;
});
</script>
<style scoped>
.preview {
  margin-block: 24px;
}
.preview header,
.preview header a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.preview header {
  margin-bottom: 14px;
}
.preview h2 {
  font-size: 20px;
}
.preview header a,
.preview p {
  font-size: 14px;
  color: var(--text-muted);
}
.shelf {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}
.shelf a {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
  background: var(--bg-surface);
  color: inherit;
  padding-bottom: 12px;
}
.shelf img,
.photo {
  width: 100%;
  aspect-ratio: 1.3;
  object-fit: cover;
  display: grid;
  place-items: center;
  background: var(--bg-muted);
}
.shelf strong,
.shelf b {
  display: block;
  padding: 6px 12px 0;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.shelf b {
  color: var(--price-color);
  font-size: 18px;
}
.shelf small {
  position: absolute;
  left: 10px;
  top: 10px;
  background: var(--bg-surface);
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 12px;
}
@media (max-width: 1199px) {
  .shelf {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .shelf {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .preview:first-of-type .shelf {
    grid-template-columns: 1fr;
  }
  .preview:first-of-type .shelf a {
    padding: 10px;
  }
  .preview:first-of-type .shelf :is(img, .photo) {
    float: left;
    width: 64px;
    height: 64px;
    border-radius: 8px;
    margin-right: 8px;
  }
  .preview:first-of-type .shelf small {
    position: static;
    float: right;
    margin-top: -24px;
    background: var(--accent-subtle);
  }
}
</style>
