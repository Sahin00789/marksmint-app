import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DoorOpen, Plus, Trash2 } from 'lucide-react';

import { Button } from '../../../components/ui/Button.js';
import { Field, SelectInput, TextInput } from '../../../components/ui/Form.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { hallPlanApi } from '../../../services/endpoints/hall-plan.api.js';
import type {
  AdmitCardClassOption,
  ExamHallRoom,
  HallGenderPolicy} from '../../../types/domain.js';

export interface HallRoomFormModalProps {
  open: boolean;
  examinationId: string;
  classOptions: readonly AdmitCardClassOption[];
  room?: ExamHallRoom | null;
  onClose: () => void;
  onSaved: () => void;
}

export function HallRoomFormModal({
  open,
  examinationId,
  classOptions,
  room,
  onClose,
  onSaved,
}: HallRoomFormModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(room?.name ?? '');
  const [columnBenches, setColumnBenches] = useState<number[]>(
    room?.columnBenches?.length ? [...room.columnBenches] : [1],
  );
  const enabledClassIds = new Set(classOptions.map((option) => option.classId));
  const [allowedClassIds, setAllowedClassIds] = useState<string[]>(
    (room?.allowedClassIds ?? classOptions.map((option) => option.classId)).filter((id) =>
      enabledClassIds.has(id),
    ),
  );
  const [genderPolicy, setGenderPolicy] = useState<HallGenderPolicy>(
    room?.genderPolicy ?? 'BOTH',
  );
  const [seatsPerBench, setSeatsPerBench] = useState(room?.seatsPerBench ?? 2);
  const [avoidSameClassAdjacent, setAvoidSameClassAdjacent] = useState(
    room?.avoidSameClassAdjacent ?? true,
  );

  const mutation = useMutation({
    mutationFn: async () => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Room name is required.');
      if (columnBenches.length < 1 || columnBenches.length > 20) {
        throw new Error('Use between 1 and 20 columns.');
      }
      if (
        columnBenches.some(
          (count) => !Number.isInteger(count) || count < 1 || count > 30,
        )
      ) {
        throw new Error('Each column must have between 1 and 30 benches.');
      }
      if (!Number.isInteger(seatsPerBench) || seatsPerBench < 1 || seatsPerBench > 6) {
        throw new Error('Students per bench must be between 1 and 6.');
      }
      if (allowedClassIds.length === 0) throw new Error('Select at least one allowed class.');

      const body = {
        name: trimmed,
        columnBenches,
        allowedClassIds,
        genderPolicy,
        seatsPerBench,
        avoidSameClassAdjacent,
      };
      if (room) return hallPlanApi.update(room.id, body);
      return hallPlanApi.create(examinationId, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hall-plan', 'rooms', examinationId] });
      onSaved();
    },
  });

  const totalBenches = columnBenches.reduce(
    (total, count) => total + (Number.isFinite(count) ? Math.max(0, count) : 0),
    0,
  );
  const totalSeats = totalBenches * (Number.isFinite(seatsPerBench) ? Math.max(0, seatsPerBench) : 0);

  const toggleClass = (classId: string) => {
    setAllowedClassIds((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId],
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={room ? `Configure ${room.name}` : 'Add exam room'}
      description="Seat layout, eligible classes and seating rules for this room."
      icon={<DoorOpen className="h-5 w-5" />}
      size="lg"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {room ? 'Save changes' : 'Add room'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}

        <Field label="Room name" htmlFor="hall-room-name" required>
          <TextInput
            id="hall-room-name"
            value={name}
            maxLength={60}
            placeholder="e.g. Room A / Hall 1"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>

        <Field label="Bench columns" required>
          <div className="space-y-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3">
            <p className="text-[11px] leading-relaxed text-[#64748B]">
              Add one column at a time and set how many benches it has. Columns can have different
              bench counts.
            </p>
            <div className="space-y-2">
              {columnBenches.map((count, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[11px] font-bold text-[#0F766E]">
                    {index + 1}
                  </span>
                  <TextInput
                    type="number"
                    min={1}
                    max={30}
                    className="w-20 text-center"
                    aria-label={`Benches in column ${index + 1}`}
                    value={count}
                    onChange={(event) =>
                      setColumnBenches((current) =>
                        current.map((value, position) =>
                          position === index ? Number(event.target.value) : value,
                        ),
                      )
                    }
                  />
                  <span className="shrink-0 text-xs font-medium text-[#64748B]">benches</span>
                  {columnBenches.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove column ${index + 1}`}
                      className="ml-auto rounded-lg p-2 text-[#94A3B8] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      onClick={() =>
                        setColumnBenches((current) =>
                          current.filter((_, position) => position !== index),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={columnBenches.length >= 20}
                onClick={() => setColumnBenches((current) => [...current, 1])}
              >
                <Plus className="h-3.5 w-3.5" /> Add column
              </Button>
              <span className="text-[11px] text-[#94A3B8]">
                {columnBenches.length} of 20 columns
              </span>
            </div>
          </div>
        </Field>

        <div className="rounded-lg border border-teal-100 bg-teal-50/70 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#0F766E]">
            Layout preview
          </p>
          <div className="mt-2 flex min-h-16 items-end gap-4 overflow-x-auto pb-1">
            {columnBenches.map((count, index) => {
              const safeCount = Number.isFinite(count) ? Math.max(0, count) : 0;
              const shown = Math.min(safeCount, 6);
              return (
                <div key={index} className="flex flex-col items-center gap-1">
                  <div className="flex flex-col-reverse gap-0.5">
                    {Array.from({ length: shown }, (_, benchIndex) => (
                      <span
                        key={benchIndex}
                        className="block h-1.5 w-9 rounded-sm bg-[#0F766E]/70"
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-[#0F766E]">
                    {safeCount} bench{safeCount === 1 ? '' : 'es'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="max-w-xs">
          <Field label="Students per bench" htmlFor="hall-room-seats" required>
            <TextInput
              id="hall-room-seats"
              type="number"
              min={1}
              max={6}
              value={seatsPerBench}
              onChange={(event) => setSeatsPerBench(Number(event.target.value))}
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
          <span className="text-xs font-semibold text-[#475569]">Room capacity</span>
          <span className="text-sm font-black text-[#0F766E]">
            {totalBenches} bench{totalBenches === 1 ? '' : 'es'} ×{' '}
            {Number.isFinite(seatsPerBench) ? Math.max(0, seatsPerBench) : 0} = {totalSeats} seats
          </span>
        </div>

        <Field label="Allowed classes" required hint="Only these classes can be assigned to this room.">
          <div className="flex flex-wrap gap-2 rounded-lg border border-[#CBD5E1] p-2.5">
            {classOptions.length === 0 && (
              <span className="text-xs text-[#64748B]">No classes configured for this exam.</span>
            )}
            {classOptions.map((option) => {
              const checked = allowedClassIds.includes(option.classId);
              return (
                <label
                  key={option.classId}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    checked
                      ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => toggleClass(option.classId)}
                  />
                  {option.className}
                </label>
              );
            })}
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Room type" htmlFor="hall-room-gender">
            <SelectInput
              id="hall-room-gender"
              value={genderPolicy}
              onChange={(event) => setGenderPolicy(event.target.value as HallGenderPolicy)}
            >
              <option value="BOTH">Boys and girls (both)</option>
              <option value="BOYS">Only boys</option>
              <option value="GIRLS">Only girls</option>
            </SelectInput>
          </Field>
          <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0F766E]"
              checked={avoidSameClassAdjacent}
              onChange={(event) => setAvoidSameClassAdjacent(event.target.checked)}
            />
            Keep same-class students apart (nearby seats)
          </label>
        </div>
      </div>
    </Modal>
  );
}

export default HallRoomFormModal;
