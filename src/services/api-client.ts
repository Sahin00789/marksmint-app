import axios, { type InternalAxiosRequestConfig } from 'axios';
import { isCsrfInvalidError, isDefinitiveSessionFailure } from './auth-errors.js';
import { withRefreshLock, yieldForAuthSync } from './auth-sync.js';
import { useAuthStore } from '../stores/auth.store.js';
import { useConnectionStore } from '../stores/connection.store.js';
import { apiErrorMessage, classifyApiError } from '../utils/api-error.js';
import { getOrCreateDeviceId } from '../utils/device.js';
import { API_BASE_URL, API_CONFIG_ERROR, apiUrl } from '../config/api.js';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** Keep the offline banner in sync with real traffic, not only the health poll. */
export function noteApiProblem(error: unknown): void {
  const kind = classifyApiError(error);
  if (kind === 'config' || kind === 'offline' || kind === 'unreachable' || kind === 'timeout' ||
      kind === 'invalid-response' || kind === 'server-down') {
    useConnectionStore.getState().setApiProblem({ kind, message: apiErrorMessage(error) });
  }
}

function clearApiProblem(): void {
  if (useConnectionStore.getState().apiProblem) {
    useConnectionStore.getState().clearApiProblem();
  }
}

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

interface RefreshedTokens {
  accessToken: string;
  csrfToken: string | null;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (tokens: RefreshedTokens) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, tokens: RefreshedTokens | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (tokens) {
      prom.resolve(tokens);
    }
  });
  failedQueue = [];
};

function extractBearerToken(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : null;
}

function applyRetryTokens(request: InternalAxiosRequestConfig, tokens: RefreshedTokens): void {
  request.headers.Authorization = `Bearer ${tokens.accessToken}`;
  if (tokens.csrfToken) {
    request.headers['X-CSRF-Token'] = tokens.csrfToken;
  }
}

async function bootstrapRecovery(deviceId: string): Promise<RefreshedTokens> {
  const res = await axios.post(
    apiUrl('/auth/refresh/bootstrap'),
    {},
    {
      withCredentials: true,
      headers: { 'X-Device-Id': deviceId },
    },
  );
  const { accessToken, csrfToken, profile } = res.data.data;
  if (profile) {
    useAuthStore.getState().setAuth({
      accessToken,
      csrfToken,
      user: profile.user,
      school: profile.school,
    });
  } else {
    useAuthStore.getState().setTokens(accessToken, csrfToken);
  }
  return { accessToken, csrfToken };
}

async function refreshSession(failedAccessToken: string | null): Promise<RefreshedTokens> {
  return withRefreshLock(async () => {
    await yieldForAuthSync();

    const store = useAuthStore.getState();
    if (store.accessToken && store.accessToken !== failedAccessToken) {
      return { accessToken: store.accessToken, csrfToken: store.csrfToken };
    }

    const deviceId = getOrCreateDeviceId();
    if (!store.csrfToken) {
      return bootstrapRecovery(deviceId);
    }

    try {
      const refreshRes = await axios.post(
        apiUrl('/auth/refresh'),
        {},
        {
          withCredentials: true,
          headers: {
            'X-CSRF-Token': store.csrfToken,
            'X-Device-Id': deviceId,
          },
        },
      );
      const { accessToken, csrfToken: newCsrf } = refreshRes.data.data;
      useAuthStore.getState().setTokens(accessToken, newCsrf);
      return { accessToken, csrfToken: newCsrf };
    } catch (refreshErr) {
      // Another tab may have rotated the shared device session's CSRF token
      // while this tab was backgrounded. Fall back once to the origin- and
      // SameSite-Strict-cookie-authenticated bootstrap endpoint to resync.
      if (isCsrfInvalidError(refreshErr)) {
        return bootstrapRecovery(deviceId);
      }
      throw refreshErr;
    }
  });
}

apiClient.interceptors.response.use(
  (response) => {
    clearApiProblem();
    return response;
  },
  async (error) => {
    noteApiProblem(error);
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    // Do not attempt refresh on auth endpoints or retry loops
    if (
      originalRequest &&
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise<RefreshedTokens>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((tokens) => {
            applyRetryTokens(originalRequest, tokens);
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const failedAccessToken = extractBearerToken(originalRequest.headers.Authorization);
        const tokens = await refreshSession(failedAccessToken);
        applyRetryTokens(originalRequest, tokens);
        processQueue(null, tokens);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        noteApiProblem(refreshErr);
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
