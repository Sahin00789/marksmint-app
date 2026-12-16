import { marksApi } from '../services/endpoints/marks.api.js';
import { studentApi } from '../services/endpoints/students.api.js';
import type { AssessmentComponent, ExamEvaluationType, MarksheetDetail } from '../types/domain.js';
import {
  coScholasticTemplateTable,
  combinedMarksTemplateTable,
  compareRollNumbers,
  singleMarksTemplateTable,
  studentsTemplateTable,
  writeExcelTable,
  type CoScholasticTemplateRow,
  type ExcelSheetTable,
  type ImportPreviewTable,
} from './import-excel.js';

const MAX_MARKSHEET_PAGE_SIZE = 100;
const PREVIEW_ROW_LIMIT = 50;

export interface ExcelSheetData {
  table: ExcelSheetTable;
  preview: ImportPreviewTable;
}

export function toSheetData(table: ExcelSheetTable): ExcelSheetData {
  return {
    table,
    preview: {
      headers: [...table.headers],
      rows: table.rows
        .slice(0, PREVIEW_ROW_LIMIT)
        .map((row) => row.map((cell) => String(cell ?? ''))),
      total: table.rows.length,
      hidden: Math.max(0, table.rows.length - PREVIEW_ROW_LIMIT),
    },
  };
}

/** Writes a sheet that was already previewed, without fetching the data again. */
export async function exportExcelSheet(table: ExcelSheetTable): Promise<void> {
  await writeExcelTable(table);
}

export async function loadStudentsExcelSheet({
  academicYearId,
  classId,
  className,
  academicYearName,
}: {
  academicYearId: string;
  classId?: string | null;
  className?: string | null;
  academicYearName?: string | null;
}): Promise<ExcelSheetData> {
  if (!academicYearId) throw new Error('Activate an academic year before exporting Excel.');

  const students = await studentApi.listAll({
    academicYearId,
    ...(classId ? { classId } : {}),
    sort: 'rollNumber',
  });
  students.sort((a, b) => compareRollNumbers(a.rollNumber, b.rollNumber));
  return toSheetData(
    studentsTemplateTable(
      students.map((student) => ({
        fullName: student.fullName,
        rollNumber: student.rollNumber,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender ?? '',
        guardianName: student.guardianName ?? '',
        guardianMobile: student.guardianMobile ?? '',
        address: student.address ?? '',
        email: student.email ?? '',
      })),
      { className, academicYearName },
    ),
  );
}

export async function downloadStudentsExcel(scope: {
  academicYearId: string;
  classId?: string | null;
  className?: string | null;
  academicYearName?: string | null;
}): Promise<number> {
  const sheet = await loadStudentsExcelSheet(scope);
  await exportExcelSheet(sheet.table);
  return sheet.preview.total;
}

async function loadMarksheetDetails(
  examinationId: string,
  classId: string,
): Promise<MarksheetDetail[]> {
  const details: MarksheetDetail[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const result = await marksApi.list({
      examinationId,
      classId,
      page,
      pageSize: MAX_MARKSHEET_PAGE_SIZE,
    });
    const pageDetails = await Promise.all(result.data.map((sheet) => marksApi.get(sheet.id)));
    details.push(...pageDetails);
    if (result.data.length < MAX_MARKSHEET_PAGE_SIZE || page >= result.meta.totalPages) break;
  }
  return details;
}

export async function loadMarksExcelSheet({
  examinationId,
  classId,
  evaluationType,
  details,
}: {
  examinationId: string;
  classId: string;
  evaluationType: ExamEvaluationType;
  details?: MarksheetDetail[];
}): Promise<ExcelSheetData> {
  if (!examinationId || !classId) {
    throw new Error('Select an examination and class before exporting Excel.');
  }

  const allDetails = details ?? (await loadMarksheetDetails(examinationId, classId));
  return toSheetData(combinedMarksTemplateTable(allDetails, evaluationType));
}

export async function downloadMarksExcel(params: {
  examinationId: string;
  classId: string;
  evaluationType: ExamEvaluationType;
  details?: MarksheetDetail[];
}): Promise<number> {
  const sheet = await loadMarksExcelSheet(params);
  await exportExcelSheet(sheet.table);
  return sheet.preview.total;
}

export function loadSingleMarksExcelSheet(
  detail: MarksheetDetail,
  component: AssessmentComponent,
): ExcelSheetData {
  return toSheetData(singleMarksTemplateTable(detail, component));
}

/** Co-scholastic data is already loaded on the page, so no fetch is needed. */
export function loadCoScholasticExcelSheet(
  activities: Array<{ name: string }>,
  rows: CoScholasticTemplateRow[],
  context: { className?: string | null; academicYearName?: string | null } = {},
): ExcelSheetData {
  const sorted = [...rows].sort((a, b) => compareRollNumbers(a.rollNumber, b.rollNumber));
  return toSheetData(coScholasticTemplateTable(activities, sorted, context));
}
