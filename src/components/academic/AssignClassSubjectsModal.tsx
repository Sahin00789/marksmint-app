import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Search } from 'lucide-react';
import { Button } from '../ui/Button.js';
import { TextInput } from '../ui/Form.js';
import { Modal } from '../ui/Modal.js';
import { ConfirmDialog } from '../ui/ConfirmDialog.js';
import { ErrorBanner } from '../ui/Feedback.js';
import { classApi } from '../../services/endpoints/academic.api.js';
import type { ClassSubject, SchoolClass, Subject } from '../../types/domain.js';

/** Class-level academic subject assignment, shared by curriculum and exam setup. */
export function AssignClassSubjectsModal({
  open,
  classRow,
  academicYearId,
  focusId,
  subjects,
  assigned,
  onClose,
}: {
  open: boolean;
  classRow: SchoolClass;
  academicYearId?: string;
  focusId?: string;
  subjects: Subject[];
  assigned: ClassSubject[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const focusRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open || !focusId) return;
    focusRef.current?.scrollIntoView({ block: 'nearest' });
  }, [open, focusId]);

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(assigned.map((item) => item.subjectId)),
  );
  const [optional, setOptional] = useState<Set<string>>(
    () => new Set(assigned.filter((item) => item.isOptional).map((item) => item.subjectId)),
  );
  const [counted, setCounted] = useState<Set<string>>(
    () =>
      new Set(
        assigned
          .filter((item) => item.isOptional && item.countInAggregate)
          .map((item) => item.subjectId),
      ),
  );
  const [confirmRemoval, setConfirmRemoval] = useState<ClassSubject[] | null>(null);

  const assignedIds = new Set(assigned.map((item) => item.subjectId));
  const removedSubjects = assigned.filter((item) => !selected.has(item.subjectId));
  const visibleSubjects = subjects.filter((subject) => {
    if (subject.status !== 'ACTIVE' && !assignedIds.has(subject.id)) return false;
    const term = search.trim().toLowerCase();
    return (
      !term ||
      subject.name.toLowerCase().includes(term) ||
      subject.code.toLowerCase().includes(term)
    );
  });

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
        setOptional((values) => {
          const updated = new Set(values);
          updated.delete(id);
          return updated;
        });
        setCounted((values) => {
          const updated = new Set(values);
          updated.delete(id);
          return updated;
        });
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleOptional = (id: string) => {
    setOptional((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
        setCounted((values) => {
          const updated = new Set(values);
          updated.delete(id);
          return updated;
        });
      } else {
        next.add(id);
        setCounted((values) => new Set(values).add(id));
      }
      return next;
    });
  };

  const toggleCounted = (id: string) => {
    setCounted((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!academicYearId) throw new Error('Set an active academic year before assigning.');
      const existing = new Map(assigned.map((item) => [item.subjectId, item]));
      await classApi.saveSubjects(classRow.id, {
        academicYearId,
        subjects: [...selected].map((subjectId) => {
          const row = existing.get(subjectId);
          const isOptional = optional.has(subjectId);
          return {
            subjectId,
            isOptional,
            // Compulsory subjects always count; only optional ones can be opted out.
            countInAggregate: isOptional ? counted.has(subjectId) : true,
            ...(row ? { displayOrder: row.displayOrder } : {}),
          };
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['class-subjects'] });
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      // Removing a subject also clears its exam setup, marks and drafts.
      void queryClient.invalidateQueries({ queryKey: ['examinations'] });
      void queryClient.invalidateQueries({ queryKey: ['examination'] });
      // Readiness and publication summaries are derived from the erased exam setup.
      void queryClient.invalidateQueries({ queryKey: ['results'] });
      void queryClient.invalidateQueries({ queryKey: ['marksheets'] });
      void queryClient.invalidateQueries({ queryKey: ['marksheet'] });
      void queryClient.invalidateQueries({ queryKey: ['student-subjects'] });
      void queryClient.invalidateQueries({ queryKey: ['teacher-subject-assignments'] });
      onClose();
    },
  });

  const requestSave = () => {
    if (removedSubjects.length > 0) {
      mutation.reset();
      setConfirmRemoval(removedSubjects);
      return;
    }
    mutation.mutate();
  };

  const removedLabel = (confirmRemoval ?? [])
    .map((item) => `${item.subjectName} (${item.subjectCode})`)
    .join(', ');

  return (
    <>
      <Modal
        open={open}
        icon={<BookOpen className="h-5 w-5" />}
        title="Assign subjects"
        description={`Choose academic subjects for ${classRow.name}. Co-curricular activities are assigned separately.`}
        onClose={onClose}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              loading={mutation.isPending}
              disabled={!academicYearId}
              onClick={requestSave}
            >
              Save assignments
            </Button>
          </>
        }
      >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        {!academicYearId && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No active academic year is configured, so assignments cannot be saved yet.
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <TextInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search academic subjects"
            className="rounded-xl bg-[#F8FAFC] pl-10"
            aria-label="Search academic subjects to assign"
          />
        </div>

        <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
          {visibleSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] px-4 py-8 text-center text-xs text-[#64748B]">
              No subjects match this search.
            </div>
          ) : (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                <BookOpen className="h-3 w-3" /> Academic subjects
              </div>
              <div className="space-y-1.5">
                {visibleSubjects.map((subject) => {
                  const isSelected = selected.has(subject.id);
                  const isFocused = subject.id === focusId;
                  return (
                    <div
                      key={subject.id}
                      ref={isFocused ? focusRef : undefined}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                        isSelected
                          ? 'border-teal-200 bg-gradient-to-r from-teal-50/80 to-white'
                          : 'border-[#EEF2F6] bg-white hover:border-teal-100 hover:bg-[#F8FAFC]'
                      } ${isFocused ? 'ring-2 ring-[#0F766E]/40 shadow-md' : ''}`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggle(subject.id)}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0F766E]"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[#0F172A]">
                            {subject.name}
                          </span>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">
                            {subject.code}
                            {subject.status !== 'ACTIVE' && ' · archived'}
                          </span>
                        </span>
                      </label>
                      {isSelected && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleOptional(subject.id)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                              optional.has(subject.id)
                                ? 'bg-teal-100 text-[#0F766E] ring-1 ring-teal-300'
                                : 'bg-white text-[#94A3B8] ring-1 ring-[#E2E8F0] hover:text-[#475569]'
                            }`}
                          >
                            Optional
                          </button>
                          {optional.has(subject.id) && (
                            <button
                              type="button"
                              onClick={() => toggleCounted(subject.id)}
                              title="Include this optional subject in the grand total and overall percentage"
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                                counted.has(subject.id)
                                  ? 'bg-sky-100 text-[#0369A1] ring-1 ring-sky-300'
                                  : 'bg-white text-[#94A3B8] ring-1 ring-[#E2E8F0] hover:text-[#475569]'
                              }`}
                            >
                              In total
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>

      <ConfirmDialog
        open={confirmRemoval !== null}
        title="Remove subjects and erase their records?"
        message={
          confirmRemoval
            ? `Saving will remove ${removedLabel} from ${classRow.name} and permanently erase every draft mark, accepted mark, student subject choice, teacher assignment and exam setup linked to ${
                confirmRemoval.length === 1 ? 'this subject' : 'these subjects'
              }.`
            : ''
        }
        note="This cannot be undone."
        error={mutation.error ? mutation.error.message : null}
        confirmLabel="Erase and save"
        busy={mutation.isPending}
        onCancel={() => {
          mutation.reset();
          setConfirmRemoval(null);
        }}
        onConfirm={() =>
          mutation.mutate(undefined, { onSuccess: () => setConfirmRemoval(null) })
        }
      />
    </>
  );
}
