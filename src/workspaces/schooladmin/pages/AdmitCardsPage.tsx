import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { IdCard, Printer, UserRound } from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';
import { stagger } from '../../../components/motion/animations.js';
import { Button } from '../../../components/ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { admitCardApi } from '../../../services/endpoints/admit-cards.api.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import type { AdmitCardClassOption, AdmitCardStudent, ExamSummary } from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';
import { AdmitCardPrintPreviewModal } from '../components/AdmitCardPrintPreviewModal.js';
import { AdmitPrintAllPreviewModal } from '../components/AdmitPrintAllPreviewModal.js';
import { StudentAdmitCard } from '../components/StudentAdmitCard.js';

export function AdmitCardsPage() {
  const { year: activeYear } = useActiveAcademicYear();
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);

  const [examId, setExamId] = useState(rememberedExamId);
  const [classId, setClassId] = useState(rememberedClassId);
  const [previewStudentId, setPreviewStudentId] = useState<string | null>(null);
  const [showAllPreview, setShowAllPreview] = useState(false);

  const examsQuery = useQuery({
    queryKey: ['examinations', 'admit-cards', activeYear?.id ?? 'all'],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    staleTime: 30_000,
  });

  const exams: ExamSummary[] = examsQuery.data ?? [];

  useEffect(() => {
    if (exams.length === 0) return;
    const exists = exams.some((exam) => exam.id === examId);
    if (exists) return;
    const preferred =
      exams.find((exam) => exam.id === rememberedExamId) ??
      exams.find((exam) => exam.status === 'UNLOCKED') ??
      exams[0];
    if (preferred) setExamId(preferred.id);
  }, [examId, exams, rememberedExamId]);

  useEffect(() => {
    if (examId) setRememberedExamId(examId);
  }, [examId, setRememberedExamId]);

  useEffect(() => {
    if (classId) setRememberedClassId(classId);
  }, [classId, setRememberedClassId]);

  const classesQuery = useQuery({
    queryKey: ['admit-cards', 'classes', examId],
    queryFn: () => admitCardApi.classes(examId!),
    enabled: Boolean(examId),
    staleTime: 30_000,
  });

  const examClasses: AdmitCardClassOption[] = classesQuery.data ?? [];

  useEffect(() => {
    if (examClasses.length === 0) return;
    const exists = examClasses.some((option) => option.classId === classId);
    if (exists) return;
    const preferred =
      examClasses.find((option) => option.classId === rememberedClassId) ?? examClasses[0];
    if (preferred) setClassId(preferred.classId);
  }, [classId, examClasses, rememberedClassId]);

  const selectedExamClass = useMemo(
    () => examClasses.find((option) => option.classId === classId),
    [examClasses, classId],
  );

  const previewQuery = useQuery({
    queryKey: ['admit-cards', 'preview', examId, classId],
    queryFn: () => admitCardApi.preview(examId!, classId!),
    enabled: Boolean(examId && classId),
    staleTime: 30_000,
  });

  const bundle = previewQuery.data;
  const students: AdmitCardStudent[] = bundle?.students ?? [];
  const scheduleSubjects = bundle?.schedule ?? [];
  const examName = bundle?.examination.name ?? exams.find((exam) => exam.id === examId)?.name ?? '';
  const className = bundle?.class.className ?? selectedExamClass?.className ?? '';
  const academicYearName = bundle?.academicYear.name ?? activeYear?.name ?? '';

  const canShowCards = Boolean(examId && classId);
  const previewStudent = students.find((student) => student.id === previewStudentId) ?? null;
  const examWindow = useMemo(() => {
    if (!bundle) return '';
    const from = formatDate(bundle.examination.startDate);
    const to = formatDate(bundle.examination.endDate);
    return from === to ? from : `${from} – ${to}`;
  }, [bundle]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admit Card Management"
        description="Select an examination and class, preview student admit cards, and print or download the official PDFs."
        breadcrumbs={[{ label: 'Academic Records' }, { label: 'Admit Cards' }]}
        icon={IdCard}
        iconAccent={SCREEN_ACCENTS.admitCards}
      />

      {examsQuery.error && (
        <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
      )}
      {classesQuery.error && (
        <ErrorBanner error={classesQuery.error} onRetry={() => void classesQuery.refetch()} />
      )}
      {previewQuery.error && (
        <ErrorBanner error={previewQuery.error} onRetry={() => void previewQuery.refetch()} />
      )}
      {/* Selection */}
      <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#0F172A]">Select Class &amp; Exam</h2>
          {selectedExamClass && (
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-semibold text-[#0F766E]">
              {selectedExamClass.subjectCount} subject
              {selectedExamClass.subjectCount === 1 ? '' : 's'} configured
            </span>
          )}
        </div>
        <ExamSelectorCard
          label="Examination"
          exams={exams.map((exam) => ({ id: exam.id, name: exam.name, status: exam.status }))}
          value={examId}
          onChange={setExamId}
          allowAll={false}
          loading={examsQuery.isLoading}
          required
        />
        <ClassSelectorCard
          label="Class"
          classes={examClasses.map((option) => ({
            id: option.classId,
            name: option.className,
          }))}
          value={classId}
          onChange={setClassId}
          allowAll={false}
          loading={classesQuery.isLoading}
          disabled={!examId}
          required
        />
      </section>

      {!examId && !examsQuery.isLoading && (
        <EmptyState
          title="Select an examination"
          description="Choose an examination to generate admit cards."
          icon={IdCard}
        />
      )}

      {examId && examClasses.length === 0 && !classesQuery.isLoading && (
        <EmptyState
          title="No classes configured"
          description="Add classes and subjects in Class & subject setup for this examination before generating admit cards."
          icon={IdCard}
        />
      )}

      {examId && examClasses.length > 0 && !classId && (
        <EmptyState
          title="Select a class"
          description="Choose a configured class to view admit cards."
          icon={IdCard}
        />
      )}

      {canShowCards && previewQuery.isLoading && <LoadingState label="Loading admit cards…" />}

      {canShowCards && !previewQuery.isLoading && students.length === 0 && (
        <EmptyState
          title="No students found"
          description="There are no active students in this class for the selected academic year."
          icon={UserRound}
        />
      )}

      {canShowCards && !previewQuery.isLoading && students.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Students · {className}</h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                {students.length} {students.length === 1 ? 'student' : 'students'} · {examName}
                {academicYearName ? ` · ${academicYearName}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setShowAllPreview(true)}
                disabled={!canShowCards || students.length === 0 || previewQuery.isLoading}
              >
                <Printer className="h-4 w-4" /> Print All Admit Cards
              </Button>
            </div>
          </div>

          {scheduleSubjects.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Subject schedule is not configured for this examination/class yet.
            </p>
          )}

          <motion.div
            variants={stagger()}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
          >
            {students.map((student) => (
              <StudentAdmitCard
                key={student.id}
                student={student}
                examName={examName}
                classLabel={className}
                academicYearName={academicYearName}
                examWindow={examWindow}
                schedule={scheduleSubjects}
                onPrint={() => setPreviewStudentId(student.id)}
              />
            ))}
          </motion.div>
        </section>
      )}

      {bundle && previewStudent && (
        <AdmitCardPrintPreviewModal
          open={Boolean(previewStudentId)}
          onClose={() => setPreviewStudentId(null)}
          bundle={bundle}
          student={previewStudent}
        />
      )}

      {bundle && (
        <AdmitPrintAllPreviewModal
          open={showAllPreview}
          onClose={() => setShowAllPreview(false)}
          bundle={bundle}
        />
      )}

    </div>
  );
}
