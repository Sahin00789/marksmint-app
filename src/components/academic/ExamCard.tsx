import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarClock,
  Check,
  ChevronDown,
  Hash,
  Layers,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type {
  ExamEvaluationType,
  ExamSummary,
  ExaminationStatus,
} from '../../types/domain.js';
import { formatDate } from '../../utils/format.js';

const EVALUATION_LABELS: Record<ExamEvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
};

export const CLASS_CARD_PALETTES = [
  {
    card: 'border-violet-100 bg-violet-50/40',
    header: 'border-violet-100',
    accent: 'from-violet-500 to-fuchsia-500',
    chip: 'bg-violet-100 text-violet-700',
    subject: 'border-violet-100',
    evaluation: 'border-violet-100 bg-violet-50/70 text-violet-700',
  },
  {
    card: 'border-sky-100 bg-sky-50/40',
    header: 'border-sky-100',
    accent: 'from-sky-500 to-cyan-400',
    chip: 'bg-sky-100 text-sky-700',
    subject: 'border-sky-100',
    evaluation: 'border-sky-100 bg-sky-50/70 text-sky-700',
  },
  {
    card: 'border-emerald-100 bg-emerald-50/40',
    header: 'border-emerald-100',
    accent: 'from-emerald-500 to-teal-400',
    chip: 'bg-emerald-100 text-emerald-700',
    subject: 'border-emerald-100',
    evaluation: 'border-emerald-100 bg-emerald-50/70 text-emerald-700',
  },
  {
    card: 'border-amber-100 bg-amber-50/40',
    header: 'border-amber-100',
    accent: 'from-amber-500 to-orange-400',
    chip: 'bg-amber-100 text-amber-700',
    subject: 'border-amber-100',
    evaluation: 'border-amber-100 bg-amber-50/70 text-amber-700',
  },
  {
    card: 'border-rose-100 bg-rose-50/40',
    header: 'border-rose-100',
    accent: 'from-rose-500 to-pink-400',
    chip: 'bg-rose-100 text-rose-700',
    subject: 'border-rose-100',
    evaluation: 'border-rose-100 bg-rose-50/70 text-rose-700',
  },
  {
    card: 'border-indigo-100 bg-indigo-50/40',
    header: 'border-indigo-100',
    accent: 'from-indigo-500 to-blue-400',
    chip: 'bg-indigo-100 text-indigo-700',
    subject: 'border-indigo-100',
    evaluation: 'border-indigo-100 bg-indigo-50/70 text-indigo-700',
  },
] as const;

const STATUS_STYLES: Record<
  ExaminationStatus,
  { label: string; dot: string; chip: string; progress: string }
> = {
  UNLOCKED: {
    label: 'Unlocked',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    progress: 'from-emerald-400 to-teal-400',
  },
  LOCKED: {
    label: 'Published (locked)',
    dot: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-700 ring-amber-100',
    progress: 'from-violet-400 to-fuchsia-400',
  },
};

