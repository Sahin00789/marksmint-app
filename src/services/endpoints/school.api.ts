import { apiClient } from '../api-client.js';
import type { SchoolSettings } from '../../types/domain.js';
import type { SchoolProfile, SchoolProfilePatch } from '../../types/profile.js';
import { unwrap } from './envelope.js';

export const schoolApi = {
  getSettings: () => unwrap<SchoolSettings>(apiClient.get('/settings')),
  getProfile: () => unwrap<SchoolProfile>(apiClient.get('/school')),
  updateProfile: (patch: SchoolProfilePatch) =>
    unwrap<SchoolProfile>(apiClient.patch('/school', patch)),
  updateLogo: (logoDataUrl: string | null) =>
    unwrap<SchoolProfile>(apiClient.patch('/school/logo', { logoDataUrl })),
};
