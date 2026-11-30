import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Lock } from 'lucide-react';
import { Button } from '../ui/Button.js';
import { ErrorBanner } from '../ui/Feedback.js';
import { Field, TextArea, TextInput } from '../ui/Form.js';
import { Modal } from '../ui/Modal.js';
import { academicYearApi } from '../../services/endpoints/academic.api.js';
import { examApi } from '../../services/endpoints/exams.api.js';
import { studentApi } from '../../services/endpoints/students.api.js';
import type { AcademicYear } from '../../types/domain.js';
import { apiErrorMessage } from '../../utils/api-error.js';

export function CloseAcademicYearModal({
  year,
  onClose,
  onSaved,
}: {
  year: AcademicYear;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const mutation = useMutation({
    mutationFn: () => {
      if (reason.trim().length < 3) throw new Error('A reason is required to close a year.');
      return academicYearApi.close(year.id, reason.trim());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['academic-years'] });
      onSaved();
    },
  });

  return (
    <Modal
      open
      title={`Close ${year.name}?`}
      description="Closing makes the session read-only for placements, assignments and grading changes."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Close academic year
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-4 w-4" /> This cannot be reopened in V1.
          </div>
          <p className="mt-1">
            Promote or complete student records before closing. This cannot be undone.
          </p>
        </div>
        <Field label="Closure reason" htmlFor="close-reason" required>
          <TextArea
            id="close-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe why this year is being closed."
          />
        </Field>
      </div>
    </Modal>
  );
}

export function DeleteAcademicYearModal({
  year,
  onClose,
  onSaved,
}: {
  year: AcademicYear;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [typedName, setTypedName] = useState('');
  const confirmed = typedName.trim() === year.name;

  const studentsQuery = useQuery({
    queryKey: ['students', 'year-count', year.id],
    queryFn: () => studentApi.list({ academicYearId: year.id, pageSize: 1 }),
    staleTime: 30_000,
  });
  const examsQuery = useQuery({
    queryKey: ['examinations', 'year-count', year.id],
    queryFn: () => examApi.list({ academicYearId: year.id }),
    staleTime: 30_000,
  });
  const studentCount = studentsQuery.data?.meta.total;
  const examCount = examsQuery.data?.length;

  const mutation = useMutation({
    mutationFn: () => {
      if (!confirmed) throw new Error(`Type ${year.name} exactly to confirm.`);
      return academicYearApi.delete(year.id, typedName.trim());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['academic-years'] });
      onSaved();
    },
  });

  return (
    <Modal
      open
      title={`Delete ${year.name}?`}
      description="This permanently removes the academic year from the school."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            disabled={!confirmed}
            onClick={() => mutation.mutate()}
          >
            {studentCount !== undefined && examCount !== undefined
              ? `Delete · ${studentCount} students · ${examCount} exams`
              : 'Delete academic year'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && (
          <ErrorBanner error={new Error(apiErrorMessage(mutation.error))} title="Could not delete" />
        )}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Students
            </span>
            <span className="mt-0.5 block font-mono text-lg font-extrabold text-[#0F172A]">
              {studentsQuery.isLoading ? '…' : (studentCount ?? '—')}
            </span>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Examinations
            </span>
            <span className="mt-0.5 block font-mono text-lg font-extrabold text-[#0F172A]">
              {examsQuery.isLoading ? '…' : (examCount ?? '—')}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Caution: this cannot be undone
          </div>
          <p className="mt-1">
            Any students, classes, examinations or results still linked to this session will block
            deletion. Remove or move those records first.
          </p>
        </div>
        <Field
          label={`Type the session name “${year.name}” to confirm`}
          htmlFor="delete-year-confirm"
          required
        >
          <TextInput
            id="delete-year-confirm"
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            placeholder={year.name}
            autoComplete="off"
          />
        </Field>
      </div>
    </Modal>
  );
}
