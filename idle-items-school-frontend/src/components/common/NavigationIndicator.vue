<template>
  <span
    ref="indicator"
    class="navigation-indicator"
    :class="{
      'navigation-indicator--background': variant === 'background',
      'navigation-indicator--underline': variant === 'underline',
      'is-positioned': positioned,
      'is-animated': animated,
    }"
    :style="indicatorStyle"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from 'vue';

const props = withDefaults(defineProps<{
  selector: string;
  variant?: 'underline' | 'background';
}>(), { variant: 'underline' });

const indicator = ref<HTMLSpanElement>();
const indicatorStyle = ref<CSSProperties>({});
const positioned = ref(false);
const animated = ref(false);
let container: HTMLElement | undefined;
let resizeObserver: ResizeObserver | undefined;
let mutationObserver: MutationObserver | undefined;
let measureFrame = 0;
let animationFrame = 0;

function updateIndicator() {
  const marker = indicator.value;
  const active = container?.querySelector<HTMLElement>(props.selector);
  if (!container || !marker || !active || !active.getClientRects().length) {
    positioned.value = false;
    return;
  }

  const bounds = container.getBoundingClientRect();
  const target = active.getBoundingClientRect();
  const left = target.left - bounds.left + container.scrollLeft - container.clientLeft;
  if (props.variant === 'background') {
    const top = target.top - bounds.top + container.scrollTop - container.clientTop;
    indicatorStyle.value = {
      transform: `translate3d(${left}px, ${top}px, 0)`,
      width: `${target.width}px`,
      height: `${target.height}px`,
      borderRadius: getComputedStyle(active).borderRadius,
    };
  } else {
    indicatorStyle.value = {
      transform: `translate3d(${left + (target.width - marker.offsetWidth) / 2}px, 0, 0)`,
    };
  }
  positioned.value = true;
}

function scheduleUpdate() {
  cancelAnimationFrame(measureFrame);
  measureFrame = requestAnimationFrame(updateIndicator);
}

function observeItems() {
  const observer = resizeObserver;
  if (!container || !observer || !indicator.value) return;
  observer.disconnect();
  observer.observe(container);
  observer.observe(indicator.value);
  container.querySelectorAll('button, a, [role="tab"]').forEach(element => {
    observer.observe(element);
  });
}

watch(() => [props.selector, props.variant], scheduleUpdate, { flush: 'post' });

onMounted(async () => {
  container = indicator.value?.parentElement ?? undefined;
  if (!container) return;
  container.classList.add('navigation-indicator-container');
  if (getComputedStyle(container).position === 'static') {
    container.classList.add('navigation-indicator-container--static');
  }

  resizeObserver = new ResizeObserver(scheduleUpdate);
  observeItems();
  mutationObserver = new MutationObserver(mutations => {
    const changes = mutations.filter(mutation => !indicator.value?.contains(mutation.target));
    if (!changes.length) return;
    if (changes.some(mutation => mutation.type === 'childList')) observeItems();
    scheduleUpdate();
  });
  mutationObserver.observe(container, {
    attributes: true,
    attributeFilter: ['class', 'aria-current', 'aria-selected', 'aria-pressed', 'hidden'],
    characterData: true,
    childList: true,
    subtree: true,
  });
  container.addEventListener('scroll', scheduleUpdate, { passive: true });
  updateIndicator();
  await nextTick();
  if (!indicator.value) return;
  animationFrame = requestAnimationFrame(() => { animated.value = true; });
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
  cancelAnimationFrame(measureFrame);
  cancelAnimationFrame(animationFrame);
  container?.removeEventListener('scroll', scheduleUpdate);
  container?.classList.remove('navigation-indicator-container', 'navigation-indicator-container--static');
});
</script>

<style>
.navigation-indicator-container {
  isolation: isolate;
}
:where(.navigation-indicator-container--static) {
  position: relative;
}
</style>

<style scoped>
.navigation-indicator {
  position: absolute;
  left: 0;
  top: 0;
  z-index: -1;
  visibility: hidden;
  pointer-events: none;
}
.navigation-indicator.is-positioned {
  visibility: visible;
}
.navigation-indicator.is-animated {
  transition:
    transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
    width 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
    height 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
    border-radius 240ms ease;
}
.navigation-indicator--underline {
  top: auto;
  bottom: var(--navigation-indicator-bottom, -1px);
  width: var(--navigation-indicator-width, 32px);
  height: 3px;
  border-radius: 2px;
  background: var(--primary-color);
}
.navigation-indicator--background {
  background: var(--navigation-indicator-background, var(--accent-subtle));
}
@media (prefers-reduced-motion: reduce) {
  .navigation-indicator.is-animated {
    transition: none;
  }
}
</style>
