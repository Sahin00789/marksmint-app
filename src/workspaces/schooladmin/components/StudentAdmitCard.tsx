import { motion } from 'framer-motion';
import dayjs from 'dayjs';
import { BookOpen, IdCard, Printer, QrCode } from 'lucide-react';
import { listItem } from '../../../components/motion/animations.js';
import type { AdmitCardScheduleItem, AdmitCardStudent } from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';

export interface ScheduleGroup {
  subjectId: string;
  name: string;
  code: string | null;
  optional: boolean;
  items: AdmitCardScheduleItem[];
}

/** Mirror the printable card: opted-out electives never reach the preview card. */
export function scheduleForStudent(
  schedule: AdmitCardScheduleItem[],
  student: AdmitCardStudent,
): AdmitCardScheduleItem[] {
  return schedule.filter(
    (item) => !item.isOptional || student.optedInSubjectIds.includes(item.subjectId),
  );
}

export function groupSchedule(items: AdmitCardScheduleItem[]): ScheduleGroup[] {
  const groups = new Map<string, ScheduleGroup>();
  for (const item of items) {
    const group = groups.get(item.subjectId) ?? {
      subjectId: item.subjectId,
      name: item.subjectName,
      code: item.subjectCode,
      optional: item.isOptional,
      items: [],
    };
    group.items.push(item);
    groups.set(item.subjectId, group);
  }
  return [...groups.values()];
}

export function evaluationLabel(value: AdmitCardScheduleItem['evaluationType']): string {
  if (value === 'WRITTEN') return 'Written';
  if (value === 'ORAL') return 'Oral';
  if (value === 'PRACTICAL') return 'Practical';
  if (value === 'THEORY') return 'Theory';
  if (value === 'INTERNAL') return 'Internal';
  return 'Evaluation';
}

function shortDate(value: string | null | undefined): string {
  if (!value) return 'TBA';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM') : value;
}

