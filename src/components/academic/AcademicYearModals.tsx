import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '../ui/Button.js';
import { ErrorBanner } from '../ui/Feedback.js';
import { Field, TextInput } from '../ui/Form.js';
import { Modal } from '../ui/Modal.js';
import { academicYearApi } from '../../services/endpoints/academic.api.js';
import type { AcademicYear } from '../../types/domain.js';
import { todayIso } from '../../utils/format.js';

export function AcademicYearFormModal({
  open,
  year,
  onClose,
  onSaved,
}: {
  open: boolean;
  year?: AcademicYear;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(year?.name ?? '');
  const [startDate, setStartDate] = useState(year?.startDate ?? todayIso());
  const [endDate, setEndDate] = useState(year?.endDate ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (name.trim().length < 4) throw new Error('Name must be at least 4 characters.');
      if (!startDate || !endDate) throw new Error('Start and end dates are required.');
      if (endDate <= startDate) throw new Error('End date must be after the start date.');
      if (year) {
        return academicYearApi.update(year.id, {
          name: name.trim(),
          startDate,
          endDate,
        });
      }
      return academicYearApi.create({
        name: name.trim(),
        startDate,
        endDate,
        status: 'ACTIVE',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['academic-years'] });
      onSaved();
    },
  });

  return (
    <Modal
      open={open}
      title={year ? 'Edit academic year' : 'Create academic year'}
      description={
        year
          ? 'Dates can be corrected until the year is closed.'
          : 'Creates an active academic year ready for use.'
      }
      onClose={onClose}
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            onClick={() => {
              setLocalError(null);
              mutation.mutate();
            }}
          >
            {year ? 'Save changes' : 'Create year'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {(mutation.error || localError) && (
          <ErrorBanner error={localError ?? mutation.error} title="Check the academic year details" />
        )}
        <Field label="Academic year name" htmlFor="year-name" required hint="For example: 2026–2027">
          <TextInput
            id="year-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="2026–2027"
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="year-start" required>
            <TextInput
              id="year-start"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </Field>
          <Field label="End date" htmlFor="year-end" required>
            <TextInput
              id="year-end"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
