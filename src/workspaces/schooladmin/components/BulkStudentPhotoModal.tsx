import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Images, School, Trash2, Upload } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { studentApi, type BulkPhotoUploadResult } from '../../../services/endpoints/students.api.js';
import type { SchoolClass, StudentListItem } from '../../../types/domain.js';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_BULK_PHOTOS_PER_UPLOAD,
  STUDENT_PHOTO_LIMIT,
  processImageForUpload,
} from '../../../utils/image-upload.js';
import { compareByRollNumber } from '../../../utils/sort-by-roll.js';

interface PhotoRow {
  key: string;
  filename: string;
  preview: string;
  studentId: string;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Filenames must be the student's roll number, optionally followed by an image extension. */
function matchStudent(filename: string, students: StudentListItem[]): string {
  const roll = normalize(filename.replace(/\.[^.]+$/, ''));
  if (!roll) return '';

  return students.find((student) => normalize(student.rollNumber ?? '__none__') === roll)?.id ?? '';
}

export function BulkStudentPhotoModal({
  open,
  onClose,
  onComplete,
  selectedClass = null,
}: {
  open: boolean;
  onClose: () => void;
  onComplete?: () => void;
  selectedClass?: SchoolClass | null;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<PhotoRow[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkPhotoUploadResult | null>(null);
  const { year: activeYear } = useActiveAcademicYear();
  const scopeKey = `${selectedClass?.id ?? 'all'}:${activeYear?.id ?? 'all'}`;

  const studentsQuery = useQuery({
    queryKey: ['students', 'bulk-photos', scopeKey],
    queryFn: () =>
      studentApi.listAll({
        status: 'ACTIVE',
        sort: 'rollNumber',
        ...(activeYear ? { academicYearId: activeYear.id } : {}),
        ...(selectedClass ? { classId: selectedClass.id } : {}),
      }),
    enabled: open && Boolean(selectedClass),
  });
  const students = [...(studentsQuery.data ?? [])].sort(compareByRollNumber);

  const mutation = useMutation({
    mutationFn: () =>
      studentApi.uploadPhotosBulk(
        rows
          .filter((row) => row.studentId)
          .map((row) => ({ studentId: row.studentId, imageDataUrl: row.preview })),
      ),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      setResult(data);
      onComplete?.();
    },
  });

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setLocalError(null);
    setResult(null);
    mutation.reset();
  }, [open, scopeKey, mutation.reset]);

  const assignedCount = useMemo(() => rows.filter((row) => row.studentId).length, [rows]);

  const close = () => {
    setRows([]);
    setLocalError(null);
    setResult(null);
    mutation.reset();
    onClose();
  };

