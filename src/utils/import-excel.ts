import type { WorkBook } from 'xlsx';
import type {
  AssessmentComponent,
  CoScholasticGrade,
  ExamEvaluationType,
  MarksheetDetail,
} from '../types/domain.js';

type XlsxModule = typeof import('xlsx');
let xlsxModulePromise: Promise<XlsxModule> | undefined;

/** Excel support is an on-demand feature, so keep the large workbook library out of the initial bundle. */
function loadXlsx(): Promise<XlsxModule> {
  xlsxModulePromise ??= import('xlsx');
  return xlsxModulePromise;
}

export interface ParsedImportRows {
  rows: Array<Record<string, unknown>>;
  errors: string[];
}

const STUDENT_HEADERS = [
  'Full Name',
  'Roll Number',
  'Date of Birth (YYYY-MM-DD)',
  'Gender (MALE/FEMALE/OTHER)',
  'Guardian Name',
  'Mobile Number',
  'Address',
  'Guardian Email',
];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cellText(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? '').trim();
}

function normalizeDate(value: unknown): string {
  const text = cellText(value);
  if (!text) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const dmy = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(text);
  if (dmy) {
    return `${dmy[3]}-${pad(Number(dmy[2]))}-${pad(Number(dmy[1]))}`;
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return text;
}

function normalizeGender(value: unknown): string {
  const text = cellText(value).toUpperCase();
  if (['MALE', 'M', 'BOY', 'B'].includes(text)) return 'MALE';
  if (['FEMALE', 'F', 'GIRL', 'G'].includes(text)) return 'FEMALE';
  if (['OTHER', 'O'].includes(text)) return 'OTHER';
  return text;
}

function normalizeMarkStatus(value: unknown): string {
  const text = cellText(value).toUpperCase().replace(/[\s-]+/g, '_');
  if (['P', 'PRESENT'].includes(text)) return 'PRESENT';
  if (['A', 'AB', 'ABSENT'].includes(text)) return 'ABSENT';
  if (['E', 'ET', 'EXEMPT', 'EXEMPTED'].includes(text)) return 'EXEMPTED';
  return text;
}

function readMarkCell(value: unknown): {
  kind: 'blank' | 'number' | 'ABSENT' | 'EXEMPTED' | 'invalid';
  value: number | null;
  raw: string;
} {
  const raw = cellText(value);
  if (raw === '') return { kind: 'blank', value: null, raw };

  const normalized = raw.toUpperCase().replace(/[\s-]+/g, '_');
  if (['A', 'AB', 'ABSENT'].includes(normalized)) {
    return { kind: 'ABSENT', value: null, raw };
  }
  if (['E', 'ET', 'EXEMPT', 'EXEMPTED'].includes(normalized)) {
    return { kind: 'EXEMPTED', value: null, raw };
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return { kind: 'invalid', value: null, raw };
  return { kind: 'number', value: parsed, raw };
}

async function readSheet(file: File): Promise<unknown[][]> {
  const XLSX = await loadXlsx();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('The workbook does not contain a sheet.');
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) throw new Error('The first sheet could not be read.');
  return XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    raw: false,
    blankrows: true,
  });
}

function headerRowIndex(rows: unknown[][]): number {
  return rows.findIndex((row) => row.some((value) => cellText(value) !== ''));
}

function buildHeaderMap(row: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  row.forEach((value, index) => {
    const key = normalizeHeader(value);
    if (key && !map.has(key)) map.set(key, index);
  });
  return map;
}

function column(
  map: Map<string, number>,
  aliases: string[],
): number {
  for (const alias of aliases) {
    const index = map.get(normalizeHeader(alias));
    if (index !== undefined) return index;
  }
  return -1;
}

function isBlankRow(row: unknown[]): boolean {
  return row.every((value) => cellText(value) === '');
}

function requiredColumn(
  map: Map<string, number>,
  aliases: string[],
  label: string,
  errors: string[],
): number {
  const index = column(map, aliases);
  if (index < 0) errors.push(`Missing required column: ${label}.`);
  return index;
}

