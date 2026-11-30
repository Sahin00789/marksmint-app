import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ClipboardList, ExternalLink, FileWarning } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { Modal } from '../../../components/ui/Modal.js';
import type {
  IncompleteStudent,
  MissingSubject,
  MissingSubjectEvaluation,
  MissingEvaluationStatus,
} from '../../../types/results.js';

type Tone = 'danger' | 'warning' | 'success' | 'neutral';

const TONE_CLASSES: Record<Tone, string> = {
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  neutral: 'border-[#E2E8F0] bg-slate-50 text-[#64748B]',
};

function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TONE_CLASSES[tone]}`}>
      {label}
    </span>
  );
}

const formatMarks = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
};

const evaluationTone = (status: MissingEvaluationStatus): Tone =>
  status === 'ENTERED' ? 'success' : status === 'PARTIAL' ? 'warning' : 'danger';

const evaluationLabel = (status: MissingEvaluationStatus): string =>
  status === 'ENTERED' ? 'Entered' : status === 'PARTIAL' ? 'Partial' : 'Missing';

const marksheetTone = (status: string | null | undefined): Tone => {
  if (!status) return 'neutral';
  if (status === 'VERIFIED' || status === 'PUBLISHED') return 'success';
  if (status === 'REJECTED') return 'danger';
  return 'warning';
};

const reasonText = (reason: MissingSubject['reason']): string =>
  reason === 'COMPONENT_MARKS_MISSING'
    ? 'Some evaluation components have no marks'
    : 'Marks entry is not complete for this subject';

function EvaluationTable({ evaluations }: { evaluations: MissingSubjectEvaluation[] }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0]">
      <table className="min-w-full border-collapse text-left text-[11px]">
        <thead className="bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
          <tr>
            <th className="px-3 py-2 font-bold">Evaluation</th>
            <th className="px-3 py-2 text-right font-bold">Full marks</th>
            <th className="px-3 py-2 text-right font-bold">Obtained</th>
            <th className="px-3 py-2 text-right font-bold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9]">
          {evaluations.map((evaluation) => {
            const componentNames = evaluation.components
              .map((component) => component.name)
              .filter((name) => name && name !== evaluation.label);
            return (
              <tr key={evaluation.type}>
                <td className="px-3 py-2 align-top">
                  <span className="font-semibold text-[#0F172A]">{evaluation.label || evaluation.type}</span>
                  {componentNames.length > 0 && (
                    <span className="mt-0.5 block text-[10px] text-[#94A3B8]">
                      {componentNames.join(' · ')}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right font-mono text-[#475569]">
                  {formatMarks(evaluation.fullMarks)}
                </td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-[#0F172A]">
                  {formatMarks(evaluation.obtained)}
                </td>
                <td className="px-3 py-2 text-right">
                  <StatusPill label={evaluationLabel(evaluation.status)} tone={evaluationTone(evaluation.status)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SubjectCard({ subject, studentId }: { subject: MissingSubject; studentId: string }) {
  const evaluations = subject.evaluations ?? [];

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#0F172A]">{subject.subjectName}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {reasonText(subject.reason)} · Full marks{' '}
            <span className="font-mono font-semibold text-[#334155]">{formatMarks(subject.fullMarks)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {subject.marksheetStatus && (
            <StatusPill label={subject.marksheetStatus.replaceAll('_', ' ')} tone={marksheetTone(subject.marksheetStatus)} />
          )}
          {subject.marksheetId ? (
            <Link
              to={`/schooladmin/marks?marksheet=${subject.marksheetId}&student=${studentId}`}
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2 py-1 text-[10px] font-semibold text-[#0F766E] transition-colors hover:bg-teal-50"
            >
              Open marks entry
              <ExternalLink className="h-3 w-3" />
            </Link>
          ) : (
            <StatusPill label="No marksheet configured" tone="neutral" />
          )}
        </div>
      </div>
      {evaluations.length > 0 ? (
        <EvaluationTable evaluations={evaluations} />
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <FileWarning className="h-3.5 w-3.5" />
          Evaluation details were not returned for this readiness result. Re-run readiness to refresh them.
        </p>
      )}
    </div>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  student: IncompleteStudent | null;
  examinationName?: string | null;
}

export const IncompleteEvaluationsModal: React.FC<Props> = ({
  open,
  onClose,
  student,
  examinationName,
}) => {
  const missingSubjects = student?.missingSubjects ?? [];
  const evaluations = missingSubjects.flatMap((subject) => subject.evaluations ?? []);
  const pendingCount = evaluations.filter((evaluation) => evaluation.status !== 'ENTERED').length;
  const scopeLabel = [student?.className, examinationName].filter(Boolean).join(' · ');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Incomplete subject evaluations"
      icon={<ClipboardList className="h-5 w-5" />}
      size="lg"
      description={
        student
          ? `Roll ${student.rollNumber || '—'} · ${student.studentName}${scopeLabel ? ` · ${scopeLabel}` : ''}`
          : undefined
      }
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            <strong>{missingSubjects.length}</strong> subject(s) need attention
            {evaluations.length > 0 && (
              <>
                {' '}and <strong>{pendingCount}</strong> evaluation(s) still need marks
              </>
            )}
            . Publication requires every evaluation of every eligible subject to have marks (including
            zero) or an ABSENT/EXEMPTED outcome.
          </p>
        </div>

        {missingSubjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-slate-50 px-4 py-8 text-center text-xs text-[#64748B]">
            No subject details were returned for this student. Re-run readiness to refresh the report.
          </div>
        ) : (
          <div className="space-y-3">
            {missingSubjects.map((subject) => (
              <SubjectCard key={subject.subjectId} subject={subject} studentId={student?.studentId ?? ''} />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
