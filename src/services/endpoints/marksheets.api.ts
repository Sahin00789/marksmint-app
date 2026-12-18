import { apiClient } from '../api-client.js';
import type { ExamResultPreview } from '../../types/domain.js';
import { unwrap } from './envelope.js';

/** Printable sheets are prepared from published snapshots, not live marks. */
export const marksheetsApi = {
  printExam: (examinationId: string, classId: string, academicYearId?: string) =>
    unwrap<ExamResultPreview>(
      apiClient.get('/marksheets/print/exam', {
        params: { examinationId, classId, academicYearId },
      }),
    ),
  /**
   * Returns `[overall, ...examSnapshots]`: the first preview is the stored
   * OVERALL_CLASS aggregate and the rest are its frozen exam-wise snapshots.
   * Older deployments return a single overall preview, so normalize that shape
   * here to keep the page safe during mixed version rollouts.
   */
  printOverall: async (classId: string, academicYearId?: string): Promise<ExamResultPreview[]> => {
    const payload = await unwrap<ExamResultPreview | ExamResultPreview[]>(
      apiClient.get('/marksheets/print/overall', { params: { classId, academicYearId } }),
    );
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === 'object') return [payload];
    return [];
  },
};
