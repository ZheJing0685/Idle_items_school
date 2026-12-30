<template>
  <nav class="categories" aria-label="商品分类">
    <div class="container">
      <!-- 骨架屏 -->
      <div
        class="category-row"
        v-if="!categoryStore.loaded && !categoryStore.error"
        aria-live="polite"
        role="status"
      >
        <div v-for="n in 8" :key="n" class="category-chip-skeleton">
          <div class="skeleton-icon skeleton-shimmer" />
          <div class="skeleton-label skeleton-shimmer" />
        </div>
      </div>
      <!-- 错误 & 降级 -->
      <div
        class="category-row category-row-error"
        v-if="categoryStore.error && !categoryStore.loaded"
      >
        <button
          type="button"
          class="category-chip active"
          @click="selectCategory('all')"
        >
          <span class="category-chip-icon"><LayoutGrid /></span>
          <span class="category-chip-label">全部</span>
        </button>
        <button class="category-retry-btn" @click="emit('retry')">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M1 4v6h6M23 20v-6h-6" />
            <path
              d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"
            />
          </svg>
          加载失败，重试
        </button>
      </div>
      <!-- 点击分类查看全部商品，悬停或点击箭头展开二级分类 -->
      <div
        class="category-row"
        v-else-if="categoryStore.loaded"
        @scroll="closePopover"
      >
        <div
          v-for="category in displayCategories"
          :key="'chip-' + category.id"
          class="category-chip-wrapper"
          :class="{
            'has-subcategories':
              category.id !== 'all' && getSubCategories(category.id).length > 0,
          }"
          :data-chip-id="category.id"
          @pointerenter="
            $event.pointerType === 'mouse' && onPopoverEnter(category.id)
          "
          @pointerleave="$event.pointerType === 'mouse' && onPopoverLeave()"
        >
          <button
            :id="'category-trigger-' + category.id"
            type="button"
            class="category-chip"
            :class="{
              active: activeCategory === category.id,
              expanded: openPopoverId === category.id,
            }"
            :aria-label="'筛选分类：' + category.displayName"
            :title="
              category.id === 'all'
                ? '查看全部商品'
                : '查看' + category.name + '全部商品'
            "
            :aria-pressed="activeCategory === category.id"
            @click="selectCategory(category.id)"
            @keydown.down.prevent="focusSubCategory(category.id)"
            @keydown.up.prevent="focusSubCategory(category.id, true)"
            @keydown.esc.prevent="closePopoverAndFocus"
          >
            <span class="category-chip-icon">
              <CategoryIcon :name="category.name" />
            </span>
            <span class="category-chip-label">{{ category.displayName }}</span>
          </button>
          <button
            v-if="category.id !== 'all' && getSubCategories(category.id).length"
            :id="'category-expand-' + category.id"
            type="button"
            class="category-expand"
            :class="{ expanded: openPopoverId === category.id }"
            :aria-label="
              (openPopoverId === category.id ? '收起' : '展开') +
              category.name +
              '子分类'
            "
            :aria-expanded="openPopoverId === category.id"
            aria-haspopup="menu"
            :aria-controls="
              openPopoverId === category.id
                ? 'category-menu-' + category.id
                : undefined
            "
            @click="toggleSubCategories(category.id)"
            @keydown.down.prevent="focusSubCategory(category.id)"
            @keydown.up.prevent="focusSubCategory(category.id, true)"
            @keydown.esc.prevent="closePopoverAndFocus"
          >
            <ChevronDown
              class="category-chevron"
              :size="13"
              aria-hidden="true"
            />
          </button>
          <!-- 二级分类浮层 (Teleport 到 body 避免被 overflow 裁剪) -->
          <Teleport to="body">
            <div
              v-if="
                openPopoverId === category.id &&
                category.id !== 'all' &&
                getSubCategories(category.id).length > 0
              "
              ref="popoverRef"
              :id="'category-menu-' + category.id"
              class="subcategory-popover"
              role="menu"
              :style="popoverStyle"
              :aria-label="category.name + '的子分类'"
              @pointerenter="
                $event.pointerType === 'mouse' && onPopoverEnter(category.id)
              "
              @pointerleave="$event.pointerType === 'mouse' && onPopoverLeave()"
              @keydown="handlePopoverKeydown"
            >
              <div class="popover-heading">
                <span class="popover-category">
                  <CategoryIcon :name="category.name" />
                  <strong>{{ category.name }}</strong>
                </span>
                <button
                  type="button"
                  role="menuitem"
                  class="popover-browse"
                  :aria-label="'查看全部' + category.name"
                  @click="selectCategory(category.id)"
                >
                  查看全部 <ArrowUpRight :size="14" aria-hidden="true" />
                </button>
              </div>
              <div class="popover-options">
                <button
                  v-for="sub in getSubCategories(category.id)"
                  :key="sub.id"
                  type="button"
                  class="popover-chip"
                  :class="{ selected: activeSubCategory === sub.id }"
                  :aria-current="
                    activeSubCategory === sub.id ? 'page' : undefined
                  "
                  role="menuitem"
                  :aria-label="'子分类：' + sub.name"
                  @click.stop="selectSubCategory(sub.id, category.id)"
                >
                  <span class="popover-chip-icon"
                    ><CategoryIcon :name="sub.name"
                  /></span>
                  <span class="popover-chip-label">{{ sub.name }}</span>
                </button>
              </div>
            </div>
          </Teleport>
        </div>
        <NavigationIndicator
          selector=".category-chip.active"
          variant="background"
        />
      </div>
    </div>
  </nav>
