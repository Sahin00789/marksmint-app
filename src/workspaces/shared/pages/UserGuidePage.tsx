import React from 'react';
import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  Info,
  PenLine,
  Printer,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { USER_GUIDES, type GuideSection } from '../data/user-guides.js';

interface GuideGroup {
  label: string;
  ids: string[];
}

const ADMIN_GROUPS: GuideGroup[] = [
  { label: 'Setup & enrollment', ids: ['classes-subjects', 'students'] },
  { label: 'Exams & marks', ids: ['examinations', 'marks-admin'] },
  { label: 'Results & records', ids: ['results-publish', 'marksheets'] },
];

const TEACHER_GROUPS: GuideGroup[] = [
  { label: 'Teaching', ids: ['teacher-exams'] },
  { label: 'Evaluation', ids: ['marks-teacher'] },
  { label: 'Results', ids: ['teacher-results'] },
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
  const groupDefs = isTeacher ? TEACHER_GROUPS : ADMIN_GROUPS;

  const guideById = new Map(guides.map((guide) => [guide.id, guide] as const));
  const groups = groupDefs
    .map((group) => ({
      label: group.label,
      guides: group.ids
        .map((id) => guideById.get(id))
        .filter((guide): guide is GuideSection => Boolean(guide)),
    }))
    .filter((group) => group.guides.length > 0);
  const orderedGuides = groups.flatMap((group) => group.guides);
  const chapterNumber = new Map(
    orderedGuides.map((guide, index) => [guide.id, String(index + 1).padStart(2, '0')] as const),
  );
  const groupLabel = new Map<string, string>();
  groups.forEach((group) => {
    group.guides.forEach((guide) => groupLabel.set(guide.id, group.label));
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="User guide"
        description="A step-by-step walkthrough of the marks workflow, from setting up the academic structure to publishing results."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'User guide' }]}
        icon={BookOpen}
      />

      <section className="relative overflow-hidden rounded-2xl border border-[#D9E9E5] bg-gradient-to-br from-[#F0FDFA] via-white to-[#EEF2FF] p-4 shadow-xs sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-teal-200/30 blur-2xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm ring-1 ring-teal-100">
              <Workflow className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-700">
                {isTeacher ? 'Teacher workflow' : 'School administrator workflow'}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[#0F172A]">
                Run a complete academic year
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-[#64748B]">
                Follow the workflow in order: set up classes and subjects, register students,
                configure examinations, then verify marks and publish results. Use the guide map to
                jump to any chapter.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-teal-200 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
            Active year applies
          </span>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-teal-100/80 pt-3 text-[11px] leading-5 text-[#64748B]">
          <span className="flex items-center gap-2">
            <Info className="h-3.5 w-3.5 shrink-0 text-teal-600" />
            The active academic year in the top bar applies to every step.
          </span>
          <span>
            {isTeacher
              ? 'Exam setup and publication are owned by your school administrator.'
              : 'Marks verification and printed records sit between configuration and publication.'}
          </span>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <nav
            aria-label="Guide map"
            className="rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xs lg:p-3"
          >
            <p className="hidden px-1.5 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8] lg:block">
              Guide map
            </p>

            {/* Big screens: grouped workflow tree. */}
            <ol className="hidden space-y-3 lg:block">
              {groups.map((group, groupIndex) => (
                <li key={group.label}>
                  <div className="flex items-center gap-2 px-1">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[9px] font-bold tabular-nums text-white">
                      {groupIndex + 1}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#475569]">
                      {group.label}
                    </span>
                  </div>
                  <ul className="relative ml-[0.9rem] mt-1.5 space-y-0.5 border-l border-[#CBD5E1] pl-3">
                    {group.guides.map((guide) => {
                      const Icon = GUIDE_ICONS[guide.id] ?? BookOpen;
                      return (
                        <li key={guide.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute -left-3 top-1/2 h-px w-2.5 -translate-y-1/2 bg-[#CBD5E1]"
                          />
                          <a
                            href={`#guide-${guide.id}`}
                            className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-[#F0FDFA] hover:text-teal-700"
                          >
                            <span className="text-[10px] font-bold tabular-nums text-[#94A3B8]">
                              {chapterNumber.get(guide.id)}
                            </span>
                            <Icon className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                            <span className="text-[12px] font-semibold text-[#475569]">
                              {guide.title}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>

            {/* Small screens: horizontal chapter rail. */}
            <ol className="flex gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
              {orderedGuides.map((guide) => {
                const Icon = GUIDE_ICONS[guide.id] ?? BookOpen;
                return (
                  <li key={guide.id} className="shrink-0">
                    <a
                      href={`#guide-${guide.id}`}
                      className="flex items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2 transition hover:bg-[#F0FDFA] hover:text-teal-700"
                    >
                      <span className="text-[10px] font-bold tabular-nums text-[#94A3B8]">
                        {chapterNumber.get(guide.id)}
                      </span>
                      <Icon className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      <span className="text-[12px] font-semibold text-[#475569]">{guide.title}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>

        <div className="min-w-0 space-y-4">
          {orderedGuides.map((guide) => {
            const GuideIcon = GUIDE_ICONS[guide.id] ?? BookOpen;
            return (
              <section
                key={guide.id}
                id={`guide-${guide.id}`}
                aria-labelledby={`guide-${guide.id}-title`}
                className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs"
              >
                <header className="flex items-start gap-3 border-b border-[#EEF2F6] px-4 py-4 sm:px-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold tabular-nums text-teal-700 ring-1 ring-teal-100">
                    {chapterNumber.get(guide.id)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-teal-700">
                      {groupLabel.get(guide.id)}
                    </p>
                    <h2
                      id={`guide-${guide.id}-title`}
                      className="mt-0.5 text-base font-semibold tracking-tight text-[#0F172A]"
                    >
                      {guide.title}
                    </h2>
                    <p className="mt-1 max-w-3xl text-sm leading-6 text-[#64748B]">
                      {guide.description}
                    </p>
                  </div>
                  <span className="ml-auto hidden shrink-0 items-center gap-1.5 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] sm:inline-flex">
                    <GuideIcon className="h-3 w-3" />
                    {guide.steps.length} steps
                  </span>
                </header>

                <ol
                  aria-label={`${guide.title} steps`}
                  className="divide-y divide-[#EEF2F6] px-4 sm:px-5"
                >
                  {guide.steps.map((step, index) => (
                    <li key={`${guide.id}-${step.label}`} className="flex gap-3 py-3.5">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[11px] font-bold tabular-nums text-[#475569]">
                        {index + 1}
                      </span>
                      <div className="min-w-0 max-w-3xl">
                        <p className="text-[13px] font-semibold text-[#0F172A]">{step.label}</p>
                        <p className="mt-0.5 text-[13px] leading-6 text-[#64748B]">
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                {guide.note && (
                  <div className="flex items-start gap-2.5 border-t border-[#CBEAE3] bg-[#E9F7F3]/60 px-4 py-3 sm:px-5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                    <p className="max-w-3xl text-[12px] leading-6 text-[#115E59]">{guide.note}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
