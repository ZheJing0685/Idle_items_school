import { createRouter, createWebHistory } from 'vue-router';
import { installNavigationGuards } from './guards';
import { routes } from './routes';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL || '/'),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  },
});

installNavigationGuards(router);

export default router;
