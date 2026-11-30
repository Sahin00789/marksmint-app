import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, LockKeyhole } from 'lucide-react';
import { ExamCard } from '../../../components/academic/ExamCard.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { FlowGuide } from '../../../components/ui/FlowGuide.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import type { ExaminationStatus } from '../../../types/domain.js';

type ExamFilter = 'ALL' | ExaminationStatus;

const FILTERS: Array<{ value: ExamFilter; label: string }> = [
  { value: 'ALL', label: 'All exams' },
  { value: 'UNLOCKED', label: 'Unlocked' },
  { value: 'LOCKED', label: 'Locked' },
];

/** Read-only examination view. All configuration is owned by the school admin. */
export const TeacherExamsPage: React.FC = () => {
  const { year: activeYear } = useActiveAcademicYear();
  const [filter, setFilter] = useState<ExamFilter>('ALL');

  const examsQuery = useQuery({
    queryKey: ['examinations', 'teacher-readonly', { academicYearId: activeYear?.id }],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    staleTime: 30_000,
  });

  const exams = (examsQuery.data ?? []).filter(
    (exam) => filter === 'ALL' || exam.status === filter,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exams"
        description="Examination setup shared by your school administrator. Read-only."
        breadcrumbs={[{ label: 'Teaching Duty' }, { label: 'Exams' }]}
        iconAccent={SCREEN_ACCENTS.examinations}
      />

      <FlowGuide
        steps={[
          { label: 'Read the setup', detail: 'Open a card to see classes, subjects, evaluation types and schedules.' },
          { label: 'Check status', detail: 'Use the filters to find unlocked or locked examinations.' },
          { label: 'Move to marking', detail: 'Open My Marks to enter marks for the subjects assigned to you.' },
        ]}
        note="Configuration is owned by your school administrator. This page is read-only by design."
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-violet-900">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
        <p className="text-xs leading-relaxed">
          Exams, subjects, schedules and grading are configured by your school administrator. You
          can review them here, but only <strong>My Marks</strong> allows edits.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            aria-pressed={filter === item.value}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === item.value
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {examsQuery.isLoading && <LoadingState label="Loading examinations…" />}
      {examsQuery.error && (
        <ErrorBanner
          error={examsQuery.error}
          title="Could not load examinations"
          onRetry={() => void examsQuery.refetch()}
        />
      )}
      {!examsQuery.isLoading && !examsQuery.error && exams.length === 0 && (
        <EmptyState
          title={filter === 'ALL' ? 'No exams configured yet' : `No ${filter.toLowerCase()} exams`}
          description={
            filter === 'ALL'
              ? 'No examinations are configured for this academic year yet. Ask your administrator to set one up, or switch the year in the top bar.'
              : `No ${filter.toLowerCase()} examinations match this filter. Change the filter or check with your administrator.`
          }
          icon={ClipboardList}
        />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {exams.map((exam) => (
          <ExamCard key={exam.id} exam={exam} />
        ))}
      </div>
    </div>
  );
};
