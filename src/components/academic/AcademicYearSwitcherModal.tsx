import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../ui/Feedback.js';
import { Modal } from '../ui/Modal.js';
import { AcademicYearFormModal } from './AcademicYearModals.js';
import { DeleteAcademicYearModal } from './AcademicYearManagementModals.js';
import { useAcademicYears } from '../../hooks/useAcademicYears.js';
import type { AcademicYear } from '../../types/domain.js';
import { formatDate } from '../../utils/format.js';

const STATUS_ORDER: Record<AcademicYear['status'], number> = {
  ACTIVE: 0,
  PLANNED: 1,
  CLOSED: 2,
};

function statusTone(status: AcademicYear['status']): 'success' | 'info' | 'neutral' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'PLANNED') return 'info';
  return 'neutral';
}

export function AcademicYearSwitcherModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [deleting, setDeleting] = useState<AcademicYear | null>(null);
  const yearsQuery = useAcademicYears(open);

  useEffect(() => {
    if (!open) {
      setCreateOpen(false);
      setEditing(null);
      setDeleting(null);
    }
  }, [open]);

  const years = yearsQuery.data ?? [];
  const orderedYears = [...years].sort((a, b) => {
    const statusDelta = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDelta !== 0) return statusDelta;
    return b.startDate.localeCompare(a.startDate);
  });
  const listOpen = open && !createOpen && !editing && !deleting;

  const selectYear = (year: AcademicYear) => {
    if (year.status === 'ACTIVE') onClose();
  };

  return (
    <>
      <Modal
        open={listOpen}
        title="Academic year"
        description="Choose the year used for new records, or create and manage sessions without leaving this screen."
        icon={<CalendarDays className="h-5 w-5" />}
        onClose={onClose}
        footer={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New academic year
          </Button>
        }
      >
        <div className="space-y-4">
          {yearsQuery.isLoading && <LoadingState label="Loading academic years…" />}

          {yearsQuery.error && (
            <ErrorBanner
              error={yearsQuery.error}
              onRetry={() => void yearsQuery.refetch()}
            />
          )}

          {!yearsQuery.isLoading && !yearsQuery.error && years.length === 0 && (
            <EmptyState
              icon={CalendarDays}
              title="No academic year configured"
              description="Create the first session, then activate it so classes and students can use it."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create academic year
                </Button>
              }
            />
          )}

          {orderedYears.length > 0 && (
            <div className="space-y-2">
              {orderedYears.map((year) => {
                const isActive = year.status === 'ACTIVE';
                const isClosed = year.status === 'CLOSED';
                return (
                  <div
                    key={year.id}
                    className={`rounded-xl border transition-colors ${
                      isActive
                        ? 'border-[#0F766E]/40 bg-teal-50/60'
                        : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                    } ${isClosed ? 'opacity-75' : ''}`}
                  >
                    <button
                      type="button"
                      disabled={!isActive}
                      onClick={() => selectYear(year)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`flex w-full items-start gap-3 px-3.5 py-3 text-left ${
                        isActive ? 'hover:bg-[#F8FAFC]' : 'cursor-default'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          isActive
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        <CalendarDays className="h-4 w-4" />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">{year.name}</span>
                          <Pill tone={statusTone(year.status)}>
                            {year.status === 'ACTIVE'
                              ? 'Active'
                              : year.status === 'PLANNED'
                                ? 'Planned'
                                : 'Closed'}
                          </Pill>
                        </span>
                        <span className="mt-1 block text-[11px] text-[#64748B]">
                          {formatDate(year.startDate)} – {formatDate(year.endDate)}
                        </span>
                        <span
                          className={`mt-1 block text-[11px] ${
                            isActive
                              ? 'font-semibold text-[#0F766E]'
                              : isClosed
                                ? 'text-[#94A3B8]'
                                : 'text-[#475569]'
                          }`}
                        >
                          {isActive
                            ? 'Currently active across the workspace'
                            : isClosed
                              ? 'Closed session'
                              : 'Not active'}
                        </span>
                      </span>

                      <span className="mt-1.5 shrink-0 text-[#94A3B8]">
                        {isActive ? (
                          <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
                        ) : isClosed ? (
                          <Lock className="h-4 w-4" />
                        ) : null}
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-1 border-t border-[#E2E8F0] px-2.5 py-1.5">
                      <Button size="xs" variant="ghost" onClick={() => setEditing(year)}>
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50"
                        onClick={() => setDeleting(year)}
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </Modal>

      {open && createOpen && (
        <AcademicYearFormModal
          open
          onClose={() => setCreateOpen(false)}
          onSaved={() => setCreateOpen(false)}
        />
      )}

      {open && editing && (
        <AcademicYearFormModal
          open
          year={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}

      {open && deleting && (
        <DeleteAcademicYearModal
          year={deleting}
          onClose={() => setDeleting(null)}
          onSaved={() => setDeleting(null)}
        />
      )}
    </>
  );
}
