import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { ErrorHandler } from '../../utils/error';
import { API_PATHS } from './paths';
import type { ApiResponse } from '../../types/api';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const instance: AxiosInstance = axios.create({
  baseURL,
  timeout: 15000,
  timeoutErrorMessage: '请求超时，请稍后重试',
  withCredentials: true, // 关键：自动携带 Cookie
});

const refreshInstance: AxiosInstance = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
});

let unauthorizedHandler: (() => void) | null = null;
type SessionRequest = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _authRevision?: number;
  _sessionEpoch?: number;
};
type RefreshResponse = ApiResponse<{ token: string; refreshToken?: string }>;
let refreshPromise: Promise<RefreshResponse> | null = null;
let authRevision = 0;
let sessionEpoch = 0;
let loginPromptShown = false;

export const setUnauthorizedHandler = (handler: () => void): void => {
  unauthorizedHandler = handler;
};

export function refreshSession(): Promise<RefreshResponse> {
  if (refreshPromise) return refreshPromise;
  const epoch = sessionEpoch;
  const request = () => refreshInstance.post<RefreshResponse>(API_PATHS.AUTH.REFRESH);
  const response = typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('campus-session-refresh', request)
    : request();
  const pending = response
    .then(response => {
      if (response.data.code !== 200) throw response.data;
      if (epoch !== sessionEpoch) throw new axios.CanceledError('会话已结束');
      authRevision++;
      loginPromptShown = false;
      return response.data;
    })
    .finally(() => {
      if (refreshPromise === pending) refreshPromise = null;
    });
  refreshPromise = pending;
  return pending;
}

function expireSession() {
  if (loginPromptShown) return;
  loginPromptShown = true;
  clearAuthState();
  if (unauthorizedHandler) unauthorizedHandler();
  else ErrorHandler.showLoginPrompt();
}

instance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const request = config as SessionRequest;
    request._authRevision = authRevision;
    request._sessionEpoch = sessionEpoch;
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

instance.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const url = response.config.url;
    if (response.data.code === 200 && (url === API_PATHS.AUTH.LOGIN || url === API_PATHS.AUTH.REGISTER)) {
      sessionEpoch++;
      authRevision++;
      loginPromptShown = false;
    }
    return response.data as unknown as AxiosResponse<ApiResponse>;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as SessionRequest;
    if (!originalRequest) return Promise.reject(error);

    const { url } = originalRequest;
    if (url === '/home/campus' || (url === '/configs/campus' && error.response?.status !== 401)) {
      return Promise.reject(error.response?.data || error);
    }

    // 登录和注册由表单展示失败原因，保留用户原本要访问的页面。
    if (url === API_PATHS.AUTH.LOGIN || url === API_PATHS.AUTH.REGISTER) {
      return Promise.reject(error.response?.data || error);
    }

    // restoreSession 统一负责探测和续期。访客在这两步收到 401 时由路由守卫决定去向。
    if (error.response?.status === 401 && (url === API_PATHS.AUTH.ME || url === API_PATHS.AUTH.REFRESH)) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401) {
      if (originalRequest._sessionEpoch !== sessionEpoch) return Promise.reject(error);
      if (originalRequest._retry) {
        expireSession();
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      try {
        // 已有请求续期成功时，直接使用浏览器中的新 Cookie 重试。
        if (originalRequest._authRevision === authRevision) await refreshSession();
      } catch (refreshError) {
        if (originalRequest._sessionEpoch !== sessionEpoch) return Promise.reject(refreshError);
        const failure = refreshError as AxiosError & { code?: string | number };
        const status = failure.response?.status || Number(failure.code);
        if (status === 401 || status === 403 || (status >= 40101 && status <= 40103)) {
          expireSession();
        }
        return Promise.reject(refreshError);
      }
      if (originalRequest._sessionEpoch !== sessionEpoch) {
        return Promise.reject(new axios.CanceledError('会话已结束'));
      }
      return instance(originalRequest);
    }

    if (error.response) {
      const { status, data } = error.response;
      const responseData = data as { message?: string } | undefined;
      switch (status) {
      case 403:
        // 首页和登录页的可选统计由 useCarbonStats 处理访客降级。
        if (url === API_PATHS.CARBON.STATS) return Promise.reject(error);
        ErrorHandler.showErrorMessage({ type: 'AUTHORIZATION_ERROR', message: responseData?.message || '权限不足' });
        break;
      case 404:
        ErrorHandler.showErrorMessage({ type: 'NOT_FOUND_ERROR', message: responseData?.message || '资源不存在' });
        break;
      case 500:
        ErrorHandler.showErrorMessage({ type: 'SERVER_ERROR', message: responseData?.message || '服务器错误，请稍后重试' });
        break;
      default:
        ErrorHandler.showErrorMessage({ type: 'CLIENT_ERROR', message: responseData?.message || '请求失败' });
        break;
      }
      return Promise.reject(data || { message: '请求失败' });
    }

    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      ErrorHandler.showErrorMessage({ type: 'TIMEOUT_ERROR', message: '请求超时，请稍后重试' });
    } else if (error.message?.includes('Network Error')) {
      ErrorHandler.showErrorMessage({ type: 'NETWORK_ERROR', message: '网络连接失败，请检查网络' });
    } else {
      ErrorHandler.showErrorMessage({ type: 'UNKNOWN_ERROR', message: error.message || '网络异常，请稍后重试' });
    }
    return Promise.reject(error);
  },
);

/**
 * 清除客户端认证相关的所有本地状态。
 * 注意：HttpOnly Cookie 无法从 JS 端清除，由后端 /auth/logout 接口负责。
 */
export function clearAuthState(): void {
  sessionEpoch++;
  // 清除重定向路径缓存
  localStorage.removeItem('redirectPath');

  // 清除应用命名空间下的所有缓存数据
  try {
    const keys = Object.keys(localStorage);
    const namespace = 'app';
    keys.forEach((key) => {
      if (key.startsWith(`${namespace}:`)) {
        localStorage.removeItem(key);
      }
    });
  } catch {
    // localStorage 可能在隐私模式下不可用
  }

  // 清除 sessionStorage 中的所有数据
  try {
    sessionStorage.clear();
  } catch {
    // sessionStorage 可能在隐私模式下不可用
  }
}

// 兼容旧调用：认证状态现在只以 /auth/me 的服务端校验结果为准。
export const clearCookies = clearAuthState;

export default instance;