function optionalValue(value: unknown): string | undefined {
  const text = cellText(value);
  return text === '' ? undefined : text;
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Mirror the server's student import rules at upload time so problems are
 * reported before the user reaches the preview/import step. The server still
 * revalidates everything, including checks that need database context.
 */
function validateStudentImportRow(
  row: Record<string, unknown>,
  rowNumber: number,
  errors: string[],
): boolean {
  const before = errors.length;
  const text = (key: string) => String(row[key] ?? '').trim();
  const name = text('fullName');
  const rollNumber = text('rollNumber');
  const identity = `Row ${rowNumber} · Roll ${rollNumber || 'missing'} · ${name || 'Name missing'}`;
  const add = (column: string, message: string) => {
    errors.push(`${identity} · ${column}: ${message}.`);
  };

  if (name.length < 2 || name.length > 120) {
    add('Full Name', 'use between 2 and 120 characters');
  }

  const dob = text('dateOfBirth');
  if (!dob) add('Date of Birth', 'is required');
  else if (!isValidDateOnly(dob)) add('Date of Birth', 'must be a real date in YYYY-MM-DD format');
  else if (dob <= '1900-01-01') add('Date of Birth', 'must be after 1900-01-01');

  const gender = text('gender');
  if (!['MALE', 'FEMALE', 'OTHER'].includes(gender)) {
    add('Gender', 'must be MALE, FEMALE, or OTHER');
  }

  const guardian = text('guardianName');
  if (guardian.length < 2 || guardian.length > 120) {
    add('Guardian Name', 'use between 2 and 120 characters');
  }

  const mobile = text('guardianMobile');
  if (!mobile) add('Mobile Number', 'is required');
  else if (!/^\+?[0-9 -]{6,20}$/.test(mobile)) {
    add('Mobile Number', 'use digits, spaces, dashes or an optional leading +');
  }

  const address = text('address');
  if (!address) add('Address', 'is required');
  else if (address.length > 500) add('Address', 'use at most 500 characters');

  const email = text('email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    add('Guardian Email', 'must be a valid email address');
  }

  if (!rollNumber) add('Roll Number', 'is required');
  else if (rollNumber.length > 20 || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/.test(rollNumber)) {
    add('Roll Number', 'use letters, numbers, dots, dashes or underscores (max 20 characters)');
  }

  return errors.length === before;
}

function readNumberCell(value: unknown): { value: number | null; error: string | null } {
  const text = cellText(value);
  if (text === '') return { value: null, error: null };
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return { value: null, error: `"${text}" is not a number.` };
  return { value: parsed, error: null };
}

/* ------------------------------------------------------------------ */
/* Template downloads                                                  */
/* ------------------------------------------------------------------ */

function appendInstructions(XLSX: XlsxModule, workbook: WorkBook, lines: string[]) {
  const sheet = XLSX.utils.aoa_to_sheet(lines.map((line) => [line]));
  sheet['!cols'] = [{ wch: 110 }];
  XLSX.utils.book_append_sheet(workbook, sheet, 'Instructions');
}

/** A sheet definition is shared by the preview modal and the file writer. */
export interface ExcelSheetTable {
  headers: string[];
  rows: Array<Array<string | number>>;
  fileName: string;
  sheetName: string;
  instructions: string[];
  columnWidths?: Array<{ wch: number }>;
}

export async function writeExcelTable(table: ExcelSheetTable): Promise<void> {
  const XLSX = await loadXlsx();
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([table.headers, ...table.rows]);
  sheet['!cols'] =
    table.columnWidths ??
    table.headers.map((header) => ({
      wch: Math.max(14, Math.min(34, header.length + 4)),
    }));
  XLSX.utils.book_append_sheet(workbook, sheet, table.sheetName);
  appendInstructions(XLSX, workbook, table.instructions);
  XLSX.writeFile(workbook, table.fileName);
}

export type StudentTemplateRow = {
  fullName?: string;
  rollNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  guardianName?: string | null;
  guardianMobile?: string | null;
  address?: string | null;
  email?: string | null;
};

/** Numeric-aware roll-number ordering (2 before 10, blanks last). */
export function compareRollNumbers(a: unknown, b: unknown): number {
  const left = String(a ?? '').trim();
  const right = String(b ?? '').trim();
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' });
}

export function studentsTemplateTable(
  rows: StudentTemplateRow[] = [],
  context: { className?: string | null; academicYearName?: string | null } = {},
): ExcelSheetTable {
  const className = context.className?.trim() || 'all-classes';
  const academicYear = context.academicYearName?.trim() || 'academic-year';
  return {
    headers: [...STUDENT_HEADERS],
    rows: rows.map((row) => [
      row.fullName ?? '',
      row.rollNumber ?? '',
      row.dateOfBirth ?? '',
      row.gender ?? '',
      row.guardianName ?? '',
      row.guardianMobile ?? '',
      row.address ?? '',
      row.email ?? '',
    ]),
    fileName: `students-records-${safeFileNamePart(className)}-${safeFileNamePart(academicYear)}.xlsx`,
    sheetName: 'Students',
    columnWidths: [
      { wch: 28 },
      { wch: 14 },
      { wch: 24 },
      { wch: 24 },
      { wch: 28 },
      { wch: 20 },
      { wch: 36 },
      { wch: 28 },
    ],
    instructions: [
      'Students prefilled import sheet',
      '',
      'Prefilled with existing student details (including roll numbers) where available. Add or edit rows as needed.',
      'One student per row. Roll Number uniquely identifies a student within the class and academic year.',
      'Re-uploading an edited sheet updates existing students with matching roll numbers.',
      'Every column except Guardian Email is required - fill Mobile Number and Address for each student.',
      'Date of birth must use YYYY-MM-DD.',
      'Gender must be MALE, FEMALE or OTHER.',
      'Mobile Number accepts digits, spaces, dashes and an optional leading +.',
      'Roll Number is required and must be unique within the class and academic year.',
      'Do not rename the column headers.',
    ],
  };
}

export function evaluationColumnLabel(component: { name: string; type: string }): string {
  if (component.type === 'WRITTEN') return 'Written';
  if (component.type === 'ORAL') return 'Oral';
  return component.name;
}

export interface MarksImportGroup {
  marksheetId: string;
  subjectName: string;
  parsed: ParsedImportRows;
}

export interface ImportPreviewTable {
  headers: string[];
  rows: string[][];
  total: number;
  hidden: number;
}

export interface CombinedMarksParseResult {
  groups: MarksImportGroup[];
  errors: string[];
  preview: ImportPreviewTable;
}

const COMBINED_PREVIEW_ROW_LIMIT = 50;

function combinedSubjectPrefix(detail: MarksheetDetail, index: number): string {
  return detail.subject.name?.trim() || `Subject ${index + 1}`;
}

function combinedEvaluationHeader(
  prefix: string,
  component: { name: string; type: string; maxMarks: number },
): string {
  return `${prefix} · ${evaluationColumnLabel(component)} (${component.maxMarks})`;
}

function safeFileNamePart(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'marks';
}

interface ScopedMarksSubject {
  detail: MarksheetDetail;
  prefix: string;
  components: AssessmentComponent[];
}

function scopedSubjects(
  details: MarksheetDetail[],
  evaluationType: ExamEvaluationType,
): ScopedMarksSubject[] {
  return details
    .map((detail, index) => ({
      detail,
      prefix: combinedSubjectPrefix(detail, index),
      components: detail.components.filter((component) => component.type === evaluationType),
    }))
    .filter((subject) => subject.components.length > 0);
}

function buildCombinedPreview(
  sheet: unknown[][],
  headerIndex: number,
  options: { columnIndexes?: number[]; maxDataRows?: number } = {},
): ImportPreviewTable {
  const headerRow = sheet[headerIndex] ?? [];
  const columnIndexes =
    options.columnIndexes ?? headerRow.map((_, index) => index);
  const headers = columnIndexes.map((index) => cellText(headerRow[index]));
  const dataRows = sheet.slice(headerIndex + 1).filter((row) => !isBlankRow(row));
  const rosterRows =
    options.maxDataRows && options.maxDataRows > 0
      ? dataRows.slice(0, options.maxDataRows)
      : dataRows;
  return {
    headers,
    rows: rosterRows
      .slice(0, COMBINED_PREVIEW_ROW_LIMIT)
      .map((row) => columnIndexes.map((index) => cellText(row[index]))),
    total: rosterRows.length,
    hidden: Math.max(0, rosterRows.length - COMBINED_PREVIEW_ROW_LIMIT),
  };
}

function previewColumnIndexes(indexes: Array<number | undefined>): number[] {
  return Array.from(
    new Set(indexes.filter((index): index is number => index !== undefined && index >= 0)),
  ).sort((a, b) => a - b);
}

/**
 * One sheet for every configured subject in an exam/class, limited to the
 * selected evaluation type. Columns are grouped by subject.
 */
export function combinedMarksTemplateTable(
  details: MarksheetDetail[],
  evaluationType: ExamEvaluationType,
): ExcelSheetTable {
  const subjects = scopedSubjects(details, evaluationType);
  if (subjects.length === 0) {
    throw new Error(`No subjects have ${evaluationType.toLowerCase()} marks configured.`);
  }

  const headers = [
    'Roll Number',
    'Student Name',
    ...subjects.flatMap((subject) =>
      subject.components.map((component) =>
        combinedEvaluationHeader(subject.prefix, component),
      ),
    ),
  ];

  // Use one canonical class roster. Merging every subject's rows can leak a
  // stale/blank mark row into the export when a subject has an orphan row.
  const rosterSubject = subjects.reduce((best, subject) =>
    subject.detail.rows.length > best.detail.rows.length ? subject : best,
  );
  const students = new Map<string, { rollNumber: string; name: string }>();
  for (const row of rosterSubject.detail.rows) {
    const rollNumber = row.rollNumber ?? '';
    const key = `${rollNumber}\u0000${row.studentName}`;
    if (!students.has(key)) {
      students.set(key, { rollNumber, name: row.studentName });
    }
  }

  const rows = Array.from(students.values()).map((student) => {
    const cells: Array<string | number> = [student.rollNumber, student.name];
    for (const subject of subjects) {
      const row = subject.detail.rows.find(
        (item) =>
          (item.rollNumber ?? '') === student.rollNumber && item.studentName === student.name,
      );
      const status = row?.status && row.status !== 'NOT_ENTERED' ? row.status : '';
      for (const component of subject.components) {
        if (!row || status === '') {
          cells.push('');
          continue;
        }
        if (status === 'ABSENT') {
          cells.push('AB');
          continue;
        }
        if (status === 'EXEMPTED') {
          cells.push('ET');
          continue;
        }
        cells.push(
          row.components.find((item) => item.componentId === component.id)?.obtainedMarks ?? '',
        );
      }
    }
    return cells;
  });

  rows.sort((a, b) => compareRollNumbers(a[0], b[0]));

  const first = subjects[0]!.detail;
  return {
    headers,
    rows,
    fileName: `marks-${safeFileNamePart(evaluationType)}-${safeFileNamePart(first.exam.name)}-${safeFileNamePart(first.class.name)}.xlsx`,
    sheetName: 'Marks',
    instructions: [
      `Marks import sheet - all subjects / ${evaluationType.toLowerCase()}`,
      '',
      'One workbook contains every subject configured for this examination and class.',
      `Only the selected ${evaluationType.toLowerCase()} evaluation columns are shown.`,
      'One row per student. Each subject has its own evaluation column(s).',
      'Enter marks for present students.',
      'Enter AB in a subject mark cell if the student was absent for that subject.',
      'Enter ET in a subject mark cell if the student is exempted for that subject (optional subjects only).',
      'Leave all mark cells blank for a subject to skip that subject for that student.',
      'Do not rename the column headers. Rows left completely blank or beyond the class roster are ignored.',
    ],
  };
}

/** Parses the combined workbook into one import payload per subject. */
export async function parseCombinedMarksFile(
  file: File,
  details: MarksheetDetail[],
  evaluationType: ExamEvaluationType,
  expectedStudentCount = 0,
): Promise<CombinedMarksParseResult> {
  const sheet = await readSheet(file);
  const headerIndex = headerRowIndex(sheet);
  if (headerIndex < 0) {
    return {
      groups: [],
      errors: ['The sheet is empty.'],
      preview: { headers: [], rows: [], total: 0, hidden: 0 },
    };
  }

  const subjects = scopedSubjects(details, evaluationType);
  if (subjects.length === 0) {
    return {
      groups: [],
      errors: [`No subjects have ${evaluationType.toLowerCase()} marks configured.`],
      preview: buildCombinedPreview(sheet, headerIndex, { maxDataRows: expectedStudentCount }),
    };
  }

  const map = buildHeaderMap(sheet[headerIndex] ?? []);
  const errors: string[] = [];
  const roll = column(map, ['Roll Number', 'Roll No', 'Roll']);
  const studentName = requiredColumn(
    map,
    ['Student Name', 'Full Name', 'Name'],
    'Student Name',
    errors,
  );

  const subjectColumns = subjects.map((subject) => {
    const statusIndex = column(map, [`${subject.prefix} Status`, `${subject.prefix} Attendance Status`]);

    const components = subject.components.map((component) => {
      const label = evaluationColumnLabel(component);
      const index = column(map, [
        `${subject.prefix} ${label} (${component.maxMarks})`,
        `${subject.prefix} ${label}`,
        `${subject.prefix} ${component.name}`,
      ]);
      if (index < 0) errors.push(`Missing column: ${subject.prefix} · ${label}.`);
      return { component, index, label };
    });

    return { subject, statusIndex, components };
  });

  // Preview and validation use only the roster and subject columns. Any extra
  // helper columns in the workbook are display noise, not import data.
  const preview = buildCombinedPreview(sheet, headerIndex, {
    columnIndexes: previewColumnIndexes([
      roll,
      studentName,
      ...subjectColumns.flatMap((entry) => [
        entry.statusIndex,
        ...entry.components.map((component) => component.index),
      ]),
    ]),
    maxDataRows: expectedStudentCount,
  });

  if (errors.length > 0 || studentName < 0) {
    return { groups: [], errors, preview };
  }

  const groups: MarksImportGroup[] = subjectColumns.map((entry) => ({
    marksheetId: entry.subject.detail.id,
    subjectName: entry.subject.prefix,
    parsed: { rows: [], errors: [] },
  }));

  let dataRowsSeen = 0;
  for (let index = headerIndex + 1; index < sheet.length; index += 1) {
    const row = sheet[index] ?? [];
    if (isBlankRow(row)) continue;
    dataRowsSeen += 1;
    // Only the school's current roster is imported. Ignore stray rows users
    // leave below the exported student list instead of failing the whole file.
    if (expectedStudentCount > 0 && dataRowsSeen > expectedStudentCount) break;
    const rowNumber = index + 1;
    const name = cellText(row[studentName]);
    if (!name) {
      errors.push(`Row ${rowNumber}: Student Name is required.`);
      continue;
    }
    const rollNumber = roll >= 0 ? optionalValue(row[roll]) : undefined;

    subjectColumns.forEach((entry, subjectIndex) => {
      const prefix = entry.subject.prefix;
      const readings = entry.components.map((columnEntry) => readMarkCell(row[columnEntry.index]));
      const explicitRaw = entry.statusIndex >= 0 ? normalizeMarkStatus(row[entry.statusIndex]) : '';
      const explicitStatus = ['PRESENT', 'ABSENT', 'EXEMPTED'].includes(explicitRaw)
        ? explicitRaw
        : '';
      const hasData =
        (entry.statusIndex >= 0 && cellText(row[entry.statusIndex]) !== '') ||
        readings.some((reading) => reading.kind !== 'blank');
      if (!hasData) return;

      if (entry.statusIndex >= 0 && cellText(row[entry.statusIndex]) !== '' && !explicitStatus) {
        errors.push(
          `Row ${rowNumber} · ${prefix}: Status must be P, A/AB, E/ET, or left blank when using marks.`,
        );
        return;
      }

      let inferredStatus: 'PRESENT' | 'ABSENT' | 'EXEMPTED' | '' = '';
      if (readings.some((reading) => reading.kind === 'ABSENT')) inferredStatus = 'ABSENT';
      else if (readings.some((reading) => reading.kind === 'EXEMPTED')) inferredStatus = 'EXEMPTED';
      else if (readings.some((reading) => reading.kind === 'number')) inferredStatus = 'PRESENT';

      if (inferredStatus === 'ABSENT' && readings.some((reading) => reading.kind === 'EXEMPTED')) {
        errors.push(`Row ${rowNumber} · ${prefix}: use either AB or ET for all mark cells.`);
        return;
      }
      if (
        (inferredStatus === 'ABSENT' || inferredStatus === 'EXEMPTED') &&
        readings.some((reading) => reading.kind === 'number')
      ) {
        errors.push(
          `Row ${rowNumber} · ${prefix}: do not mix marks with AB/ET. Use marks for present, or AB/ET for all cells.`,
        );
        return;
      }

      const status = (explicitStatus || inferredStatus) as 'PRESENT' | 'ABSENT' | 'EXEMPTED' | '';
      if (!status) {
        errors.push(
          `Row ${rowNumber} · ${prefix}: enter marks, or use AB for absent / ET for exempted.`,
        );
        return;
      }
      if (status === 'EXEMPTED' && !entry.subject.detail.isOptional) {
        errors.push(
          `Row ${rowNumber} · ${prefix}: only optional subjects can be marked exempted (ET).`,
        );
        return;
      }

      let invalid = false;
      const values: Array<number | null> = [];

      entry.components.forEach((columnEntry, componentIndex) => {
        const reading = readings[componentIndex]!;

        if (reading.kind === 'invalid') {
          errors.push(
            `Row ${rowNumber} · ${prefix} · ${columnEntry.label}: "${reading.raw}" is not a valid mark. Use a number, AB, or ET.`,
          );
          invalid = true;
          values.push(null);
          return;
        }

        if (status === 'PRESENT') {
          if (reading.kind === 'number') {
            values.push(reading.value);
            return;
          }
          if (reading.kind === 'blank') {
            errors.push(
              `Row ${rowNumber} · ${prefix} · ${columnEntry.label}: mark is required for present students.`,
            );
          } else {
            errors.push(
              `Row ${rowNumber} · ${prefix} · ${columnEntry.label}: use a number for present students (or AB/ET if absent/exempted).`,
            );
          }
          invalid = true;
          values.push(null);
          return;
        }

        if (reading.kind === 'number') {
          errors.push(
            `Row ${rowNumber} · ${prefix} · ${columnEntry.label}: mark must be blank or ${status === 'ABSENT' ? 'AB' : 'ET'} for ${status.toLowerCase()} students.`,
          );
          invalid = true;
          values.push(null);
          return;
        }
        if (
          (status === 'ABSENT' && reading.kind === 'EXEMPTED') ||
          (status === 'EXEMPTED' && reading.kind === 'ABSENT')
        ) {
          errors.push(
            `Row ${rowNumber} · ${prefix} · ${columnEntry.label}: use ${status === 'ABSENT' ? 'AB' : 'ET'} for ${status.toLowerCase()} students.`,
          );
          invalid = true;
        }
        values.push(null);
      });

      if (invalid) return;

      groups[subjectIndex]!.parsed.rows.push({
        sourceRow: rowNumber,
        rollNumber,
        studentName: name,
        status,
        components: entry.components.map((columnEntry, componentIndex) => ({
          componentId: columnEntry.component.id,
          obtainedMarks: values[componentIndex] ?? null,
        })),
      });
    });
  }

  return { groups, errors, preview };
}

/* ------------------------------------------------------------------ */
/* Single subject / single evaluation marks import                     */
/* ------------------------------------------------------------------ */

/**
 * Prefilled sheet for one subject and one assessment component. Other
 * evaluations of the subject are intentionally not included.
 */
export function singleMarksTemplateTable(
  detail: MarksheetDetail,
  component: AssessmentComponent,
): ExcelSheetTable {
  const headers = [
    'Roll Number',
    'Student Name',
    'Status',
    `${component.name} (${component.maxMarks})`,
  ];
  const rows = detail.rows.map((row) => {
    const value =
      row.components.find((item) => item.componentId === component.id)?.obtainedMarks ?? null;
    let markCell: string | number = '';
    if (row.status === 'ABSENT') markCell = 'AB';
    else if (row.status === 'EXEMPTED') markCell = 'ET';
    else if (value !== null) markCell = value;
    return [
      row.rollNumber ?? '',
      row.studentName,
      row.status === 'PRESENT'
        ? 'PRESENT'
        : row.status === 'ABSENT'
          ? 'ABSENT'
          : row.status === 'EXEMPTED'
            ? 'EXEMPTED'
            : '',
      markCell,
    ];
  });

  return {
    headers,
    rows,
    fileName: `marks-${safeFileNamePart(component.name)}-${safeFileNamePart(detail.subject.code)}-${safeFileNamePart(detail.class.name)}.xlsx`,
    sheetName: 'Marks',
    instructions: [
      `Marks import sheet - ${detail.exam.name} / ${detail.class.name} / ${detail.subject.name} / ${component.name}`,
      '',
      `Only ${component.name} (max ${component.maxMarks}) is included. Other evaluations are left untouched.`,
      'One row per student. Roll Number and Student Name are used to match each student.',
      'Status is optional: P/PRESENT, A/AB/ABSENT or E/ET/EXEMPTED. Leave it blank when entering only marks.',
      'Enter marks for present students, or AB / ET in the mark cell for absent / exempted students.',
      'Leave both Status and the mark cell blank to skip a student.',
      'A row stays unresolved until every evaluation of the subject has marks.',
      'Do not rename the column headers. Rows left completely blank or beyond the class roster are ignored.',
    ],
  };
}

/** Parses a single-evaluation workbook into one partial import payload. */
export async function parseSingleMarksFile(
  file: File,
  detail: MarksheetDetail,
  component: AssessmentComponent,
  expectedStudentCount = 0,
): Promise<CombinedMarksParseResult> {
  const sheet = await readSheet(file);
  const headerIndex = headerRowIndex(sheet);
  if (headerIndex < 0) {
    return {
      groups: [],
      errors: ['The sheet is empty.'],
      preview: { headers: [], rows: [], total: 0, hidden: 0 },
    };
  }

  const map = buildHeaderMap(sheet[headerIndex] ?? []);
  const errors: string[] = [];
  const label = evaluationColumnLabel(component);
  const roll = column(map, ['Roll Number', 'Roll No', 'Roll']);
  const studentName = requiredColumn(
    map,
    ['Student Name', 'Full Name', 'Name'],
    'Student Name',
    errors,
  );
  const statusIndex = column(map, ['Status', 'Attendance Status']);
  const markIndex = column(map, [
    `${component.name} (${component.maxMarks})`,
    component.name,
    `${label} (${component.maxMarks})`,
    label,
  ]);
  if (markIndex < 0) errors.push(`Missing column: ${label} (${component.maxMarks}).`);

  const preview = buildCombinedPreview(sheet, headerIndex, {
    columnIndexes: previewColumnIndexes([roll, studentName, statusIndex, markIndex]),
    maxDataRows: expectedStudentCount,
  });

  if (errors.length > 0 || studentName < 0 || markIndex < 0) {
    return { groups: [], errors, preview };
  }

  const rows: Array<Record<string, unknown>> = [];
  let dataRowsSeen = 0;
  for (let index = headerIndex + 1; index < sheet.length; index += 1) {
    const row = sheet[index] ?? [];
    if (isBlankRow(row)) continue;
    dataRowsSeen += 1;
    if (expectedStudentCount > 0 && dataRowsSeen > expectedStudentCount) break;
    const rowNumber = index + 1;
    const name = cellText(row[studentName]);
    if (!name) {
      errors.push(`Row ${rowNumber}: Student Name is required.`);
      continue;
    }
    const rollNumber = roll >= 0 ? optionalValue(row[roll]) : undefined;
    const rawStatus = statusIndex >= 0 ? normalizeMarkStatus(row[statusIndex]) : '';
    if (rawStatus && !['PRESENT', 'ABSENT', 'EXEMPTED'].includes(rawStatus)) {
      errors.push(`Row ${rowNumber}: Status must be P, A/AB, E/ET, or left blank.`);
      continue;
    }

    const reading = readMarkCell(row[markIndex]);
    if (reading.kind === 'invalid') {
      errors.push(
        `Row ${rowNumber} · ${label}: "${reading.raw}" is not a valid mark. Use a number, AB, or ET.`,
      );
      continue;
    }

    const markStatus =
      reading.kind === 'ABSENT'
        ? 'ABSENT'
        : reading.kind === 'EXEMPTED'
          ? 'EXEMPTED'
          : reading.kind === 'number'
            ? 'PRESENT'
            : '';
    const status = rawStatus || markStatus;
    if (!status) continue;

    if (rawStatus && markStatus && rawStatus !== markStatus) {
      errors.push(
        `Row ${rowNumber}: Status (${rawStatus}) does not match the ${label} cell (${markStatus}).`,
      );
      continue;
    }

    if (status === 'PRESENT') {
      if (reading.kind !== 'number' || reading.value === null) {
        errors.push(`Row ${rowNumber} · ${label}: mark is required for a present student.`);
        continue;
      }
      if (reading.value < 0 || reading.value > component.maxMarks) {
        errors.push(
          `Row ${rowNumber} · ${label}: mark must be between 0 and ${component.maxMarks}.`,
        );
        continue;
      }
    } else if (status === 'EXEMPTED' && !detail.isOptional) {
      errors.push(`Row ${rowNumber}: only optional subjects can be marked exempted (ET).`);
      continue;
    }

    rows.push({
      sourceRow: rowNumber,
      rollNumber,
      studentName: name,
      status,
      components: [
        {
          componentId: component.id,
          obtainedMarks: status === 'PRESENT' ? reading.value : null,
        },
      ],
    });
  }

  return {
    groups: [
      {
        marksheetId: detail.id,
        subjectName: detail.subject.name,
        parsed: { rows, errors: [] },
      },
    ],
    errors,
    preview,
  };
}

export type CoScholasticTemplateRow = {
  rollNumber: string | null;
  studentName: string;
  grades: Record<string, string>;
};

export function coScholasticTemplateTable(
  activities: Array<{ name: string }>,
  rows: CoScholasticTemplateRow[] = [],
  context: { className?: string | null; academicYearName?: string | null } = {},
): ExcelSheetTable {
  const className = context.className?.trim() || '';
  const academicYear = context.academicYearName?.trim() || '';
  const fileNameParts = [
    'co-scholastic',
    className ? safeFileNamePart(className) : null,
    academicYear ? safeFileNamePart(academicYear) : null,
  ].filter(Boolean);

  return {
    headers: ['Roll Number', 'Student Name', ...activities.map((activity) => activity.name)],
    rows: rows.map((row) => [
      row.rollNumber ?? '',
      row.studentName,
      ...activities.map((activity) => row.grades[activity.name] ?? ''),
    ]),
    fileName: `${fileNameParts.join('-')}.xlsx`,
    sheetName: 'Co-scholastic',
    instructions: [
      'Co-scholastic prefilled import sheet',
      '',
      'Prefilled with student roll numbers, names and current grades where available.',
      'One student per row. Roll Number and Student Name are used to match students in the selected class.',
      'Enter A, B, C or D under each activity column. Leave a cell blank to skip that activity.',
      'Co-scholastic records never enter marks, exams or result calculation.',
      'Do not rename the column headers.',
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Parsers                                                             */
/* ------------------------------------------------------------------ */

export async function parseStudentsFile(file: File): Promise<ParsedImportRows> {
  const sheet = await readSheet(file);
  const headerIndex = headerRowIndex(sheet);
  if (headerIndex < 0) return { rows: [], errors: ['The sheet is empty.'] };
  const header = sheet[headerIndex] ?? [];
  const map = buildHeaderMap(header);
  const errors: string[] = [];

  const fullName = requiredColumn(map, ['Full Name', 'Student Name', 'Name'], 'Full Name', errors);
  const dob = requiredColumn(map, ['Date of Birth', 'DOB'], 'Date of Birth', errors);
  const gender = requiredColumn(map, ['Gender', 'Sex'], 'Gender', errors);
  const guardian = requiredColumn(map, ['Guardian Name', 'Parent Name', 'Guardian'], 'Guardian Name', errors);
  const roll = requiredColumn(map, ['Roll Number', 'Roll No', 'Roll'], 'Roll Number', errors);
  const mobile = requiredColumn(
    map,
    ['Mobile Number', 'Guardian Mobile', 'Parent Mobile', 'Mobile', 'Phone'],
    'Mobile Number',
    errors,
  );
  const address = requiredColumn(map, ['Address', 'Home Address'], 'Address', errors);
  const email = column(map, ['Guardian Email', 'Parent Email', 'Email']);

  if (errors.length > 0) return { rows: [], errors };

  const rows: Array<Record<string, unknown>> = [];
  const invalidRows = new Set<number>();
  for (let index = headerIndex + 1; index < sheet.length; index += 1) {
    const row = sheet[index] ?? [];
    if (isBlankRow(row)) continue;
    const rowNumber = index + 1;
    const values = {
      sourceRow: rowNumber,
      fullName: cellText(row[fullName]),
      dateOfBirth: normalizeDate(row[dob]),
      gender: normalizeGender(row[gender]),
      guardianName: cellText(row[guardian]),
      guardianMobile: cellText(row[mobile]),
      address: cellText(row[address]),
      email: email >= 0 ? optionalValue(row[email]) : undefined,
      rollNumber: roll >= 0 ? optionalValue(row[roll]) : undefined,
    };
    rows.push(values);
    if (!validateStudentImportRow(values, rowNumber, errors)) invalidRows.add(rowNumber);
  }

  const firstRollRow = new Map<string, number>();
  for (const values of rows) {
    const rowNumber = Number(values.sourceRow);
    if (invalidRows.has(rowNumber)) continue;
    const rollNumber = String(values.rollNumber ?? '').trim();
    if (!rollNumber) continue;
    const first = firstRollRow.get(rollNumber);
    if (first !== undefined) {
      const name = String(values.fullName ?? '').trim();
      errors.push(
        `Row ${rowNumber} · Roll ${rollNumber} · ${name || 'Name missing'}: roll number also appears on row ${first}.`,
      );
    } else {
      firstRollRow.set(rollNumber, rowNumber);
    }
  }

  return { rows, errors };
}

export async function parseMarksFile(
  file: File,
  components: AssessmentComponent[],
): Promise<ParsedImportRows> {
  const sheet = await readSheet(file);
  const headerIndex = headerRowIndex(sheet);
  if (headerIndex < 0) return { rows: [], errors: ['The sheet is empty.'] };
  const header = sheet[headerIndex] ?? [];
  const map = buildHeaderMap(header);
  const errors: string[] = [];

  const roll = column(map, ['Roll Number', 'Roll No', 'Roll']);
  const studentName = requiredColumn(map, ['Student Name', 'Full Name', 'Name'], 'Student Name', errors);
  const status = column(map, ['Status', 'Attendance Status']);

  const componentColumns = components.map((component) => ({
    component,
    index: column(map, [component.name]),
  }));
  for (const entry of componentColumns) {
    if (entry.index < 0) errors.push(`Missing column for component: ${entry.component.name}.`);
  }
  if (errors.length > 0) return { rows: [], errors };

  const rows: Array<Record<string, unknown>> = [];
  for (let index = headerIndex + 1; index < sheet.length; index += 1) {
    const row = sheet[index] ?? [];
    if (isBlankRow(row)) continue;
    const rowNumber = index + 1;
    const statusValue = status >= 0 ? normalizeMarkStatus(row[status]) : '';
    if (
      statusValue !== '' &&
      !['PRESENT', 'ABSENT', 'EXEMPTED'].includes(statusValue)
    ) {
      errors.push(`Row ${rowNumber}: status must be P, A or E.`);
      continue;
    }

    let hasValue = statusValue !== '';
    const values: Array<number | null> = [];
    let rowInvalid = false;
    for (const entry of componentColumns) {
      const parsed = readNumberCell(row[entry.index]);
      if (parsed.error) {
        errors.push(`Row ${rowNumber}: ${entry.component.name} — ${parsed.error}`);
        rowInvalid = true;
      }
      if (parsed.value !== null) hasValue = true;
      values.push(parsed.value);
    }
    if (rowInvalid) continue;
    if (!hasValue) continue;

    let finalStatus = statusValue;
    if (!finalStatus) finalStatus = 'PRESENT';
    const normalizedValues =
      finalStatus === 'ABSENT' || finalStatus === 'EXEMPTED'
        ? values.map(() => null)
        : values;

    rows.push({
      sourceRow: rowNumber,
      rollNumber: roll >= 0 ? optionalValue(row[roll]) : undefined,
      studentName: cellText(row[studentName]),
      status: finalStatus,
      components: components.map((component, componentIndex) => ({
        componentId: component.id,
        obtainedMarks: normalizedValues[componentIndex] ?? null,
      })),
    });
  }
  return { rows, errors };
}

export async function parseCoScholasticFile(
  file: File,
  activities: Array<{ id: string; name: string }>,
): Promise<ParsedImportRows> {
  const sheet = await readSheet(file);
  const headerIndex = headerRowIndex(sheet);
  if (headerIndex < 0) return { rows: [], errors: ['The sheet is empty.'] };
  const header = sheet[headerIndex] ?? [];
  const map = buildHeaderMap(header);
  const errors: string[] = [];

  const roll = column(map, ['Roll Number', 'Roll No', 'Roll']);
  const studentName = requiredColumn(map, ['Student Name', 'Full Name', 'Name'], 'Student Name', errors);
  const activityColumns = activities.map((activity) => ({
    activity,
    index: column(map, [activity.name]),
  }));
  for (const entry of activityColumns) {
    if (entry.index < 0) errors.push(`Missing column for activity: ${entry.activity.name}.`);
  }
  if (errors.length > 0) return { rows: [], errors };

  const rows: Array<Record<string, unknown>> = [];
  for (let index = headerIndex + 1; index < sheet.length; index += 1) {
    const row = sheet[index] ?? [];
    if (isBlankRow(row)) continue;
    const grades: Array<{ activityId: string; grade: CoScholasticGrade }> = [];
    for (const entry of activityColumns) {
      const value = cellText(row[entry.index]).toUpperCase();
      if (!value) continue;
      if (!['A', 'B', 'C', 'D'].includes(value)) {
        errors.push(
          `Row ${index + 1}: ${entry.activity.name} must be A, B, C or D (received "${value}").`,
        );
        continue;
      }
      grades.push({ activityId: entry.activity.id, grade: value as CoScholasticGrade });
    }
    if (grades.length === 0) continue;
    rows.push({
      sourceRow: index + 1,
      rollNumber: roll >= 0 ? optionalValue(row[roll]) : undefined,
      studentName: cellText(row[studentName]),
      grades,
    });
  }
  return { rows, errors };
}

