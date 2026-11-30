import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Armchair,
  Building2,
  Pencil,
  Plus,
  Printer,
  Sticker,
  Trash2} from 'lucide-react';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';

import { Button } from '../../../components/ui/Button.js';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { admitCardApi } from '../../../services/endpoints/admit-cards.api.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { hallPlanApi } from '../../../services/endpoints/hall-plan.api.js';
import { schoolApi } from '../../../services/endpoints/school.api.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import type {
  AdmitCardBundle,
  ExamHallRoom,
  ExamSummary} from '../../../types/domain.js';
import { BenchStickerPrintModal } from '../components/BenchStickerPrintModal.js';
import { HallPlanPrintModal } from '../components/HallPlanPrintModal.js';
import { HallRoomFormModal } from '../components/HallRoomFormModal.js';
import {
  buildClassAccentMap,
  getClassAccent} from '../utils/hall-plan.accents.js';
import { assignSeats, buildHallStudents } from '../utils/hall-plan.utils.js';

export function HallPlanPage() {
  const queryClient = useQueryClient();
  const { year: activeYear } = useActiveAcademicYear();
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);

  const [examId, setExamId] = useState(rememberedExamId);
  const [editingRoom, setEditingRoom] = useState<ExamHallRoom | 'new' | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<ExamHallRoom | null>(null);
  const [showPlan, setShowPlan] = useState(false);
  const [showBenchStickers, setShowBenchStickers] = useState(false);

  const examsQuery = useQuery({
    queryKey: ['examinations', 'hall-plan', activeYear?.id ?? 'all'],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    staleTime: 30_000,
  });
  const exams: ExamSummary[] = examsQuery.data ?? [];

  useEffect(() => {
    if (exams.length === 0) return;
    if (exams.some((exam) => exam.id === examId)) return;
    const preferred =
      exams.find((exam) => exam.id === rememberedExamId) ??
      exams.find((exam) => exam.status === 'UNLOCKED') ??
      exams[0];
    if (preferred) setExamId(preferred.id);
  }, [examId, exams, rememberedExamId]);

  useEffect(() => {
    if (examId) setRememberedExamId(examId);
  }, [examId, setRememberedExamId]);

  const classesQuery = useQuery({
    queryKey: ['admit-cards', 'classes', examId],
    queryFn: () => admitCardApi.classes(examId!),
    enabled: Boolean(examId),
    staleTime: 30_000,
  });
  // The hall plan follows the exam setup: only classes with subjects enabled
  // for this examination may be configured or printed.
  const classOptions = useMemo(
    () => (classesQuery.data ?? []).filter((option) => option.subjectCount > 0),
    [classesQuery.data],
  );
  const enabledClassIds = useMemo(
    () => new Set(classOptions.map((option) => option.classId)),
    [classOptions],
  );

  const roomsQuery = useQuery({
    queryKey: ['hall-plan', 'rooms', examId],
    queryFn: () => hallPlanApi.list(examId!),
    enabled: Boolean(examId),
    staleTime: 30_000,
  });
  const rooms = roomsQuery.data ?? [];

  const bundlesQuery = useQuery({
    queryKey: [
      'hall-plan',
      'bundles',
      examId,
      classOptions.map((option) => option.classId).join(','),
    ],
    queryFn: async (): Promise<AdmitCardBundle[]> =>
      Promise.all(classOptions.map((option) => admitCardApi.preview(examId!, option.classId))),
    enabled: Boolean(examId && classOptions.length > 0),
    staleTime: 30_000,
  });
  const bundles = bundlesQuery.data ?? [];

  const profileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => hallPlanApi.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hall-plan', 'rooms', examId] });
      setDeletingRoom(null);
    },
  });

  const students = useMemo(() => buildHallStudents(bundles), [bundles]);
  const classAccents = useMemo(() => buildClassAccentMap(students), [students]);
  const plan = useMemo(() => assignSeats(students, rooms), [students, rooms]);
  const seated = plan.rooms.reduce((total, room) => total + room.students.length, 0);
  const capacity = plan.rooms.reduce((total, room) => total + room.capacity, 0);
  const examName = bundles[0]?.examination.name ?? exams.find((exam) => exam.id === examId)?.name ?? '';
  const academicYearName = bundles[0]?.academicYear.name ?? activeYear?.name ?? '';
  const school = {
    name: bundles[0]?.school.name ?? profileQuery.data?.name ?? '',
    branchName: bundles[0]?.school.branchName ?? profileQuery.data?.branchName ?? null,
    address: bundles[0]?.school.address ?? profileQuery.data?.addressLine1 ?? null,
    registrationNumber:
      bundles[0]?.school.registrationNumber ?? profileQuery.data?.registrationNumber ?? null,
    trustName: bundles[0]?.school.trustName ?? profileQuery.data?.trustName ?? null,
    udiseCode: bundles[0]?.school.udiseCode ?? profileQuery.data?.udiseCode ?? null,
  };

  const genderLabel = (policy: ExamHallRoom['genderPolicy']) =>
    policy === 'BOYS' ? 'Only boys' : policy === 'GIRLS' ? 'Only girls' : 'Boys & girls';
  const classNameFor = (classId: string) =>
    classOptions.find((option) => option.classId === classId)?.className ?? classId;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Hall Plan"
        description="Configure exam rooms, seat active students by class and print an A4 hall plan with room layouts and roll ranges."
        breadcrumbs={[{ label: 'Academic Records' }, { label: 'Hall Plan' }]}
        icon={Armchair}
        iconAccent={SCREEN_ACCENTS.hallPlan}
      />

      {examsQuery.error && (
        <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
      )}
      {classesQuery.error && (
        <ErrorBanner error={classesQuery.error} onRetry={() => void classesQuery.refetch()} />
      )}
      {roomsQuery.error && (
        <ErrorBanner error={roomsQuery.error} onRetry={() => void roomsQuery.refetch()} />
      )}
      {bundlesQuery.error && (
        <ErrorBanner error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        <h2 className="text-sm font-bold text-[#0F172A]">Select Examination</h2>
        <ExamSelectorCard
          label="Examination"
          exams={exams.map((exam) => ({ id: exam.id, name: exam.name, status: exam.status }))}
          value={examId}
          onChange={setExamId}
          allowAll={false}
          loading={examsQuery.isLoading}
          required
        />
      </section>

      {!examId && !examsQuery.isLoading && (
        <EmptyState title="Select an examination" description="Choose an exam to plan seating." icon={Armchair} />
      )}

      {examId && classOptions.length === 0 && !classesQuery.isLoading && (
        <EmptyState
          title="No classes configured"
          description="Add classes and subjects in Class & subject setup for this examination before planning seating."
          icon={Building2}
        />
      )}

      {examId && classOptions.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Rooms · {examName}</h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                {rooms.length} room{rooms.length === 1 ? '' : 's'} · {seated}/{capacity} seats used ·{' '}
                {plan.unassigned.length} unassigned
                {academicYearName ? ` · ${academicYearName}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                disabled={bundles.length === 0 || bundlesQuery.isLoading}
                onClick={() => setShowBenchStickers(true)}
              >
                <Sticker className="h-4 w-4" /> Bench stickers
              </Button>
              <Button
                variant="outline"
                disabled={rooms.length === 0 || bundlesQuery.isLoading}
                onClick={() => setShowPlan(true)}
              >
                <Printer className="h-4 w-4" /> Open hall plan
              </Button>
              <Button disabled={!examId} onClick={() => setEditingRoom('new')}>
                <Plus className="h-4 w-4" /> Add room
              </Button>
            </div>
          </div>

          {(roomsQuery.isLoading || bundlesQuery.isLoading) && (
            <LoadingState label="Loading rooms and active students…" />
          )}

          {!roomsQuery.isLoading && rooms.length === 0 && (
            <EmptyState
              title="No rooms configured"
              description="Add a room to define its bench layout, eligible classes and seating rules."
              icon={Building2}
              action={<Button onClick={() => setEditingRoom('new')}>Add room</Button>}
            />
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => {
              const assignment = plan.rooms.find((item) => item.room.id === room.id);
              const allowedClassIds = room.allowedClassIds.filter((id) => enabledClassIds.has(id));
              return (
                <div
                  key={room.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#0F172A]">{room.name}</h3>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        {room.columnBenches.length} column
                        {room.columnBenches.length === 1 ? '' : 's'} · benches{' '}
                        {room.columnBenches.join(', ')} · {room.seatsPerBench} per bench
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      
                      <Pill tone={room.genderPolicy === 'BOTH' ? 'info' : 'neutral'}>
                        {genderLabel(room.genderPolicy)}
                      </Pill>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg bg-teal-50 px-2 py-2">
                      <div className="text-base font-black text-[#0F766E]">
                        {assignment?.students.length ?? 0}
                      </div>
                      <div className="text-[10px] font-semibold text-[#0F766E]">Seated</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-2 py-2">
                      <div className="text-base font-black text-[#475569]">
                        {assignment?.capacity ?? 0}
                      </div>
                      <div className="text-[10px] font-semibold text-[#475569]">Capacity</div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">
                      Allowed classes
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {allowedClassIds.length === 0 && (
                        <span className="text-[11px] text-[#64748B]">None selected</span>
                      )}
                      {allowedClassIds.map((classId) => {
                        const accent = getClassAccent(classAccents, classId);
                        return (
                          <span
                            key={classId}
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: accent.soft,
                              borderColor: accent.border,
                              color: accent.fg,
                            }}
                          >
                            <i
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: accent.strong }}
                            />
                            {classNameFor(classId)}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#64748B]">
                    {room.avoidSameClassAdjacent
                      ? 'Keeps same-class students apart'
                      : 'No nearby-class restriction'}
                  </p>

                  <div className="mt-auto flex gap-2 border-t border-[#F1F5F9] pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setEditingRoom(room)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Configure
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingRoom(room)}
                      aria-label={`Delete ${room.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {editingRoom && examId && (
        <HallRoomFormModal
          key={editingRoom === 'new' ? 'new' : editingRoom.id}
          open
          examinationId={examId}
          classOptions={classOptions}
          room={
            editingRoom === 'new'
              ? null
              : {
                  ...editingRoom,
                  allowedClassIds: editingRoom.allowedClassIds.filter((id) =>
                    enabledClassIds.has(id),
                  ),
                }
          }
          onClose={() => setEditingRoom(null)}
          onSaved={() => setEditingRoom(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingRoom)}
        title="Delete room"
        message={`Delete "${deletingRoom?.name ?? ''}"? This only removes the room configuration; students are unaffected.`}
        confirmLabel="Delete room"
        busy={deleteMutation.isPending}
        error={
          deleteMutation.error
            ? 'Could not delete the room. Please try again.'
            : null
        }
        onConfirm={() => {
          if (deletingRoom) deleteMutation.mutate(deletingRoom.id);
        }}
        onCancel={() => setDeletingRoom(null)}
      />

      {showPlan && (
        <HallPlanPrintModal
          open
          onClose={() => setShowPlan(false)}
          school={school}
          examName={examName}
          academicYearName={academicYearName}
          plan={plan}
        />
      )}

      {showBenchStickers && bundles.length > 0 && (
        <BenchStickerPrintModal
          open
          onClose={() => setShowBenchStickers(false)}
          bundles={bundles}
        />
      )}
    </div>
  );
}
