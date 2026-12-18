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
   */
  printOverall: (classId: string, academicYearId?: string) =>
    unwrap<ExamResultPreview[]>(
      apiClient.get('/marksheets/print/overall', { params: { classId, academicYearId } }),
    ),
};
