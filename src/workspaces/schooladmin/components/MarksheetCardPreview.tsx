import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  GraduationCap,
  Printer,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { listItem, stagger } from '../../../components/motion/animations.js';
import type { CoScholasticRecord } from '../../../types/domain.js';
import type { MarksheetScope, StudentMarksheet } from '../../../types/marksheets.js';

interface MarksheetCardPreviewProps {
  sheets: StudentMarksheet[];
  scope: MarksheetScope;
  coScholasticRecords?: CoScholasticRecord[];
  onOpenStudent: (sheet: StudentMarksheet) => void;
  onPrintAll: () => void;
}

const OUTCOME_STYLES: Record<
  StudentMarksheet['outcome'],
  { badge: string; dot: string; bar: string }
> = {
  PASS: {
    badge: 'bg-emerald-400/20 text-white ring-emerald-200/40',
    dot: 'bg-emerald-300',
    bar: 'from-emerald-400 to-teal-300',
  },
  FAIL: {
    badge: 'bg-rose-400/20 text-white ring-rose-200/40',
    dot: 'bg-rose-300',
    bar: 'from-rose-400 to-orange-300',
  },
  INCOMPLETE: {
    badge: 'bg-amber-400/20 text-white ring-amber-200/40',
    dot: 'bg-amber-300',
    bar: 'from-amber-400 to-orange-300',
  },
};

const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'ST';

/** Compact student cards; the A4 sheet itself is rendered by React-PDF. */
export function MarksheetCardPreview({
  sheets,
  scope,
  coScholasticRecords = [],
  onOpenStudent,
  onPrintAll,
}: MarksheetCardPreviewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sheets;
    return sheets.filter(
      (sheet) =>
        sheet.studentName.toLowerCase().includes(needle) ||
        sheet.rollNumber.toLowerCase().includes(needle),
    );
  }, [sheets, query]);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs transition-all focus-within:border-teal-300 focus-within:ring-2 focus-within:ring-teal-100">
          <Search className="h-4 w-4 shrink-0 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by student name or roll number"
            aria-label="Search students"
            className="min-w-0 flex-1 bg-transparent text-xs text-[#0F172A] outline-none placeholder:text-[#94A3B8]"
          />
          <span className="shrink-0 rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#64748B]">
            {filtered.length} / {sheets.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onPrintAll}
          disabled={sheets.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F766E] to-emerald-600 px-4 py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-teal-900/15 transition-all hover:-translate-y-0.5 hover:brightness-110 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-40"
        >
          <Printer className="h-4 w-4" />
          Print all ({sheets.length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="no-print rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-10 text-center">
          <p className="text-sm font-bold text-[#0F172A]">No matching students</p>
          <p className="mt-1 text-xs text-[#64748B]">Try a different name or roll number.</p>
        </div>
      ) : (
        <motion.div
          variants={stagger()}
          initial="initial"
          animate="animate"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {filtered.map((sheet) => (
            <StudentSummaryCard
              key={sheet.studentId}
              sheet={sheet}
              scope={scope}
              coScholasticRecords={coScholasticRecords}
              onOpen={onOpenStudent}
            />
          ))}
        </motion.div>
      )}
    </div>
  );
}

function StudentSummaryCard({
  sheet,
  scope,
  coScholasticRecords,
  onOpen,
}: {
  sheet: StudentMarksheet;
  scope: MarksheetScope;
  coScholasticRecords: CoScholasticRecord[];
  onOpen: (sheet: StudentMarksheet) => void;
}) {
  const subjectCount = new Set(
    sheet.exams.flatMap((exam) =>
      (exam.row?.result?.subjects ?? []).map((subject) => subject.subjectId),
    ),
  ).size;
  const studentCoScholastic = coScholasticRecords.filter(
    (record) => record.studentId === sheet.studentId,
  );
  const examLabel =
    scope === 'EXAM'
      ? (sheet.exams[0]?.examName ?? 'Examination')
      : `Overall (Annual) · ${sheet.exams.length} exam${sheet.exams.length === 1 ? '' : 's'}`;
  const outcome = OUTCOME_STYLES[sheet.outcome];
  const progress = Math.min(100, Math.max(0, sheet.percentage));

  return (
    <motion.article
      variants={listItem}
      className="group relative flex flex-col overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-[0_24px_48px_-24px_rgba(15,23,42,0.35)]"
    >
      <div className="relative h-[78px] overflow-hidden bg-gradient-to-br from-[#0F766E] via-teal-600 to-cyan-600">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full border-[16px] border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-14 h-24 w-24 rounded-full bg-white/10 blur-2xl"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-4 pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-white ring-1 ring-white/20 backdrop-blur-sm">
            <GraduationCap className="h-3 w-3" />
            Student report
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ring-1 backdrop-blur-sm ${outcome.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${outcome.dot}`} />
            {sheet.outcome}
          </span>
        </div>
        <span className="absolute bottom-3 left-4 inline-flex max-w-[86%] items-center gap-1.5 text-[10px] font-bold text-teal-50/90">
          <Award className="h-3 w-3 shrink-0" />
          <span className="truncate" title={examLabel}>
            {examLabel}
          </span>
        </span>
      </div>

      <div className="relative flex flex-1 flex-col px-4 pb-4">
        <div className="-mt-7 flex items-end justify-between">
          <div className="relative">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-[#0F766E] text-base font-black text-white shadow-lg shadow-teal-900/25 ring-4 ring-white">
              {initials(sheet.studentName)}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${outcome.dot}`}
            />
          </div>
          <span className="mb-1 rounded-lg bg-[#F1F5F9] px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[#64748B]">
            {sheet.status === 'COMPLETE' ? 'Finalized' : 'Provisional'}
          </span>
        </div>

        <h3
          className="mt-2.5 truncate text-[15px] font-black tracking-tight text-[#0F172A]"
          title={sheet.studentName}
        >
          {sheet.studentName}
        </h3>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-[#64748B]">
          Roll {sheet.rollNumber} · {sheet.className}
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Marks secured
            </p>
            <p className="mt-1 font-mono text-base font-black leading-none text-[#0F172A]">
              {sheet.totalObtained}
              <span className="text-xs font-bold text-[#94A3B8]">/{sheet.totalFull}</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${outcome.bar}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <div className="rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wider text-teal-700/70">
              Percentage
            </p>
            <p className="mt-1 font-mono text-base font-black leading-none text-[#0F766E]">
              {sheet.percentage.toFixed(2)}%
            </p>
            <p className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold text-teal-700">
              <TrendingUp className="h-3 w-3" /> Grade {sheet.grade ?? '—'}
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-[#FCFDFD] px-2.5 py-2 text-[10px] font-bold text-[#64748B]">
          <span className="inline-flex min-w-0 items-center gap-1.5" title="Subjects assessed">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-teal-600" />
            {subjectCount} subs
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5" title="Class rank">
            <Award className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            Rank {sheet.rank ? `#${sheet.rank}` : '—'}
          </span>
          {scope === 'OVERALL' && (
            <span className="inline-flex min-w-0 items-center gap-1.5" title="Co-scholastic grades">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              {studentCoScholastic.length} grades
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpen(sheet)}
          className="no-print mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-teal-600 px-3 py-2.5 text-[11px] font-black uppercase tracking-[0.12em] text-white shadow-md shadow-teal-900/15 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] active:translate-y-0"
          aria-label={`Open marksheet for ${sheet.studentName}`}
        >
          Open marksheet
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
      </div>
    </motion.article>
  );
}
