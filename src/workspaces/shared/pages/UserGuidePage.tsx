import React from 'react';
import { BookOpen, Info } from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { USER_GUIDES } from '../data/user-guides.js';

export const UserGuidePage: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const role = user?.role === 'TEACHER' ? 'TEACHER' : 'SCHOOL_ADMIN';
  const guides = USER_GUIDES.filter((guide) => guide.roles.includes(role));

  return (
    <div className="space-y-5">
      <PageHeader
        title="User guide"
        description="Step-by-step help for the screens available in your workspace."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'User guide' }]}
        icon={BookOpen}
      />

      <div className="grid gap-4">
        {guides.map((guide) => (
          <section
            key={guide.id}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5"
          >
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#0F172A]">{guide.title}</h2>
              <p className="mt-1 text-sm text-[#64748B]">{guide.description}</p>
            </div>

            <ol className="mt-4 grid gap-3 sm:grid-cols-2">
              {guide.steps.map((step, index) => (
                <li
                  key={`${guide.id}-${step.label}`}
                  className="flex gap-3 rounded-xl border border-[#E2EAE8] bg-[#F8FAFC] px-4 py-3"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold tabular-nums text-white">
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-[#0F172A]">
                      {step.label}
                    </span>
                    <span className="mt-1 block text-[12px] leading-6 text-[#64748B]">
                      {step.detail}
                    </span>
                  </span>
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
        ))}
      </div>
    </div>
  );
};
