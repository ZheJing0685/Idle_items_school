import { createPinia } from 'pinia';
import { useUserStore } from './user';
import { useItemStore } from './item';

const pinia = createPinia();

export {
  pinia,
  useUserStore,
  useItemStore,
  useUserStore as userStore,
  useItemStore as itemStore,
};

export default pinia;
