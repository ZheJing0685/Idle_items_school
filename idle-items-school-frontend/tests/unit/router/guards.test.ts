import { createPinia, setActivePinia } from 'pinia';
import { ElMessage } from 'element-plus';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installNavigationGuards } from '@/router/guards';
import { routes } from '@/router/routes';
import { useUserStore } from '@/store/user';
import type { UserInfo } from '@/types/api';

vi.mock('element-plus', () => ({ ElMessage: { error: vi.fn() } }));

function createTestRouter() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  installNavigationGuards(router);
  return router;
}

function signIn(role: UserInfo['role']) {
  const store = useUserStore();
  store.isLoggedIn = true;
  store.user = { id: 1, username: 'test', role, email: '', phone: '', status: 'ACTIVE', verified: true };
}

describe('模块路由和访问权限', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('公开页面可直接访问，登录前保存完整的订单地址', async () => {
    const router = createTestRouter();
    const restore = vi.spyOn(useUserStore(), 'restoreSession').mockResolvedValue(false);
    await router.push('/items');
    expect(restore).not.toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('Items');
    await router.push('/user/order/42?from=orders');
    expect(router.currentRoute.value.name).toBe('Login');
    expect(localStorage.getItem('redirectPath')).toBe('/user/order/42?from=orders');
  });

  it('学生可通过原订单链接访问个人中心，后台页面跳转至首页', async () => {
    const router = createTestRouter();
    signIn('STUDENT');
    await router.push('/orders');
    expect(router.currentRoute.value.path).toBe('/user/orders');
    expect(router.currentRoute.value.matched.map(record => record.name)).toEqual(['UserCenter', 'UserOrders']);
    await router.push('/admin/orders');
    expect(router.currentRoute.value.name).toBe('Home');
    expect(ElMessage.error).toHaveBeenCalledWith('无权限访问管理后台');
  });

  it('管理员可以进入后台子页面，标题与路由一致', async () => {
    const router = createTestRouter();
    signIn('ADMIN');
    await router.push('/admin/orders');
    expect(router.currentRoute.value.name).toBe('OrderManagement');
    expect(document.title).toBe('订单管理 - 闲物校园');
  });
});
