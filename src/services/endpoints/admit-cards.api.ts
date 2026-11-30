import { apiClient } from '../api-client.js';
import type { AdmitCardBundle, AdmitCardClassOption } from '../../types/domain.js';
import { unwrap } from './envelope.js';

export const admitCardApi = {
  classes: (examinationId: string) =>
    unwrap<AdmitCardClassOption[]>(
      apiClient.get('/admit-cards/classes', { params: { examinationId } }),
    ),

  preview: (examinationId: string, classId: string) =>
    unwrap<AdmitCardBundle>(
      apiClient.get('/admit-cards/preview', { params: { examinationId, classId } }),
    ),
};
