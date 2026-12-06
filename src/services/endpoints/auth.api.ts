import { apiClient } from '../api-client.js';
import type {
  SchoolSummary,
  UserSession,
  UserSummary,
} from '../../types/auth.js';
import type { UserProfilePatch } from '../../types/profile.js';
import { unwrap } from './envelope.js';

export interface MeResponse {
  user: UserSummary;
  school: SchoolSummary;
  activeAcademicYear: { id: string; name: string; startDate: string; endDate: string } | null;
  permissions: {
    canManageSchool: boolean;
    canPublishResults: boolean;
    canManageTeachers: boolean;
  };
}

export const authApi = {
  getMe: () => unwrap<MeResponse>(apiClient.get('/auth/me')),
  updateProfile: (patch: UserProfilePatch) =>
    unwrap<UserSummary>(apiClient.patch('/auth/me', patch)),
  listSessions: () => unwrap<UserSession[]>(apiClient.get('/auth/sessions')),
  revokeSession: (id: string) => apiClient.delete(`/auth/sessions/${id}`),
  revokeSessions: (scope: 'OTHERS' | 'ALL') =>
    apiClient.post('/auth/revoke-sessions', { scope }),
  /**
   * Revokes the refresh-token family for this device. Must go through
   * `apiClient` so it carries the access token, CSRF token and cookies; a bare
   * fetch would be rejected and leave the refresh session restorable.
   */
  logout: () => apiClient.post('/auth/logout', {}, { timeout: 8_000 }),
};
