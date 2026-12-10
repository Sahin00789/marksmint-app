import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpenCheck, CheckCircle2, Save } from 'lucide-react';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { studentApi } from '../../../services/endpoints/students.api.js';
import type { StudentListItem } from '../../../types/domain.js';
import { Button } from '../../../components/ui/Button.js';
import { Modal } from '../../../components/ui/Modal.js';
import { ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';

type SelectionMap = Record<string, string[]>;

interface Props {
  open: boolean;
  onClose: () => void;
  classId: string;
  className: string;
  academicYearId: string;
  academicYearName: string;
}

function normalize(ids: string[]) {
  return [...new Set(ids)].sort();
}

function sameIds(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((id, index) => id === b[index]);
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current]!);
    }
  });
  await Promise.all(runners);
  return results;
}

export function OptionalSubjectsSetupModal({
  open,
  onClose,
  classId,
  className,
  academicYearId,
  academicYearName,
}: Props) {
  const queryClient = useQueryClient();
  const [selections, setSelections] = useState<SelectionMap>({});
  const [initial, setInitial] = useState<SelectionMap>({});
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [loadingSelections, setLoadingSelections] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null);

  const subjectsQuery = useQuery({
    queryKey: ['class-subjects', classId, academicYearId],
    queryFn: () => classApi.listSubjects(classId, academicYearId),
    enabled: open && Boolean(classId && academicYearId),
  });

  const studentsQuery = useQuery({
    queryKey: ['students', 'optional-setup', academicYearId, classId],
    queryFn: () =>
      studentApi.listAll({ academicYearId, classId, status: 'ACTIVE', sort: 'rollNumber' }),
    enabled: open && Boolean(classId && academicYearId),
    staleTime: 15_000,
  });

  const optionalSubjects = useMemo(
    () => (subjectsQuery.data ?? []).filter((row) => row.isOptional),
    [subjectsQuery.data],
  );

  const students = studentsQuery.data ?? [];

  useEffect(() => {
    if (!open) {
      setSelections({});
      setInitial({});
      setLoadError(null);
      setLoadingSelections(false);
      setSaveProgress(null);
      return;
    }
  }, [open]);

  useEffect(() => {
    if (!open || !subjectsQuery.data || !studentsQuery.data) return;
    if (optionalSubjects.length === 0) {
      setSelections({});
      setInitial({});
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadingSelections(true);
    setLoadError(null);

    void (async () => {
      try {
        const entries = await mapWithConcurrency(studentsQuery.data, 6, async (student) => {
          const data = await studentApi.getStudentSubjects(student.id);
          const selected = data.registrations
            .filter((row) => row.status === 'ACTIVE')
            .map((row) => row.subjectId)
            .filter((id) => optionalSubjects.some((subject) => subject.subjectId === id));
          return [student.id, normalize(selected)] as const;
        });
        if (cancelled) return;
        const map: SelectionMap = {};
        for (const [id, ids] of entries) map[id] = ids;
        setSelections(map);
        setInitial(map);
      } catch (error) {
        if (!cancelled) setLoadError(error as Error);
      } finally {
        if (!cancelled) setLoadingSelections(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, subjectsQuery.data, studentsQuery.data, optionalSubjects]);

  const dirtyStudents = useMemo(
    () =>
      students.filter((student) => {
        const current = normalize(selections[student.id] ?? []);
        const before = normalize(initial[student.id] ?? []);
        return !sameIds(current, before);
      }),
    [students, selections, initial],
  );

  const saveMutation = useMutation({
    mutationFn: async ({ changed, snapshot }: { changed: StudentListItem[]; snapshot: SelectionMap }) => {
      setSaveProgress({ done: 0, total: changed.length });
      const failures: string[] = [];
      let done = 0;
      await mapWithConcurrency(changed, 4, async (student) => {
        try {
          await studentApi.updateStudentSubjects(student.id, {
            subjectIds: normalize(snapshot[student.id] ?? []),
          });
        } catch (error) {
          failures.push(
            `${student.fullName}: ${error instanceof Error ? error.message : 'Could not save.'}`,
          );
        } finally {
          done += 1;
          setSaveProgress({ done, total: changed.length });
        }
      });
      if (failures.length > 0) {
        throw new Error(failures.slice(0, 3).join(' | '));
      }
      return changed;
    },
    onSuccess: async () => {
      const nextInitial: SelectionMap = {};
      for (const student of students) {
        nextInitial[student.id] = normalize(selections[student.id] ?? []);
      }
      setInitial(nextInitial);
      setSaveProgress(null);
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      await queryClient.invalidateQueries({ queryKey: ['student-subjects'] });
    },
    onError: () => {
      setSaveProgress(null);
    },
  });

  const toggle = (studentId: string, subjectId: string, checked: boolean) => {
    setSelections((current) => {
      const existing = current[studentId] ?? [];
      const next = checked
        ? normalize([...existing, subjectId])
        : existing.filter((id) => id !== subjectId);
      return { ...current, [studentId]: next };
    });
  };

  const setAllForSubject = (subjectId: string, checked: boolean) => {
    setSelections((current) => {
      const next: SelectionMap = { ...current };
      for (const student of students) {
        const existing = next[student.id] ?? [];
        next[student.id] = checked
          ? normalize([...existing, subjectId])
          : existing.filter((id) => id !== subjectId);
      }
      return next;
    });
  };

  const isLoading = subjectsQuery.isLoading || studentsQuery.isLoading || loadingSelections;
  const loadFailed = (subjectsQuery.error as Error | null) ?? (studentsQuery.error as Error | null) ?? loadError;
  const canSave = !isLoading && !loadFailed && dirtyStudents.length > 0 && !saveMutation.isPending;

  return (
    <Modal
      open={open}
      title="Optional subjects"
      icon={<BookOpenCheck className="h-5 w-5" />}
      onClose={onClose}
      size="xl"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-[#64748B] sm:text-xs">
            {saveProgress
              ? `Saving ${saveProgress.done}/${saveProgress.total} changed students…`
              : dirtyStudents.length > 0
                ? `${dirtyStudents.length} student${dirtyStudents.length === 1 ? '' : 's'} with unsaved changes.`
                : 'Changes are saved per student.'}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button
              loading={saveMutation.isPending}
              disabled={!canSave}
              onClick={() => saveMutation.mutate({ changed: dirtyStudents, snapshot: selections })}
            >
              <Save className="h-4 w-4" /> Save changes
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-xs text-[#64748B]">
          <span className="font-semibold text-[#0F172A]">{className}</span> · {academicYearName}. Select which optional subjects each student takes.
        </p>
        {loadFailed && <ErrorBanner error={loadFailed} title="Could not load optional subjects" />}
        {saveMutation.error && <ErrorBanner error={saveMutation.error} title="Some changes could not be saved" />}

        {isLoading && <LoadingState label="Loading students and optional subjects…" />}

        {!isLoading && !loadFailed && optionalSubjects.length === 0 && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
            <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              No optional subjects for this class
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              This class has no optional subjects in {academicYearName}. Core subjects are assigned automatically.
            </p>
          </div>
        )}

        {!isLoading && !loadFailed && optionalSubjects.length > 0 && students.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
            No active students found in this class.
          </div>
        )}

        {!isLoading && !loadFailed && optionalSubjects.length > 0 && students.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2 md:hidden">
              {optionalSubjects.map((subject) => {
                const allSelected = students.every((student) =>
                  (selections[student.id] ?? []).includes(subject.subjectId),
                );
                return (
                  <button
                    key={subject.subjectId}
                    type="button"
                    disabled={saveMutation.isPending}
                    onClick={() => setAllForSubject(subject.subjectId, !allSelected)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#D7ECE8] bg-teal-50/60 px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 disabled:opacity-60"
                  >
                    <span className={`h-2 w-2 rounded-full ${allSelected ? 'bg-[#0F766E]' : 'bg-[#CBD5E1]'}`} />
                    {allSelected ? 'Unselect all' : 'Select all'}: {subject.subjectName}
                  </button>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-[#E2E8F0] md:block">
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-[#F8FAFC]">
                    <tr>
                      <th className="w-[80px] border-b border-[#E2E8F0] px-4 py-3 text-left text-xs font-semibold text-[#475569]">
                        Roll
                      </th>
                      <th className="min-w-[220px] border-b border-[#E2E8F0] px-4 py-3 text-left text-xs font-semibold text-[#475569]">
                        Student
                      </th>
                      {optionalSubjects.map((subject) => {
                        const allSelected =
                          students.length > 0 &&
                          students.every((student) =>
                            (selections[student.id] ?? []).includes(subject.subjectId),
                          );
                        const someSelected =
                          !allSelected &&
                          students.some((student) =>
                            (selections[student.id] ?? []).includes(subject.subjectId),
                          );
                        return (
                          <th
                            key={subject.subjectId}
                            className="min-w-[150px] border-b border-[#E2E8F0] px-4 py-3 text-center align-middle"
                          >
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-xs font-semibold text-[#0F172A]">{subject.subjectName}</span>
                              <span className="text-[10px] font-medium text-[#94A3B8]">{subject.subjectCode}</span>
                              <label className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-medium text-[#64748B] hover:bg-slate-100">
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  ref={(el) => {
                                    if (el) el.indeterminate = someSelected;
                                  }}
                                  onChange={(event) => setAllForSubject(subject.subjectId, event.target.checked)}
                                  disabled={saveMutation.isPending}
                                  className="h-3.5 w-3.5 rounded border-[#CBD5E1] text-[#0F766E]"
                                />
                                All
                              </label>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F6] bg-white">
                    {students.map((student) => {
                      const dirty = !sameIds(
                        normalize(selections[student.id] ?? []),
                        normalize(initial[student.id] ?? []),
                      );
                      return (
                        <tr key={student.id} className={dirty ? 'bg-teal-50/20' : 'hover:bg-[#FAFCFD]'}>
                          <td className="px-4 py-2.5 text-xs font-medium text-[#64748B]">
                            {student.rollNumber ?? '—'}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-[#0F172A]">{student.fullName}</span>
                              {dirty && (
                                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                  changed
                                </span>
                              )}
                            </div>
                          </td>
                          {optionalSubjects.map((subject) => {
                            const checked = (selections[student.id] ?? []).includes(subject.subjectId);
                            return (
                              <td key={subject.subjectId} className="px-4 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={saveMutation.isPending}
                                  onChange={(event) =>
                                    toggle(student.id, subject.subjectId, event.target.checked)
                                  }
                                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E]"
                                  aria-label={`${subject.subjectName} for ${student.fullName}`}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {students.map((student) => {
                const dirty = !sameIds(normalize(selections[student.id] ?? []), normalize(initial[student.id] ?? []));
                return (
                  <div key={student.id} className={`rounded-2xl border p-4 ${dirty ? 'border-teal-200 bg-teal-50/20' : 'border-[#E2E8F0] bg-white'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">{student.fullName}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">Roll {student.rollNumber ?? '—'}</p>
                      </div>
                      {dirty && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">changed</span>}
                    </div>
                    <div className="mt-3 space-y-2">
                      {optionalSubjects.map((subject) => {
                        const checked = (selections[student.id] ?? []).includes(subject.subjectId);
                        return (
                          <label key={subject.subjectId} className="flex items-center gap-3 rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={saveMutation.isPending}
                              onChange={(event) => toggle(student.id, subject.subjectId, event.target.checked)}
                              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E]"
                            />
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold text-[#0F172A]">{subject.subjectName}</span>
                              <span className="block font-mono text-[10px] text-[#94A3B8]">{subject.subjectCode}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