</template>
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, toRefs } from 'vue';
import { ArrowUpRight, ChevronDown, LayoutGrid } from 'lucide-vue-next';
import { useCategoryStore } from '@/store/category';
import { useMobileViewport } from '@/composables/useMobileViewport';
import CategoryIcon from './CategoryIcon.vue';
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';

const props = withDefaults(
  defineProps<{
    activeCategory?: number | 'all';
    activeSubCategory?: number | null;
  }>(),
  { activeCategory: 'all', activeSubCategory: null }
);
const emit = defineEmits<{
  select: [id: number | 'all'];
  'select-subcategory': [id: number, parentId: number];
  retry: [];
}>();
const { activeCategory, activeSubCategory } = toRefs(props);
const categoryStore = useCategoryStore();
const isMobile = useMobileViewport();

/** 用于展示的一级分类列表 */
const displayCategories = computed(() => {
  const allEntry = {
    id: 'all' as const,
    name: '全部分类',
    displayName: '全部分类',
  };
  const selectedSubCategory = categoryStore.flatCategories.find(
    (category) =>
      category.id === activeSubCategory.value &&
      category.parentId === activeCategory.value
  );
  const apiCategories = categoryStore.categories
    .filter((c) => c.parentId == null)
    .map((c) => ({
      id: c.id as number,
      name: c.name,
      displayName:
        c.id === activeCategory.value
          ? (selectedSubCategory?.name ?? c.name)
          : c.name,
      icon: c.icon || categoryStore.getCategoryIcon(c.name),
    }));
  return [allEntry, ...apiCategories];
});

const openPopoverId = ref<number | 'all' | null>(null);
const popoverRef = ref<HTMLElement[]>([]);
const popoverStyle = ref<Record<string, string>>({});
let popoverTimer: ReturnType<typeof setTimeout> | null = null;

function closePopover() {
  if (popoverTimer) clearTimeout(popoverTimer);
  popoverTimer = null;
  openPopoverId.value = null;
}

function closePopoverAndFocus() {
  const id = openPopoverId.value;
  closePopover();
  if (id !== null) document.getElementById('category-trigger-' + id)?.focus();
}

async function focusSubCategory(id: number | 'all', last = false) {
  if (id === 'all' || !getSubCategories(id).length) return;
  onPopoverEnter(id);
  await nextTick();
  const entries =
    popoverRef.value[0]?.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]'
    );
  entries?.[last ? entries.length - 1 : 0]?.focus();
}

function handlePopoverKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closePopoverAndFocus();
    return;
  }
  if (event.key === 'Tab') {
    closePopoverAndFocus();
    if (event.shiftKey) event.preventDefault();
    return;
  }
  const offsets: Record<string, number> = {
    ArrowDown: 1,
    ArrowUp: -1,
    ArrowRight: 1,
    ArrowLeft: -1,
  };
  if (!(event.key in offsets) && event.key !== 'Home' && event.key !== 'End')
    return;
  event.preventDefault();
  const menu = event.currentTarget as HTMLElement;
  const entries = Array.from(
    menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
  );
  const index = entries.indexOf(document.activeElement as HTMLButtonElement);
  let next =
    (index + (offsets[event.key] ?? 0) + entries.length) % entries.length;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = entries.length - 1;
  entries[next]?.focus();
}

function handleCategoryEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || openPopoverId.value === null) return;
  if (popoverRef.value[0]?.contains(document.activeElement))
    closePopoverAndFocus();
  else closePopover();
}

function closeOutsideCategory(event: PointerEvent) {
  if (
    event.target instanceof Element &&
    !event.target.closest('.category-chip-wrapper, .subcategory-popover')
  ) {
    closePopover();
  }
}

function onPopoverEnter(id: number | 'all') {
  if (popoverTimer) {
    clearTimeout(popoverTimer);
    popoverTimer = null;
  }
  openPopoverId.value = id;
  // 计算浮层位置：teleport 到 body 后需要 fixed 定位
  nextTick(() => {
    const chip = document.querySelector(`[data-chip-id="${id}"]`);
    const menu = popoverRef.value[0];
    if (!chip || !menu || openPopoverId.value !== id) return;
    const rect = chip.getBoundingClientRect();
    const navigationRect =
      chip.closest('.category-row')?.getBoundingClientRect() || rect;
    const left = Math.max(
      16,
      Math.min(
        isMobile.value ? (window.innerWidth - menu.offsetWidth) / 2 : rect.left,
        window.innerWidth - menu.offsetWidth - 16
      )
    );
    const headerBottom =
      document.querySelector('.mobile-header')?.getBoundingClientRect()
        .bottom ||
      document.querySelector('.top-nav')?.getBoundingClientRect().bottom ||
      0;
    const navTop =
      document.querySelector('.bottom-bar')?.getBoundingClientRect().top ||
      window.innerHeight;
    const roomAbove = navigationRect.top - headerBottom - 16;
    const roomBelow = navTop - navigationRect.bottom - 16;
    const naturalHeight = Math.min(menu.scrollHeight + 2, 440);
    const above = roomBelow < naturalHeight && roomAbove > roomBelow;
    const space = above ? roomAbove : roomBelow;
    const available = Math.max(
      64,
      space >= 132 ? space : navTop - headerBottom - 16
    );
    const height = Math.min(naturalHeight, available);
    const preferredTop = above
      ? navigationRect.top - height - 8
      : navigationRect.bottom + 8;
    popoverStyle.value = {
      top:
        Math.max(
          headerBottom + 8,
          Math.min(preferredTop, navTop - height - 8)
        ) + 'px',
      '--menu-height': available + 'px',
      left: left + 'px',
    };
  });
}

function onPopoverLeave() {
  if (popoverTimer) clearTimeout(popoverTimer);
  popoverTimer = setTimeout(() => {
    openPopoverId.value = null;
  }, 200);
}

/** 获取指定一级分类下的子分类列表 */
function getSubCategories(id: number) {
  const node = categoryStore.categoryTree.find((c) => c.id === id);
  if (!node?.children?.length) return [];
  return node.children.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon || categoryStore.getCategoryIcon(c.name),
  }));
}

function toggleSubCategories(id: number | 'all') {
  if (openPopoverId.value === id) {
    closePopover();
  } else {
    onPopoverEnter(id);
  }
}

function selectCategory(id: number | 'all') {
  closePopover();
  emit('select', id);
}
function selectSubCategory(id: number, parentId: number) {
  closePopover();
  emit('select-subcategory', id, parentId);
}

onMounted(() => {
  document.addEventListener('pointerdown', closeOutsideCategory);
  document.addEventListener('keydown', handleCategoryEscape);
  window.addEventListener('scroll', closePopover);
  window.addEventListener('resize', closePopover);
});
onUnmounted(() => {
  closePopover();
  document.removeEventListener('pointerdown', closeOutsideCategory);
  document.removeEventListener('keydown', handleCategoryEscape);
  window.removeEventListener('scroll', closePopover);
  window.removeEventListener('resize', closePopover);
});
</script>
<style scoped src="../styles/category-navigation.css"></style>
