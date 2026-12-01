import axios, { type InternalAxiosRequestConfig } from 'axios';
import { isDefinitiveSessionFailure } from './auth-errors.js';
import { useAuthStore } from '../stores/auth.store.js';
import { getOrCreateDeviceId } from '../utils/device.js';
import { API_BASE_URL, API_CONFIG_ERROR, apiUrl } from '../config/api.js';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (API_CONFIG_ERROR) throw new Error(API_CONFIG_ERROR);

  const { accessToken, csrfToken } = useAuthStore.getState();
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (csrfToken && !config.headers['X-CSRF-Token']) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  config.headers['X-Device-Id'] = getOrCreateDeviceId();
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on auth endpoints or retry loops
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { csrfToken } = useAuthStore.getState();
        const refreshRes = await axios.post(
          apiUrl('/auth/refresh'),
          {},
          {
            withCredentials: true,
            headers: {
              ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
              'X-Device-Id': getOrCreateDeviceId(),
            },
          },
        );

        const { accessToken, csrfToken: newCsrf } = refreshRes.data.data;
        useAuthStore.getState().setTokens(accessToken, newCsrf);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        processQueue(null, accessToken);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        if (isDefinitiveSessionFailure(refreshErr)) {
          useAuthStore.getState().clearAuth();
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
