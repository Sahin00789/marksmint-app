import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Plus, Trash2 } from 'lucide-react';

import { Modal } from '../ui/Modal.js';
import { Button } from '../ui/Button.js';
import { ErrorBanner, LoadingState } from '../ui/Feedback.js';
import { gradingApi } from '../../services/endpoints/grading.api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import type { GradingBand } from '../../types/domain.js';

interface BandRow {
  key: string;
  grade: string;
  min: string;
  max: string;
  point: string;
  isPass: boolean;
}

const rowFromBand = (band: GradingBand, index: number): BandRow => ({
  key: `band-${index}`,
  grade: band.grade,
  min: String(band.minPercentage),
  max: String(band.maxPercentage),
  point: band.gradePoint ?? '',
  isPass: band.isPass,
});

/**
 * Edits the school's default percentage-to-grade bands. Grades come from these
 * bands; exam result rules live in the server and are no longer configurable.
 */
export function GradeBandsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<BandRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const schemesQuery = useQuery({
    queryKey: ['grading-schemes', 'ACTIVE'],
    queryFn: () => gradingApi.listSchemes('ACTIVE'),
    enabled: open,
    staleTime: 5 * 60_000,
  });

  const schemes = schemesQuery.data ?? [];
  const scheme = schemes.find((item) => item.isDefault) ?? schemes[0];

  useEffect(() => {
    if (!open || !scheme?.bands) return;
    setRows(
      [...scheme.bands]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((band, index) => rowFromBand(band, index)),
    );
    setError(null);
  }, [open, scheme?.id, scheme?.updatedAt, scheme?.bands]);

  const update = (key: string, patch: Partial<BandRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const addRow = () =>
    setRows((current) => [
      ...current,
      {
        key: `band-${Date.now()}`,
        grade: '',
        min: '',
        max: '',
        point: '',
        isPass: false,
      },
    ]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!scheme) throw new Error('No active grading scheme exists for this school.');
      if (rows.length === 0) throw new Error('Add at least one grade band.');

      const bands = rows.map((row, index) => ({
        grade: row.grade.trim(),
        minPercentage: Number(row.min),
        maxPercentage: Number(row.max),
        gradePoint: row.point.trim() === '' ? null : Number(row.point),
        isPass: row.isPass,
        sortOrder: index,
      }));

      if (bands.some((band) => !band.grade || band.grade.length > 8)) {
        throw new Error('Grade labels are required and must be 8 characters or fewer.');
      }
      if (
        bands.some(
          (band) =>
            !Number.isFinite(band.minPercentage) ||
            !Number.isFinite(band.maxPercentage) ||
            band.minPercentage < 0 ||
            band.maxPercentage > 100 ||
            band.minPercentage >= band.maxPercentage,
        )
      ) {
        throw new Error('Each band needs a valid range between 0 and 100 (minimum below maximum).');
      }
      if (
        bands.some(
          (band) =>
            band.gradePoint !== null &&
            (!Number.isFinite(band.gradePoint) || band.gradePoint < 0 || band.gradePoint > 99.99),
        )
      ) {
        throw new Error('Grade points must be between 0 and 99.99, or left blank.');
      }
      if (new Set(bands.map((band) => band.grade)).size !== bands.length) {
        throw new Error('Grade labels must be unique.');
      }
      const sorted = [...bands].sort((a, b) => a.minPercentage - b.minPercentage);
      let expectedMin = 0;
      for (const band of sorted) {
        if (band.minPercentage !== expectedMin) {
          throw new Error('Grade bands must cover 0–100 without gaps or overlaps.');
        }
        expectedMin = band.maxPercentage;
      }
      if (expectedMin !== 100) {
        throw new Error('The final grade band must end at 100%.');
      }

      return gradingApi.updateScheme(scheme.id, { bands });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['grading-schemes'] });
      await queryClient.invalidateQueries({ queryKey: ['examinations'] });
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mark range → grade configuration"
      description="Set the school-wide percentage bands used to assign grades and grade points on result snapshots."
      icon={<Award className="h-5 w-5" />}
      size="lg"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
            loading={mutation.isPending}
            disabled={!scheme || rows.length === 0}
          >
            Save grade bands
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={new Error(error)} title="Could not save grade bands" />}
        {schemesQuery.isLoading && <LoadingState label="Loading grading scheme…" />}
        {!schemesQuery.isLoading && !scheme && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No active grading scheme exists for this school.
          </p>
        )}

        {scheme && (
          <>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">Scheme</p>
              <p className="text-sm font-semibold text-[#0F172A]">{scheme.name}</p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[11px] uppercase tracking-wide text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Grade</th>
                    <th className="px-3 py-2 font-semibold">Min %</th>
                    <th className="px-3 py-2 font-semibold">Max %</th>
                    <th className="px-3 py-2 font-semibold">Grade point</th>
                    <th className="px-3 py-2 font-semibold">Pass</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <td className="px-3 py-2">
                        <input
                          value={row.grade}
                          maxLength={8}
                          onChange={(event) => update(row.key, { grade: event.target.value })}
                          className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.01}
                          value={row.min}
                          onChange={(event) => update(row.key, { min: event.target.value })}
                          className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-right"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.01}
                          value={row.max}
                          onChange={(event) => update(row.key, { max: event.target.value })}
                          className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-right"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={99.99}
                          step={0.01}
                          value={row.point}
                          onChange={(event) => update(row.key, { point: event.target.value })}
                          placeholder="—"
                          className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-right"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={row.isPass}
                          onChange={(event) => update(row.key, { isPass: event.target.checked })}
                          className="h-4 w-4 accent-[#0F766E]"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          aria-label={`Remove ${row.grade || 'grade band'}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= 30}
              className="flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add grade band
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