function documentTime(value: string | null | undefined): string {
  if (!value) return '—';
  const [hourText, minuteText] = String(value).split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return String(value);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function compactTime(value: string | null | undefined): string {
  if (!value) return '--:--';
  const [hourText, minuteText] = String(value).split(':');
  if (!hourText || !minuteText) return String(value);
  return `${hourText.padStart(2, '0')}:${minuteText.slice(0, 2)}`;
}

/** Each evaluation keeps its own date and full start–end window. */
export function evaluationWindow(item: AdmitCardScheduleItem): {
  date: string;
  time: string;
  fullTime: string;
} {
  const { examDate, startTime, endTime } = item.schedule ?? {};
  const hasTime = Boolean(startTime || endTime);
  return {
    date: shortDate(examDate),
    time: hasTime ? `${compactTime(startTime)}–${compactTime(endTime)}` : 'TBA',
    fullTime: hasTime
      ? `${documentTime(startTime)} – ${documentTime(endTime)}`
      : 'Timing TBA',
  };
}

export interface StudentAdmitCardProps {
  student: AdmitCardStudent;
  examName: string;
  classLabel: string;
  academicYearName: string;
  examWindow: string;
  schedule: AdmitCardScheduleItem[];
  onPrint?: () => void;
  /** Bulk preview renders the candidate's real QR on each card. */
  showQr?: boolean;
  qrDataUrl?: string | null;
}

export function StudentAdmitCard({
  student,
  examName,
  classLabel,
  academicYearName,
  examWindow,
  schedule,
  onPrint,
  showQr = false,
  qrDataUrl,
}: StudentAdmitCardProps) {
  const studentSchedule = scheduleForStudent(schedule, student);
  const groups = groupSchedule(studentSchedule);
  const evaluationCount = studentSchedule.length;
  const totalMarks = studentSchedule.reduce((sum, item) => sum + Number(item.fullMarks || 0), 0);
  const rollLabel = student.rollNumber ?? 'N/A';

  return (
    <motion.article
      variants={listItem}
      className="group relative flex flex-col overflow-hidden rounded-[20px] border border-sky-100 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_24px_48px_-24px_rgba(2,132,199,0.4)]"
    >
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0284C7] to-[#0F766E] px-3 py-2.5 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full border-[14px] border-white/10"
        />
        <div className="relative flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] ring-1 ring-white/25">
            <IdCard className="h-2.5 w-2.5" /> Admit card
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black text-sky-800">
            R {rollLabel}
          </span>
        </div>
        <h3
          className="relative mt-1.5 truncate text-sm font-black leading-tight tracking-tight"
          title={examName}
        >
          {examName || 'Examination'}
        </h3>
        <p className="relative mt-0.5 truncate text-[9px] font-semibold text-sky-50/90">
          {academicYearName || '—'}
          {examWindow ? ` · ${examWindow}` : ''}
        </p>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-50 text-sm font-black text-sky-700 ring-1 ring-sky-100">
            {student.photoDataUrl ? (
              <img
                src={student.photoDataUrl}
                alt={student.fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              student.fullName.trim().charAt(0).toUpperCase() || 'S'
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h4
              className="truncate text-[13px] font-black leading-tight text-[#0F172A]"
              title={student.fullName}
            >
              {student.fullName}
            </h4>
            <p className="truncate text-[10px] font-semibold text-[#64748B]">
              {classLabel || 'Class'} · Roll {rollLabel}
            </p>
            <p
              className="truncate text-[9px] font-medium text-[#94A3B8]"
              title={`Guardian: ${student.guardianName || '—'} · DOB: ${formatDate(student.dateOfBirth)}`}
            >
              G: {student.guardianName || '—'} · DOB {formatDate(student.dateOfBirth)}
            </p>
          </div>
        </div>

        {showQr ? (
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-sky-100 bg-sky-50/50 p-2">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-sky-100 bg-white">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${student.fullName}'s admit card`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode className="h-5 w-5 animate-pulse text-sky-300" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-wider text-sky-700">
                Actual admit QR
              </p>
              <p className="truncate text-[9px] font-semibold text-[#64748B]">
                {qrDataUrl ? `Unique to roll ${rollLabel} · scannable` : 'Generating QR…'}
              </p>
            </div>
          </div>
        ) : null}

        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-sky-50 px-2 py-1">
          <span className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-sky-700">
            <BookOpen className="h-3 w-3" /> Exam schedule
          </span>
          <span className="font-mono text-[9px] font-black text-sky-700">
            {groups.length} sub · {evaluationCount} eval · {totalMarks}m
          </span>
        </div>

        {groups.length > 0 ? (
          <div className="mt-1.5 max-h-[148px] space-y-1 overflow-y-auto pr-0.5">
            {groups.map((group, index) => {
              const codeLabel = [group.code, group.optional ? 'Optional' : null]
                .filter(Boolean)
                .join(' · ');
              const subjectMarks = group.items.reduce(
                (sum, item) => sum + Number(item.fullMarks || 0),
                0,
              );
              return (
                <div
                  key={group.subjectId}
                  className="overflow-hidden rounded-lg border border-sky-100"
                >
                  <div className="flex items-center gap-1.5 bg-sky-50/60 px-2 py-1">
                    <span className="text-[8px] font-black text-sky-700">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <p
                      className="min-w-0 flex-1 truncate text-[10px] font-black text-[#0F172A]"
                      title={group.name}
                    >
                      {group.name}
                    </p>
                    {codeLabel ? (
                      <span className="shrink-0 rounded bg-white px-1 py-0.5 text-[8px] font-bold text-sky-700 ring-1 ring-sky-100">
                        {codeLabel}
                      </span>
                    ) : null}
                    <span className="shrink-0 font-mono text-[9px] font-black text-sky-700">
                      {subjectMarks}m
                    </span>
                  </div>

                  <div className="divide-y divide-[#F1F5F9]">
                    {group.items.map((item) => {
                      const { date, time, fullTime } = evaluationWindow(item);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-1.5 px-2 py-1 text-[9px]"
                        >
                          <span className="shrink-0 rounded bg-sky-50 px-1 py-0.5 text-[8px] font-black uppercase text-sky-700 ring-1 ring-sky-100">
                            {evaluationLabel(item.evaluationType)}
                          </span>
                          <span className="shrink-0 font-mono font-bold text-[#0F172A]">
                            {date}
                          </span>
                          <span
                            className="min-w-0 truncate font-semibold text-[#64748B]"
                            title={fullTime}
                          >
                            {time}
                          </span>
                          <span className="ml-auto shrink-0 font-mono font-bold text-sky-700">
                            {item.fullMarks}m
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-1.5 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-2 text-center text-[10px] font-medium text-[#94A3B8]">
            No subjects configured
          </p>
        )}

        {onPrint ? (
          <button
            type="button"
            onClick={onPrint}
            aria-label={`Print admit card for ${student.fullName}`}
            className="no-print mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0284C7] to-[#0F766E] text-[10px] font-black uppercase tracking-[0.1em] text-white shadow-sm transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            <Printer className="h-3.5 w-3.5" /> Print admit card
          </button>
        ) : null}
      </div>
    </motion.article>
  );
}