export interface ExamCardProps {
  exam: ExamSummary;
  /** Optional admin controls rendered at the top-right of the card. */
  headerActions?: ReactNode;
  /** Optional action row pinned to the bottom of the card. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Compact examination overview shared by the school-admin and teacher pages.
 * Class/subject details start collapsed so a long configuration cannot stretch
 * the card; when opened, the detail list scrolls inside a capped area.
 */
export function ExamCard({ exam, headerActions, footer, className = '' }: ExamCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const statusStyle = STATUS_STYLES[exam.status];
  const completionPct =
    exam.marksheetCount === 0 ? 0 : (exam.verifiedCount / exam.marksheetCount) * 100;
  const detailsId = `exam-details-${exam.id}`;

  return (
    <article
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-all duration-200 hover:border-violet-200 hover:shadow-md ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-fuchsia-400"
      />

      <header className="px-4 pb-4 pt-5 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ring-1 ${statusStyle.chip}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                {statusStyle.label}
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700 ring-1 ring-violet-100"
                title={`Print/display sequence ${exam.sequenceNumber} for ${exam.academicYearName}`}
              >
                <Hash className="h-3 w-3" />
                {exam.sequenceNumber}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[10px] font-bold text-[#475569]">
                <Calendar className="h-3 w-3" />
                {exam.academicYearName}
              </span>
            </div>

            <h2
              className="mt-3 line-clamp-2 text-lg font-black leading-snug tracking-tight text-[#0F172A] sm:text-[1.15rem]"
              title={exam.name}
            >
              {exam.name}
            </h2>
          </div>

          {headerActions && (
            <div className="flex shrink-0 items-center gap-1.5 self-start">{headerActions}</div>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2 text-[11px] text-[#64748B] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-50 text-violet-600 ring-1 ring-violet-100">
              <CalendarClock className="h-3.5 w-3.5" />
            </span>
            <span className="leading-snug">
              {formatDate(exam.startDate)} – {formatDate(exam.endDate)}
            </span>
          </span>
          {exam.description && (
            <span className="line-clamp-2 leading-relaxed sm:line-clamp-1" title={exam.description}>
              {exam.description}
            </span>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col border-t border-[#F1F5F9] px-4 pb-4 pt-4 sm:px-5">
        {exam.evaluations.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {exam.evaluations.map((evaluation) => (
              <span
                key={evaluation.type}
                className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700 ring-1 ring-violet-100"
                title={`${EVALUATION_LABELS[evaluation.type]} evaluation enabled`}
              >
                <Check className="h-3 w-3" />
                {EVALUATION_LABELS[evaluation.type]}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              <Layers className="h-3.5 w-3.5 text-violet-500" />
              <span className="hidden sm:inline">Classes</span>
            </div>
            <p className="mt-1 text-lg font-black leading-none text-[#0F172A]">{exam.classCount}</p>
            <p className="mt-1 text-[10px] font-medium text-[#94A3B8] sm:hidden">Classes</p>
          </div>
          <div className="rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              <BookOpen className="h-3.5 w-3.5 text-sky-500" />
              <span className="hidden sm:inline">Subjects</span>
            </div>
            <p className="mt-1 text-lg font-black leading-none text-[#0F172A]">{exam.subjectCount}</p>
            <p className="mt-1 text-[10px] font-medium text-[#94A3B8] sm:hidden">Subjects</p>
          </div>
          <div className="rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Approved</span>
            </div>
            <p className="mt-1 text-lg font-black leading-none text-[#0F172A]">
              {exam.verifiedCount}
              <span className="ml-0.5 text-xs font-bold text-[#94A3B8]">/{exam.marksheetCount}</span>
            </p>
            <p className="mt-1 text-[10px] font-medium text-[#94A3B8] sm:hidden">Approved</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px] font-semibold text-[#64748B]">
            <span>Marks approval</span>
            <span className="font-mono text-[#475569]">{Math.round(completionPct)}%</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-[#EDE9FE]"
            aria-label={`Marks approval ${Math.round(completionPct)} percent`}
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r ${statusStyle.progress} transition-all duration-500`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70">
          <button
            type="button"
            onClick={() => setDetailsOpen((open) => !open)}
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition-colors hover:bg-white/80"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                <Layers className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-black uppercase tracking-wider text-violet-700">
                  Classes &amp; subjects
                </span>
                <span className="block truncate text-[11px] font-medium text-[#64748B]">
                  {exam.classCount} classes · {exam.subjectCount} subjects
                </span>
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-100 bg-white px-2.5 py-1.5 text-[11px] font-bold text-violet-700">
              {detailsOpen ? 'Hide' : 'View'}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {exam.classes.length === 0 ? (
            <p className="border-t border-dashed border-[#E2E8F0] px-3.5 py-3 text-[11px] text-[#64748B]">
              No classes configured yet.
            </p>
          ) : detailsOpen ? (
            <div
              id={detailsId}
              className="max-h-80 space-y-2.5 overflow-y-auto border-t border-[#E2E8F0] p-3"
            >
              {exam.classes.map((classConfig, classIndex) => {
                const palette = CLASS_CARD_PALETTES[classIndex % CLASS_CARD_PALETTES.length]!;
                return (
                  <section
                    key={classConfig.id}
                    className={`overflow-hidden rounded-xl border ${palette.card}`}
                  >
                    <div
                      className={`flex items-center justify-between gap-2 border-b bg-white/80 px-3 py-2 ${palette.header}`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-4 w-1 shrink-0 rounded-full bg-gradient-to-b ${palette.accent}`}
                        />
                        <span
                          className="truncate text-xs font-bold text-[#0F172A]"
                          title={classConfig.className}
                        >
                          {classConfig.className}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${palette.chip}`}
                      >
                        {classConfig.subjects.length} subject
                        {classConfig.subjects.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {classConfig.subjects.length === 0 ? (
                      <p className="px-3 py-2.5 text-[11px] text-[#64748B]">
                        No subjects configured in this class.
                      </p>
                    ) : (
                      <div className="grid gap-2 p-2.5 sm:grid-cols-2">
                        {classConfig.subjects.map((subject) => (
                          <article
                            key={subject.id}
                            className={`min-w-0 rounded-xl border bg-white p-3 ${palette.subject}`}
                          >
                            <p
                              className="truncate text-xs font-bold text-[#0F172A]"
                              title={`${subject.subjectName} (${subject.subjectCode ?? '—'})`}
                            >
                              {subject.subjectName}{' '}
                              <span className="font-normal text-[#94A3B8]">
                                ({subject.subjectCode ?? '—'})
                              </span>
                            </p>
                            <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                              <UserPlus className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                              {subject.assignedTeacherName ? (
                                <span
                                  className="truncate font-medium text-[#475569]"
                                  title={subject.assignedTeacherName}
                                >
                                  {subject.assignedTeacherName}
                                </span>
                              ) : (
                                <span className="italic text-[#94A3B8]">Teacher not assigned</span>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {exam.evaluations.map((enabled) => {
                                const evaluation = subject.evaluations.find(
                                  (item) => item.type === enabled.type,
                                );
                                if (!evaluation) return null;
                                const hasSchedule = Boolean(
                                  evaluation.examDate && evaluation.startTime && evaluation.endTime,
                                );
                                const schedule = hasSchedule
                                  ? `${formatDate(evaluation.examDate)} · ${evaluation.startTime}–${evaluation.endTime}`
                                  : 'Schedule not set';
                                return (
                                  <span
                                    key={enabled.type}
                                    className={`max-w-full rounded-md border px-2 py-1 text-[10px] font-semibold leading-tight ${palette.evaluation}`}
                                    title={`${EVALUATION_LABELS[enabled.type]} · ${evaluation.fullMarks} marks · ${schedule}`}
                                  >
                                    <span className="block truncate">
                                      {EVALUATION_LABELS[enabled.type]} · {evaluation.fullMarks}
                                    </span>
                                    <span className="block truncate opacity-80">{schedule}</span>
                                  </span>
                                );
                              })}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 border-t border-dashed border-[#E2E8F0] px-3.5 py-3">
              {exam.classes.slice(0, 4).map((classConfig, index) => (
                <span
                  key={classConfig.id}
                  className={`max-w-full truncate rounded-lg px-2 py-1 text-[10px] font-semibold ${CLASS_CARD_PALETTES[index % CLASS_CARD_PALETTES.length]!.chip}`}
                  title={`${classConfig.className} · ${classConfig.subjects.length} subjects`}
                >
                  {classConfig.className} · {classConfig.subjects.length}
                </span>
              ))}
              {exam.classes.length > 4 && (
                <span className="rounded-lg bg-[#F1F5F9] px-2 py-1 text-[10px] font-semibold text-[#64748B]">
                  +{exam.classes.length - 4} more
                </span>
              )}
            </div>
          )}
        </div>

        {footer && (
          <div className="mt-auto grid grid-cols-1 gap-2 border-t border-[#F1F5F9] pt-4 sm:flex sm:flex-wrap sm:items-center">
            {footer}
          </div>
        )}
      </div>
    </article>
  );
}
