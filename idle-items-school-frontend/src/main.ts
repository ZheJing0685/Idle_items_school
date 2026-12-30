import { createApp } from 'vue';
// 这两个服务由脚本直接调用，模板组件的样式由 ElementPlusResolver 按需引入。
import 'element-plus/es/components/message/style/css';
import 'element-plus/es/components/message-box/style/css';
import 'cropperjs/dist/cropper.min.css';
import './styles/element-theme.css';
import './styles/components/button.css';
import './styles/components/form.css';
import router from './router';
import pinia, { useUserStore } from './store';
import i18n from './locale';
import './style.css';
import './styles/dark-mode.css';
import './styles/campus.css';
import App from './App.vue';
import ErrorHandler, { setupGlobalErrorHandler } from '@/utils/error/errorHandler';
import { setUnauthorizedHandler } from '@/api/config/axios';
import CategorySearch from './components/common/CategorySearch.vue';

const app = createApp(App);
setupGlobalErrorHandler(() => router.push('/login'));
app.use(pinia);
setUnauthorizedHandler(() => {
  useUserStore(pinia).clearSession();
  ErrorHandler.showLoginPrompt();
});
app.use(router);
app.use(i18n);

/* 全局注册常用组件 */
app.component('CategorySearch', CategorySearch);

app.mount('#app');
