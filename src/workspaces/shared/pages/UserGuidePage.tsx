import React from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Info,
  PenLine,
  Printer,
  Send,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { USER_GUIDES } from '../data/user-guides.js';

interface FlowStep {
  title: string;
  detail: string;
  guideId: string;
  icon: LucideIcon;
}

const ADMIN_FLOW: FlowStep[] = [
  { title: 'Set up', detail: 'Classes, subjects and codes', guideId: 'classes-subjects', icon: BookOpen },
  { title: 'Add students', detail: 'Roster, placements and photos', guideId: 'students', icon: Users },
  { title: 'Create an exam', detail: 'Subjects, components and teachers', guideId: 'examinations', icon: ClipboardList },
  { title: 'Enter & verify', detail: 'Drafts, submissions and approvals', guideId: 'marks-admin', icon: PenLine },
  { title: 'Publish results', detail: 'Readiness check and release', guideId: 'results-publish', icon: ShieldCheck },
  { title: 'Print records', detail: 'Marksheets and PDF exports', guideId: 'marksheets', icon: Printer },
];

const TEACHER_FLOW: FlowStep[] = [
  { title: 'Review exams', detail: 'Read-only setup and schedules', guideId: 'teacher-exams', icon: ClipboardList },
  { title: 'Enter marks', detail: 'Grid or Rapid Entry drafts', guideId: 'marks-teacher', icon: PenLine },
  { title: 'Submit', detail: 'Send evaluations for review', guideId: 'marks-teacher', icon: Send },
  { title: 'Check results', detail: 'Published class result sheet', guideId: 'teacher-results', icon: FileCheck2 },
];

const GUIDE_ICONS: Record<string, LucideIcon> = {
  'classes-subjects': BookOpen,
  students: Users,
  examinations: ClipboardList,
  'marks-admin': PenLine,
  'results-publish': ShieldCheck,
  marksheets: Printer,
  'teacher-exams': ClipboardList,
  'marks-teacher': PenLine,
  'teacher-results': FileCheck2,
};

export const UserGuidePage: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const role = user?.role === 'TEACHER' ? 'TEACHER' : 'SCHOOL_ADMIN';
  const isTeacher = role === 'TEACHER';
  const guides = USER_GUIDES.filter((guide) => guide.roles.includes(role));
  const flow = isTeacher ? TEACHER_FLOW : ADMIN_FLOW;
  const flowGridClass = isTeacher
    ? 'sm:grid-cols-2 lg:grid-cols-4'
    : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6';
  const flowLineClass = isTeacher ? 'hidden lg:block' : 'hidden xl:block';

  return (
    <div className="space-y-5">
      <PageHeader
        title="User guide"
        description="Follow the workflow from setup to published records, then open the detailed steps for each screen."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'User guide' }]}
        icon={BookOpen}
      />

      <section className="relative overflow-hidden rounded-2xl border border-[#D9E9E5] bg-gradient-to-br from-[#F0FDFA] via-white to-[#EEF2FF] p-4 shadow-xs sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-teal-200/30 blur-2xl" />

        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm ring-1 ring-teal-100">
              <Workflow className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">Your workflow at a glance</h2>
                <span className="rounded-full border border-teal-200 bg-white/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  {isTeacher ? 'Teacher flow' : 'School administrator flow'}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
                Follow the year from setup to release. Tap any step to open its detailed guide.
              </p>
            </div>
          </div>
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[#64748B] sm:flex">
            <ArrowRight className="h-3.5 w-3.5 text-teal-600" /> Tap a step to jump
          </span>
        </div>

        <div className="relative mt-5">
          <div
            className={`absolute left-6 right-6 top-[31px] h-px bg-gradient-to-r from-teal-200 via-indigo-200 to-amber-200 ${flowLineClass}`}
          />
          <nav
            aria-label="Workflow steps"
            className={`flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:overflow-visible ${flowGridClass}`}
          >
            {flow.map((step, index) => (
              <a
                key={`${step.guideId}-${step.title}`}
                href={`#guide-${step.guideId}`}
                className="group relative flex min-w-[190px] snap-start flex-col gap-2 rounded-2xl border border-white/80 bg-white/85 p-3.5 shadow-sm ring-1 ring-slate-900/5 backdrop-blur transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md sm:min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition group-hover:bg-teal-600 group-hover:text-white">
                    <step.icon className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                    Step {index + 1}
                  </span>
                </div>
                <span className="text-sm font-semibold text-[#0F172A]">{step.title}</span>
                <span className="text-[11px] leading-5 text-[#64748B]">{step.detail}</span>
                <span className="mt-auto inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  Open guide
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </a>
            ))}
          </nav>
        </div>

        <p className="relative mt-3 flex items-start gap-2 text-[11px] leading-5 text-[#64748B]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span>
            The active academic year in the top bar applies to every step.{' '}
            {isTeacher
              ? 'Exam setup and publication are owned by your school administrator.'
              : 'Admit cards and hall plans are optional extras once an exam is configured.'}
          </span>
        </p>
      </section>

      <nav
        aria-label="Jump to a guide"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3 shadow-xs"
      >
        <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
          Jump to
        </span>
        {guides.map((guide) => (
          <a
            key={guide.id}
            href={`#guide-${guide.id}`}
            className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#475569] transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
          >
            {guide.title}
          </a>
        ))}
      </nav>

      <div className="grid gap-4">
        {guides.map((guide) => {
          const GuideIcon = GUIDE_ICONS[guide.id] ?? BookOpen;
          return (
            <section
              key={guide.id}
              id={`guide-${guide.id}`}
              aria-labelledby={`guide-${guide.id}-title`}
              className="scroll-mt-24 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                  <GuideIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id={`guide-${guide.id}-title`}
                      className="text-base font-semibold text-[#0F172A]"
                    >
                      {guide.title}
                    </h2>
                    <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      {guide.steps.length} steps
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#64748B]">{guide.description}</p>
                </div>
              </div>

              <ol
                aria-label={`${guide.title} steps`}
                className="mt-4 flex snap-x gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4"
              >
                {guide.steps.map((step, index) => (
                  <li
                    key={`${guide.id}-${step.label}`}
                    className="relative flex min-w-[220px] snap-start flex-col gap-2 rounded-xl border border-[#E2EAE8] bg-[#F8FAFC] p-3.5 transition hover:border-teal-200 hover:bg-white hover:shadow-sm sm:min-w-0"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold tabular-nums text-white">
                      {index + 1}
                    </span>
                    <span className="text-[13px] font-semibold text-[#0F172A]">{step.label}</span>
                    <span className="text-[12px] leading-5 text-[#64748B]">{step.detail}</span>
                    {index < guide.steps.length - 1 && (
                      <span className="absolute -right-2.5 top-4 z-10 hidden h-5 w-5 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#94A3B8] shadow-xs lg:flex">
                        <ChevronRight className="h-3 w-3" />
                      </span>
                    )}
                  </li>
                ))}
              </ol>

              {guide.note && (
                <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#CBEAE3] bg-[#E9F7F3]/70 px-4 py-3 text-[12px] leading-6 text-[#115E59]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                  <span>{guide.note}</span>
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
