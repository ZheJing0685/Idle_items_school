import { onScopeDispose, ref } from 'vue';

export function useMobileViewport() {
  const query = window.matchMedia('(max-width: 767px)');
  const isMobile = ref(query.matches);

  function update(event: MediaQueryListEvent) {
    isMobile.value = event.matches;
  }

  query.addEventListener('change', update);
  onScopeDispose(() => query.removeEventListener('change', update));
  return isMobile;
}
