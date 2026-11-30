import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { marksApi } from '../../../services/endpoints/marks.api.js';
import type { MarksheetListItem } from '../../../types/domain.js';
import { formatDateTime } from '../../../utils/format.js';

interface Props {
  open: boolean;
  onClose: () => void;
  marksheet: MarksheetListItem | null;
}

function localParts(value: string | null): { date: string; time: string } {
  if (!value) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const offset = tomorrow.getTimezoneOffset() * 60_000;
    const iso = new Date(tomorrow.getTime() - offset).toISOString();
    return { date: iso.slice(0, 10), time: '23:59' };
  }
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  const local = new Date(date.getTime() - offset).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

export function MarksEntryWindowModal({ open, onClose, marksheet }: Props) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('23:59');

  useEffect(() => {
    if (!open || !marksheet) return;
    const parts = localParts(marksheet.marksEntryEndAt);
    setDate(parts.date);
    setTime(parts.time);
  }, [open, marksheet]);

  const mutation = useMutation({
    mutationFn: (value: string | null) => marksheet ? marksApi.setEntryWindow(marksheet.id, value) : Promise.reject(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['marks'] }),
        queryClient.invalidateQueries({ queryKey: ['student-marksheets'] }),
      ]);
      onClose();
    },
  });

  const save = () => {
    if (!date || !time) return;
    mutation.mutate(new Date(`${date}T${time}`).toISOString());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      icon={<CalendarClock className="h-5 w-5" />}
      title="Marks entry deadline"
      description={`${marksheet?.examName ?? ''} · ${marksheet?.className ?? ''} · ${marksheet?.subjectName ?? ''}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!marksheet?.marksEntryEndAt || mutation.isPending}
            onClick={() => mutation.mutate(null)}
          >
            Clear deadline
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" loading={mutation.isPending} disabled={!date || !time} onClick={save}>
              Save deadline
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#475569]">
          Marks entry opens on the exam date at the exam&apos;s end time. Set when it closes; teachers
          cannot save marks after this deadline, while admin corrections remain available.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
              End date
            </span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
              End time
            </span>
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm"
            />
          </label>
        </div>
        {marksheet?.marksEntryEndAt && (
          <p className="text-[11px] text-[#64748B]">
            Current deadline: {formatDateTime(marksheet.marksEntryEndAt)}
          </p>
        )}
        {mutation.error && (
          <ErrorBanner
            error={mutation.error}
            onRetry={() => {
              mutation.reset();
              save();
            }}
          />
        )}
      </div>
    </Modal>
  );
}
