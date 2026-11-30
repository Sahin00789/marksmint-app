import React from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ChevronRight, FileCheck2 } from 'lucide-react';
import {
  publishedGroupPath,
  type PublishedEntryGroup,
  type PublicSchool,
} from '../data/directory.js';

/** One exam / overall card. Class selection happens on the lookup form. */
export function PublishedGroupCard({
  school,
  group,
}: {
  school: PublicSchool;
  group: PublishedEntryGroup;
}) {
  const GroupIcon = group.type === 'EXAM' ? FileCheck2 : BarChart3;

  return (
    <Link
      to={publishedGroupPath(school, group)}
      aria-label={`Open lookup for ${group.title}, ${group.academicYearName}`}
      className="group flex h-full flex-col rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3.5 transition-all hover:-translate-y-0.5 hover:border-[#0F766E]/50 hover:bg-white hover:shadow-[0_16px_30px_-24px_rgba(15,118,110,0.6)]"
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            group.type === 'EXAM' ? 'bg-teal-100 text-[#0F766E]' : 'bg-indigo-100 text-indigo-600'
          }`}
        >
          <GroupIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
            {group.type === 'EXAM' ? 'Examination' : 'Overall'}
          </p>
          <h3 className="mt-0.5 truncate text-sm font-semibold text-[#0F172A]">{group.title}</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">{group.academicYearName}</p>
        </div>
        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8] transition-all group-hover:translate-x-0.5 group-hover:text-[#0F766E]" />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {group.entries.map((entry) => (
          <span
            key={entry.id}
            className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475569]"
          >
            {entry.className}
          </span>
        ))}
      </div>
      <p className="mt-auto pt-3 text-[11px] font-semibold text-[#0F766E]">
        {group.entries.length} {group.entries.length === 1 ? 'class' : 'classes'} available
      </p>
    </Link>
  );
}

/** A titled, wrapping row of exam / overall cards for one school. */
export const PublishedGroupSection: React.FC<{
  school: PublicSchool;
  title: string;
  groups: PublishedEntryGroup[];
}> = ({ school, title, groups }) => {
  if (groups.length === 0) return null;

  return (
    <div>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
        {title}
      </h3>
      <div className="flex flex-wrap gap-3">
        {groups.map((group) => (
          <div key={group.key} className="min-w-[260px] flex-1 basis-[260px]">
            <PublishedGroupCard school={school} group={group} />
          </div>
        ))}
      </div>
    </div>
  );
};
