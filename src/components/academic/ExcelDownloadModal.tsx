import { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '../ui/Button.js';
import { ErrorBanner, LoadingState } from '../ui/Feedback.js';
import { Modal } from '../ui/Modal.js';
import { exportExcelSheet, type ExcelSheetData } from '../../utils/excel-export.js';

export interface ExcelExportOption {
  value: string;
  label: string;
}

interface ExcelDownloadModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  options?: ExcelExportOption[];
  loadSheet: (option?: string) => Promise<ExcelSheetData>;
  onExported?: () => void;
}

const PREVIEW_ROW_LIMIT = 50;

export function ExcelDownloadModal({
  open,
  onClose,
  title,
  description,
  options = [],
  loadSheet,
  onExported,
}: ExcelDownloadModalProps) {
  const loadSheetRef = useRef(loadSheet);
  loadSheetRef.current = loadSheet;

  const [option, setOption] = useState<string | undefined>(options[0]?.value);
  const [data, setData] = useState<ExcelSheetData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const effectiveOption = options.some((item) => item.value === option)
    ? option
    : options[0]?.value;

  useEffect(() => {
    if (!open) {
      setData(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    loadSheetRef
      .current(effectiveOption)
      .then((sheet) => {
        if (active) setData(sheet);
      })
      .catch((cause: unknown) => {
        if (active) {
          setData(null);
          setError(cause);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, effectiveOption, reloadCount]);

  async function handleExport() {
    if (!data) return;
    setExporting(true);
    try {
      await exportExcelSheet(data.table);
      onExported?.();
      onClose();
    } catch (cause) {
      setError(cause);
    } finally {
      setExporting(false);
    }
  }

  const preview = data?.preview;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={title}
      description={description ?? 'Review the columns and data before exporting the spreadsheet.'}
      icon={<FileSpreadsheet className="h-5 w-5" />}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            onClick={() => void handleExport()}
            disabled={!data || loading}
            loading={exporting}
          >
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {options.length > 1 && (
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
              Sheet to export
            </p>
            <div className="flex flex-wrap gap-2">
              {options.map((item) => {
                const selected = effectiveOption === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setOption(item.value)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E]/50 hover:bg-teal-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {loading && <LoadingState label="Preparing spreadsheet preview…" />}
        {Boolean(error) && (
          <ErrorBanner
            error={error}
            title="The spreadsheet could not be prepared"
            onRetry={() => setReloadCount((count) => count + 1)}
          />
        )}

        {data && !loading && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-2">
              <p className="text-[11px] font-semibold text-[#0F766E]">
                {data.table.fileName}
              </p>
              <p className="text-[11px] text-[#475569]">
                {preview!.total} row{preview!.total === 1 ? '' : 's'} · {preview!.headers.length}{' '}
                columns
              </p>
            </div>
            <p className="text-[11px] text-[#64748B]">
              This preview uses the same columns and data as the uploaded sheet. Edit the file after
              exporting and upload it again to import changes.
            </p>

            {preview!.total === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center text-xs font-medium text-[#64748B]">
                No data rows are available for this selection.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
                <div className="max-h-[55dvh] min-h-0 overflow-auto overscroll-contain">
                  <table className="min-w-full divide-y divide-[#E2E8F0]">
                    <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                      <tr>
                        {preview!.headers.map((header, index) => (
                          <th
                            key={`${header}-${index}`}
                            className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-[#64748B]"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F6] bg-white">
                      {preview!.rows.map((row, rowIndex) => (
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
                {preview!.hidden > 0 && (
                  <div className="border-t border-[#EEF2F6] bg-[#F8FAFC] px-4 py-2 text-[11px] text-[#64748B]">
                    Showing the first {PREVIEW_ROW_LIMIT} of {preview!.total} rows. All rows are
                    included in the exported file.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
