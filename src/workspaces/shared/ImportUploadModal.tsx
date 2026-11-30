import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  MapPin,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button.js';
import { ErrorBanner, Pill } from '../../components/ui/Feedback.js';
import { Modal } from '../../components/ui/Modal.js';
import type { ImportResult, ImportType, MarksheetDetail } from '../../types/domain.js';
import type { ImportPreviewTable, ParsedImportRows } from '../../utils/import-excel.js';
import { Spinner } from '../../components/motion/Spinner.js';

const PREVIEW_ROW_LIMIT = 50;

const REQUIRED_COLUMNS: Record<ImportType, string[]> = {
  STUDENTS: [
    'Full Name',
    'Date of Birth',
    'Gender',
    'Guardian Name',
    'Mobile Number',
    'Address',
    'Roll Number',
  ],
  MARKS: ['Roll Number', 'Student Name'],
};

interface PreviewTable {
  headers: string[];
  rows: string[][];
  total: number;
  hidden: number;
}

export interface ImportUploadModalProps {
  open: boolean;
  onClose: () => void;
  type: ImportType;
  typeLabel: string;
  contextSummary: string;
  contextForm?: ReactNode;
  fileName: string | null;
  fileSize: number | null;
  parsed: ParsedImportRows | null;
  preview?: ImportPreviewTable | null;
  requiredColumns?: string[];
  parseErrors: string[];
  parseLoading: boolean;
  marksheet: MarksheetDetail | null;
  importError?: unknown;
  importPending?: boolean;
  result?: ImportResult | null;
  /** Optional action shown after a result. */
  resultAction?: ReactNode;
  canSubmit: boolean;
  uploadDisabled?: boolean;
  onSelectFile: (file: File) => void;
  onRemoveFile: () => void;
  /** Opens the preview/export modal. */
  onExport: () => void;
  onSubmit: () => void;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function buildPreview(
  type: ImportType,
  parsed: ParsedImportRows | null,
  marksheet: MarksheetDetail | null,
): PreviewTable | null {
  if (!parsed) return null;

  const sourceRows = parsed.rows.map(record);
  const visibleRows = sourceRows.slice(0, PREVIEW_ROW_LIMIT);
  let headers: string[] = [];
  let rows: string[][] = [];

  if (type === 'STUDENTS') {
    headers = [
      'Full name',
      'Date of birth',
      'Gender',
      'Guardian',
      'Mobile number',
      'Address',
      'Guardian Email',
      'Roll no.',
    ];
    rows = visibleRows.map((row) => [
      text(row.fullName),
      text(row.dateOfBirth),
      text(row.gender),
      text(row.guardianName),
      text(row.guardianMobile),
      text(row.address),
      text(row.email),
      text(row.rollNumber),
    ]);
  } else {
    const components = marksheet?.components ?? [];
    const evaluationLabel = (component: (typeof components)[number]) =>
      component.type === 'WRITTEN'
        ? 'Written'
        : component.type === 'ORAL'
          ? 'Oral'
          : component.name;
    headers = ['Roll no.', 'Student', ...components.map(evaluationLabel)];
    rows = visibleRows.map((row) => {
      const values = new Map(
        list(row.components).map((entry) => {
          const component = record(entry);
          return [text(component.componentId), component.obtainedMarks] as const;
        }),
      );
      return [
        text(row.rollNumber),
        text(row.studentName),
        ...components.map((component) => text(values.get(component.id))),
      ];
    });
  }

  return {
    headers,
    rows,
    total: sourceRows.length,
    hidden: Math.max(0, sourceRows.length - visibleRows.length),
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function CountStat({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-white/70 bg-white/75 px-3 py-2 shadow-sm backdrop-blur-sm">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">{label}</p>
      <p
        className={`mt-0.5 text-lg font-bold tabular-nums ${
          highlight ? 'text-rose-600' : 'text-[#0F172A]'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export function ImportUploadModal({
  open,
  onClose,
  type,
  typeLabel,
  contextSummary,
  contextForm,
  fileName,
  fileSize,
  parsed,
  preview: previewProp = null,
  requiredColumns: requiredColumnsProp,
  parseErrors,
  parseLoading,
  marksheet,
  importError,
  importPending = false,
  result = null,
  resultAction,
  canSubmit,
  uploadDisabled = false,
  onSelectFile,
  onRemoveFile,
  onExport,
  onSubmit,
}: ImportUploadModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const computedPreview = useMemo(
    () => buildPreview(type, parsed, marksheet),
    [type, parsed, marksheet],
  );
  const preview = previewProp ?? computedPreview;
  const computedRequiredColumns =
    type === 'MARKS'
      ? [
          ...REQUIRED_COLUMNS.MARKS,
          ...(marksheet
            ? marksheet.components.map((component) =>
                component.type === 'WRITTEN'
                  ? 'Written'
                  : component.type === 'ORAL'
                    ? 'Oral'
                    : component.name,
              )
            : ['Subject columns']),
        ]
      : REQUIRED_COLUMNS[type];
  const requiredColumns = requiredColumnsProp ?? computedRequiredColumns;

  function chooseFile() {
    if (parseLoading || uploadDisabled) return;
    inputRef.current?.click();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (parseLoading || uploadDisabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  }

  const ready = Boolean(parsed && parsed.rows.length > 0 && parseErrors.length === 0);
  const requirementsSpacing = contextSummary ? 'mt-3' : 'mt-2.5';
  const succeeded = Boolean(result && result.errors.length === 0 && result.importedRows > 0);
  const title = result
    ? succeeded
      ? 'Import complete'
      : 'Import needs attention'
    : `Import ${typeLabel.toLowerCase()}`;
  const modalDescription = result
    ? undefined
    : 'Upload a spreadsheet, preview the rows, then import. Every row is validated before anything is written.';
  const statusLabel = succeeded ? 'Import complete' : 'Rows need attention';
  const statusMessage = succeeded
    ? 'The validated rows are now live.'
    : 'No rows were written. Fix the issues below and try again.';
  const statusTone = succeeded
    ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-emerald-900'
    : 'border-rose-200 bg-gradient-to-br from-rose-50 to-white text-rose-900';
  const statusIconTone = succeeded
    ? 'bg-emerald-100 text-emerald-600'
    : 'bg-rose-100 text-rose-600';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={title}
      description={modalDescription}
      icon={<FileSpreadsheet className="h-5 w-5" />}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={onSubmit}
            disabled={!canSubmit || importPending}
          >
            <FileUp className="h-4 w-4" />
            {importPending ? 'Validating & importing…' : 'Import rows'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {result && (
          <div className="space-y-4">
            <div className={`relative overflow-hidden rounded-2xl border p-4 shadow-sm sm:p-5 ${statusTone}`}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-current opacity-[0.06] blur-2xl"
              />
              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${statusIconTone}`}
                  >
                    {succeeded ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-bold">{statusLabel}</p>
                    <p className="mt-0.5 text-[11px] font-medium opacity-70">
                      {result.marksheetId ? 'Marks import' : 'Student import'}
                    </p>
                  </div>
                </div>
                <Pill tone={succeeded ? 'success' : 'danger'}>
                  {succeeded ? 'COMPLETED' : 'VALIDATION FAILED'}
                </Pill>
              </div>
              <div
                className={`relative mt-4 grid grid-cols-2 gap-2 ${result.updatedRows !== undefined ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}
              >
                <CountStat label="Rows" value={result.totalRows} />
                <CountStat label="Imported" value={result.importedRows} />
                {result.updatedRows !== undefined && (
                  <CountStat label="Updated" value={result.updatedRows} />
                )}
                <CountStat
                  label="Problems"
                  value={result.errors.length}
                  highlight={result.errors.length > 0}
                />
              </div>
              <p className="relative mt-3 text-xs font-medium opacity-80">{statusMessage}</p>
              {resultAction && (
                <div className="relative mt-3 flex justify-end">{resultAction}</div>
              )}
            </div>

            {result.errors.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">
                      {result.errors.length} spreadsheet problem{result.errors.length === 1 ? '' : 's'}
                    </p>
                    <ul className="mt-1.5 max-h-40 list-inside list-disc space-y-0.5 overflow-y-auto text-[11px] text-amber-800">
                      {result.errors.slice(0, 20).map((error, index) => (
                        <li key={`${error.code}-${error.row}-${index}`}>
                          {error.row > 0 ? `Row ${error.row}` : 'Request'}
                          {error.column ? ` · ${error.column}` : ''}: {error.message}
                        </li>
                      ))}
                      {result.errors.length > 20 && (
                        <li>And {result.errors.length - 20} more problems.</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            )}
            {importError ? (
              <ErrorBanner error={importError} title="The import could not be completed" />
            ) : null}
          </div>
        )}
        {contextForm}

            <section className="relative overflow-hidden rounded-2xl border border-[#D7ECE8] bg-gradient-to-br from-white via-white to-teal-50/70 p-4 shadow-[0_12px_32px_-22px_rgba(15,118,110,0.55)] sm:p-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-teal-200/40 blur-2xl"
              />
              <div className="relative">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F766E] text-white shadow-sm">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#0F766E]">
                    {contextSummary ? 'Import destination' : 'Sheet requirements'}
                  </p>
                </div>
                {contextSummary && (
                  <p className="mt-2 text-base font-bold tracking-tight text-[#0F172A] sm:text-lg">
                    {contextSummary}
                  </p>
                )}
                <div
                  className={`${requirementsSpacing} flex flex-wrap items-center gap-1.5 border-t border-teal-100 pt-3`}
                >
                  <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                    Required columns
                  </span>
                  {requiredColumns.map((column, index) => (
                    <span
                      key={`${column}-${index}`}
                      className="rounded-full border border-teal-200/80 bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 shadow-sm"
                    >
                      {column}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <div className="grid gap-3 sm:grid-cols-2">
              <div
                role="button"
                tabIndex={uploadDisabled ? -1 : 0}
                aria-label="Choose an Excel spreadsheet"
                aria-disabled={uploadDisabled}
                onClick={chooseFile}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    chooseFile();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!uploadDisabled) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`group flex h-44 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-sm transition-all ${
                  uploadDisabled
                    ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] opacity-60'
                    : dragging
                      ? 'cursor-pointer border-[#0F766E] bg-teal-50 shadow-lg shadow-teal-900/10'
                      : 'cursor-pointer border-[#CBD5E1] bg-white hover:-translate-y-0.5 hover:border-[#0F766E]/50 hover:shadow-lg hover:shadow-teal-900/5'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#94A3B8]">
                    01 · Source
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-50 to-white text-[#0F766E] ring-1 ring-teal-100 transition-colors group-hover:from-[#0F766E] group-hover:to-teal-600 group-hover:text-white">
                    {parseLoading ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {parseLoading
                      ? 'Reading spreadsheet…'
                      : fileName
                        ? 'Replace spreadsheet'
                        : 'Upload spreadsheet'}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Drag and drop or{' '}
                    <span className="font-semibold text-[#0F766E]">browse</span>
                  </p>
                  <p className="mt-1.5 text-[10px] text-[#94A3B8]">XLSX, XLS or CSV · up to 10 MB</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onExport}
                className="group flex h-44 flex-col justify-between overflow-hidden rounded-2xl border border-[#CBD5E1] bg-gradient-to-br from-[#F8FAFC] to-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#0F766E]/50 hover:shadow-lg hover:shadow-teal-900/5"
              >
                <div className="flex items-start justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#94A3B8]">
                    02 — Export preview
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#0F766E] shadow-sm ring-1 ring-slate-200 transition-colors group-hover:bg-[#0F766E] group-hover:text-white">
                    <Download className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Export Excel</p>
                  <p className="mt-1 text-xs text-[#64748B]">Preview current data, then export the sheet</p>
                  <p className="mt-1.5 text-[10px] text-[#94A3B8]">Edit values and upload to import</p>
                </div>
              </button>

              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                disabled={uploadDisabled}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) onSelectFile(file);
                }}
              />
            </div>

            {fileName && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="min-w-0 max-w-full flex-1 truncate text-xs font-semibold text-emerald-900">
                    {fileName}
                  </span>
                  {fileSize !== null && (
                    <span className="shrink-0 text-[11px] text-emerald-700">
                      {formatFileSize(fileSize)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRemoveFile}
                  disabled={parseLoading}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove file
                </button>
              </div>
            )}

            {parseLoading && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]">
                <Spinner className="h-3.5 w-3.5 text-[#0F766E]" />
                Reading the first sheet and checking headers…
              </div>
            )}

            {parseErrors.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">Spreadsheet needs attention</p>
                    <ul className="mt-1.5 max-h-40 list-inside list-disc space-y-0.5 overflow-y-auto text-[11px] text-amber-800">
                      {parseErrors.slice(0, 20).map((error, index) => (
                        <li key={`${error}-${index}`}>{error}</li>
                      ))}
                      {parseErrors.length > 20 && <li>And {parseErrors.length - 20} more problems.</li>}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {importError && !result ? (
              <ErrorBanner error={importError} title="The spreadsheet could not be imported" />
            ) : null}

            {preview && preview.total > 0 && (
              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F6] bg-gradient-to-r from-[#F8FAFC] to-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
                    <h3 className="text-xs font-bold text-[#0F172A]">Preview</h3>
                    <span className="text-[11px] text-[#64748B]">{preview.total} rows parsed</span>
                  </div>
                  {ready && (
                    <Pill tone="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Ready to validate
                    </Pill>
                  )}
                </div>
                <div className="max-h-80 overflow-auto">
                  <table className="min-w-full divide-y divide-[#E2E8F0]">
                    <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                      <tr>
                        {preview.headers.map((header, index) => (
                          <th
                            key={`${header}-${index}`}
                            className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-[#64748B]"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] bg-white">
                      {preview.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="hover:bg-[#F8FAFC]">
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              className="whitespace-nowrap px-3 py-2 text-[11px] text-[#334155]"
                            >
                              {cell === '' ? '—' : cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {preview.hidden > 0 && (
                  <div className="border-t border-[#EEF2F6] bg-[#F8FAFC] px-4 py-2 text-[11px] text-[#64748B]">
                    Showing the first {PREVIEW_ROW_LIMIT} of {preview.total} rows.
                  </div>
                )}
              </div>
            )}

            {parsed && parsed.rows.length === 0 && parseErrors.length === 0 && (
              <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]">
                No data rows were found. Add rows in the prefilled sheet and try again.
              </p>
            )}
      </div>
    </Modal>
  );
}
