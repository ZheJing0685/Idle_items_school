<template>
  <Transition
    :css="false"
    mode="in-out"
    @before-enter="preparePage"
    @enter="showWhenReady"
    @enter-cancelled="cancelPage"
  >
    <slot />
  </Transition>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount } from 'vue';

// 保留上一页的可见内容，等目标页首屏数据就绪后再交接。
const pendingPages = new Map<Element, () => void>();

function preparePage(element: Element) {
  element.setAttribute('data-route-pending', '');
}

async function showWhenReady(element: Element, done: () => void) {
  const parent = element.parentElement;
  const previous = element.previousElementSibling;
  if (parent && getComputedStyle(parent).position === 'static') {
    parent.classList.add('route-content-host');
  }
  const previousInert = previous?.hasAttribute('inert') ?? false;
  previous?.setAttribute('inert', '');

  const observer = new MutationObserver(checkReady);
  function cleanup() {
    observer.disconnect();
    pendingPages.delete(element);
    element.removeAttribute('data-route-pending');
    if (!previousInert) previous?.removeAttribute('inert');
  }
  function checkReady() {
    if (element.matches('[aria-busy="true"]') || element.querySelector('[aria-busy="true"]')) return;
    cleanup();
    done();
  }
  pendingPages.set(element, cleanup);
  observer.observe(element, {
    attributes: true,
    attributeFilter: ['aria-busy'],
    childList: true,
    subtree: true,
  });
  await nextTick();
  if (pendingPages.has(element)) checkReady();
}

function cancelPage(element: Element) {
  pendingPages.get(element)?.();
}

onBeforeUnmount(() => {
  for (const cleanup of pendingPages.values()) cleanup();
});
</script>

<style>
:where(.route-content-host) {
  position: relative;
}
[data-route-pending] {
  position: absolute !important;
  top: 0;
  left: 0;
  width: 100%;
  height: 0 !important;
  min-height: 0 !important;
  max-height: 0 !important;
  overflow: hidden !important;
  pointer-events: none;
}
[data-route-pending],
[data-route-pending] * {
  visibility: hidden !important;
}
</style>
