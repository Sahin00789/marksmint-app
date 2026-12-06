import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { AppLoader } from '../components/ui/AppLoader.js';
import { apiClient } from '../services/api-client.js';
import { isDefinitiveSessionFailure } from '../services/auth-errors.js';
import { useAuthStore } from '../stores/auth.store.js';
import { useConnectionStore } from '../stores/connection.store.js';
import { getOrCreateDeviceId } from '../utils/device.js';
import { apiUrl } from '../config/api.js';

/**
 * Singleton promise keeps React StrictMode's double effect from rotating the
 * refresh token twice. It is cleared after every attempt so a transient outage
 * can be retried when the API recovers.
 */
let sessionBootstrap: Promise<void> | null = null;

function runBootstrap(): Promise<void> {
  return (async () => {
    try {
      const response = await axios.post(
        apiUrl('/auth/refresh/bootstrap'),
        {},
        {
          withCredentials: true,
          timeout: 15_000,
          headers: { 'X-Device-Id': getOrCreateDeviceId() },
        },
      );

      const { accessToken, csrfToken } = response.data.data;
      useAuthStore.getState().setTokens(accessToken, csrfToken);

      const me = await apiClient.get('/auth/me', { timeout: 15_000 });
      useAuthStore.getState().setAuth({
        accessToken,
        csrfToken,
        user: me.data.data.user,
        school: me.data.data.school,
      });
    } catch (error) {
      if (isDefinitiveSessionFailure(error)) {
        useAuthStore.getState().clearAuth();
      } else {
        // Keep the refresh cookie and reveal the login screen with status UI.
        useAuthStore.getState().setInitialized();
      }
      throw error;
    }
  })();
}

function retrySessionBootstrap(): Promise<void> {
  if (!sessionBootstrap) {
    sessionBootstrap = runBootstrap().finally(() => {
      sessionBootstrap = null;
    });
  }
  return sessionBootstrap;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const server = useConnectionStore((state) => state.server);
  const previousServer = useRef(server);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (isInitialized) return;
    const timer = window.setTimeout(() => setIsSlow(true), 5_000);
    return () => window.clearTimeout(timer);
  }, [isInitialized]);

  useEffect(() => {
    const state = useAuthStore.getState();
    if (state.isAuthenticated && state.accessToken) {
      if (!state.isInitialized) state.setInitialized();
      return;
    }
    void retrySessionBootstrap().catch(() => undefined);
  }, []);

  useEffect(() => {
    const becameOnline = previousServer.current !== 'online' && server === 'online';
    previousServer.current = server;

    if (becameOnline && !useAuthStore.getState().isAuthenticated) {
      void retrySessionBootstrap().catch(() => undefined);
    }
  }, [server]);

  if (!isInitialized) {
    return (
      <AppLoader
        title="Restoring your session"
        message={
          server === 'offline'
            ? 'You appear to be offline. We will retry as soon as the connection returns.'
            : 'Reconnecting you to your workspace securely.'
        }
        detail={
          server === 'offline'
            ? 'The server is unreachable right now.'
            : isSlow
              ? 'This is taking longer than usual. Please keep this tab open.'
              : 'Checking your secure session and device.'
        }
      />
    );
  }

  return <>{children}</>;
};
