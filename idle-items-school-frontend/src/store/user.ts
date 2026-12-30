import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '@/api';
import { clearAuthState } from '@/api/config/axios';
import { ErrorHandler } from '@/utils/error';
import type { ApiResponse, LoginResponse, RegisterRequest, UserInfo } from '@/types/api';

export const useUserStore = defineStore('user', () => {
  const user = ref<UserInfo | null>(null);
  const lastLoginTime = ref<string | null>(null);
  const rememberMe = ref(false);
  const loading = ref(false);
  const isLoggedIn = ref(false);
  const authError = ref('');
  const isAdmin = computed(() => user.value?.role === 'ADMIN');
  const isVerified = computed(() => user.value?.verified === true);
  let restorePromise: Promise<boolean> | null = null;
  let sessionRevision = 0;

  const clearLocalState = () => {
    sessionRevision++;
    clearAuthState();
    user.value = null;
    lastLoginTime.value = null;
    isLoggedIn.value = false;
    rememberMe.value = false;
  };

  async function authenticate(
    request: () => Promise<ApiResponse<LoginResponse>>,
    fallback: string,
    remember = false,
  ) {
    loading.value = true;
    authError.value = '';
    try {
      const response = await request();
      if (response.code !== 200 || !response.data?.user) {
        authError.value = response.message || fallback;
        return null;
      }
      sessionRevision++;
      user.value = response.data.user;
      lastLoginTime.value = new Date().toISOString();
      rememberMe.value = remember;
      isLoggedIn.value = true;
      return response;
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error && error.message;
      authError.value = typeof message === 'string' && message ? message : fallback;
      return null;
    } finally {
      loading.value = false;
    }
  }

  const login = (username: string, password: string, remember?: boolean) =>
    authenticate(() => api.auth.login({ username, password, rememberMe: !!remember }), '登录失败', remember);

  const register = (userData: RegisterRequest) =>
    authenticate(() => api.auth.register(userData), '注册失败');

  const logout = async () => {
    try {
      // 调用后端登出接口，使 Token 失效并清除 HttpOnly Cookie
      await api.auth.logout();
    } catch {
      // 即使后端调用失败，也要清除本地状态
    } finally {
      clearLocalState();
    }
  };

  const getCurrentUser = async (preserveSession = false): Promise<UserInfo | null> => {
    const revision = sessionRevision;
    try {
      const response = await api.auth.getCurrentUser();
      if (revision !== sessionRevision) return null;
      if (response.code === 200) {
        user.value = response.data;
        isLoggedIn.value = true;
        return response.data;
      }
      return null;
    } catch (error: unknown) {
      if (revision !== sessionRevision) return null;
      const httpErr = error as { response?: { status?: number }; code?: number };
      const unauthorized = httpErr?.response?.status === 401 || httpErr?.code === 401;
      if (unauthorized && !preserveSession) clearLocalState();
      if (preserveSession && !unauthorized) throw error;
      return null;
    }
  };

  const restoreSession = async (): Promise<boolean> => {
    if (restorePromise) return restorePromise;

    const revision = sessionRevision;
    restorePromise = (async () => {
      try {
        const currentUser = await getCurrentUser(true);
        if (revision !== sessionRevision) return isLoggedIn.value;
        if (currentUser) return true;

        const refreshResponse = await api.auth.refreshToken();
        if (revision !== sessionRevision) return isLoggedIn.value;
        if (refreshResponse.code !== 200) {
          clearLocalState();
          return false;
        }

        const refreshedUser = await getCurrentUser(true);
        if (revision !== sessionRevision) return isLoggedIn.value;
        if (refreshedUser) return true;
      } catch (error) {
        if (revision !== sessionRevision) return isLoggedIn.value;
        const failure = error as { response?: { status?: number }; code?: number };
        const status = failure.response?.status || Number(failure.code);
        if (status === 401 || status === 403 || (status >= 40101 && status <= 40103)) {
          clearLocalState();
        }
        return isLoggedIn.value;
      }

      clearLocalState();
      return false;
    })();

    try {
      return await restorePromise;
    } finally {
      restorePromise = null;
    }
  };

  const updateProfile = async (profileData: Partial<UserInfo>) => {
    try {
      const response = await api.user.updateProfile(profileData);
      if (response.code === 200) {
        user.value = { ...user.value, ...response.data } as UserInfo;
        return response;
      }
      throw new Error(response.message || '更新失败');
    } catch (error: unknown) {
      ErrorHandler.handle(error, { silent: true });
      return null;
    }
  };

  return {
    user, lastLoginTime, rememberMe, loading, authError,
    isLoggedIn, isAdmin, isVerified,
    login, register, logout, getCurrentUser, restoreSession, updateProfile,
    clearSession: clearLocalState,
  };
});