  const onPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0 || !selectedClass) return;
    if (rows.length + files.length > MAX_BULK_PHOTOS_PER_UPLOAD) {
      setLocalError(`Choose up to ${MAX_BULK_PHOTOS_PER_UPLOAD} photos at a time.`);
      return;
    }
    setLocalError(null);
    setResult(null);

    const next: PhotoRow[] = [];
    for (const [index, file] of files.entries()) {
      try {
        const preview = await processImageForUpload(file, STUDENT_PHOTO_LIMIT);
        next.push({
          key: `${file.name}-${file.lastModified}-${index}`,
          filename: file.name,
          preview,
          studentId: matchStudent(file.name, students),
        });
      } catch (error) {
        setLocalError(
          `${file.name}: ${error instanceof Error ? error.message : 'The image could not be read.'}`,
        );
      }
    }
    setRows((current) => [...current, ...next]);
  };

  const selectedStudents = new Set(rows.map((row) => row.studentId).filter(Boolean));
  const failedStudentIds = new Set(result?.failed.map((entry) => entry.studentId) ?? []);

  return (
    <Modal
      open={open}
      title="Bulk photo upload"
      description="Filenames must be roll numbers (e.g. 101.jpg). Only students in the selected class are matched — review the mapping before uploading."
      icon={<Images className="h-5 w-5" />}
      size="xl"
      onClose={close}
      footer={
        result ? (
          <Button onClick={close}>Done</Button>
        ) : (
          <>
            <Button variant="outline" onClick={close} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              loading={mutation.isPending}
              disabled={assignedCount === 0 || studentsQuery.isLoading}
              onClick={() => mutation.mutate()}
            >
              <Upload className="h-3.5 w-3.5" /> Upload {assignedCount} photo
              {assignedCount === 1 ? '' : 's'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {localError && <ErrorBanner error={new Error(localError)} />}
        {mutation.error && <ErrorBanner error={mutation.error} />}
        {studentsQuery.error && <ErrorBanner error={studentsQuery.error} />}

        {!selectedClass && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-semibold text-amber-800">
            Select a class in the class selector to match photos by roll number.
          </p>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
            <p className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4" /> {result.updated} photo
              {result.updated === 1 ? '' : 's'} uploaded to Cloudinary.
            </p>
            {result.failed.length > 0 && (
              <ul className="mt-2 space-y-1">
                {result.failed.map((entry) => {
                  const student = students.find((row) => row.id === entry.studentId);
                  return (
                    <li key={entry.studentId} className="text-rose-700">
                      {student?.fullName ?? entry.studentId}: {entry.message}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-teal-700">
            <School className="h-3.5 w-3.5" /> Selected class
          </span>
          <span className="font-semibold text-[#0F172A]">{selectedClass?.name ?? 'All classes'}</span>
          {activeYear && <span className="text-[#64748B]">· {activeYear.name}</span>}
          <span className="text-[#94A3B8] sm:ml-auto">As selected in class selector</span>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          className="hidden"
          onChange={(event) => void onPick(event)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4">
          <div>
            <p className="text-xs font-bold text-[#0F172A]">Select student photos</p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Up to {MAX_BULK_PHOTOS_PER_UPLOAD} at a time, 200 KB per photo. Name each file with its
              roll number, e.g. <span className="font-mono">101.jpg</span>.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!selectedClass || studentsQuery.isLoading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" /> Choose photos
          </Button>
        </div>

        {studentsQuery.isLoading && <LoadingState label="Loading students…" />}

        {rows.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-[#64748B]">
              {rows.length} photo{rows.length === 1 ? '' : 's'} · {assignedCount} matched
            </p>
            <div className="max-h-[45dvh] space-y-2 overflow-y-auto pr-1">
              {rows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-2.5"
                >
                  <img
                    src={row.preview}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-[#E2E8F0]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-[#334155]" title={row.filename}>
                      {row.filename}
                    </p>
                    <select
                      value={row.studentId}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) =>
                            item.key === row.key ? { ...item, studentId: event.target.value } : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                    >
                      <option value="">— Skip this photo —</option>
                      {students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.fullName}
                          {student.className ? ` · ${student.className}` : ''}
                          {student.rollNumber ? ` · Roll ${student.rollNumber}` : ''}
                          {selectedStudents.has(student.id) && student.id !== row.studentId
                            ? ' (already assigned)'
                            : ''}
                        </option>
                      ))}
                    </select>
                    {!row.studentId && (
                      <p className="mt-1 text-[10px] font-semibold text-amber-600">
                        No matching roll number in {selectedClass?.name ?? 'the selected class'}. Map
                        manually or skip this photo.
                      </p>
                    )}
                    {failedStudentIds.has(row.studentId) && (
                      <p className="mt-1 text-[10px] font-semibold text-rose-600">Upload failed for this student.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                    className="rounded-lg p-2 text-[#94A3B8] hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${row.filename}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!result && rows.length === 0 && !studentsQuery.isLoading && (
          <p className="rounded-xl bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
            No photos selected yet.
          </p>
        )}
      </div>
    </Modal>
  );
}
