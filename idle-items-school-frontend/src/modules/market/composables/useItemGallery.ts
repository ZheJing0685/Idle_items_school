import { computed, nextTick, onBeforeUnmount, ref, type Ref } from 'vue';
import type { ItemInfo } from '@/types/api';

// 兼容历史接口返回的 JSON 字符串和当前图片数组。
function imageUrls(images: unknown): string[] {
  if (typeof images === 'string') {
    try {
      images = JSON.parse(images);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(images)) return [];
  return images.filter(url => typeof url === 'string' && url.length > 0);
}

export function getItemImageUrls(item: Pick<ItemInfo, 'images' | 'coverImage'>) {
  const urls = imageUrls(item.images);
  if (item.coverImage) urls.unshift(item.coverImage);
  return [...new Set(urls)];
}

export function useItemGallery(item: Readonly<Ref<ItemInfo | null>>) {
  const currentThumb = ref(0);
  const showLightbox = ref(false);
  const closeBtnRef = ref<HTMLButtonElement | null>(null);
  let previousOverflow = '';

  const allImages = computed(() => item.value ? getItemImageUrls(item.value) : []);
  const currentImage = computed(() => allImages.value[currentThumb.value] || '');

  function openLightbox() {
    if (!allImages.value.length || showLightbox.value) return;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    showLightbox.value = true;
    nextTick(() => closeBtnRef.value?.focus());
  }

  function closeLightbox() {
    if (!showLightbox.value) return;
    showLightbox.value = false;
    document.body.style.overflow = previousOverflow;
  }

  function prevImage() {
    const count = allImages.value.length;
    if (count) currentThumb.value = (currentThumb.value + count - 1) % count;
  }

  function nextImage() {
    const count = allImages.value.length;
    if (count) currentThumb.value = (currentThumb.value + 1) % count;
  }

  onBeforeUnmount(closeLightbox);

  return {
    allImages, currentThumb, currentImage, showLightbox, closeBtnRef,
    openLightbox, closeLightbox, prevImage, nextImage,
  };
}
