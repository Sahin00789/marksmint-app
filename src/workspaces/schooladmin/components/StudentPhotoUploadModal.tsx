import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Trash2, Upload } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { studentApi } from '../../../services/endpoints/students.api.js';
import type { StudentDetail, StudentListItem } from '../../../types/domain.js';
import {
  ALLOWED_IMAGE_TYPES,
  STUDENT_PHOTO_LIMIT,
  processImageForUpload,
} from '../../../utils/image-upload.js';

export interface StudentPhotoUploadModalProps {
  open: boolean;
  student: StudentListItem | null;
  onClose: () => void;
  onSaved?: (student: StudentDetail) => void;
}

export function StudentPhotoUploadModal({
  open,
  student,
  onClose,
  onSaved,
}: StudentPhotoUploadModalProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    setLocalError(null);
  }, [open, student?.id, student?.photoUrl]);

  const refresh = () => {
    if (!student) return;
    void queryClient.invalidateQueries({ queryKey: ['student', student.id] });
    void queryClient.invalidateQueries({ queryKey: ['students'] });
  };

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!student) throw new Error('No student selected.');
      if (!selected) throw new Error('Choose a photo first.');
      return studentApi.uploadPhoto(student.id, selected);
    },
    onSuccess: (updated) => {
      refresh();
      onSaved?.(updated);
      onClose();
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => {
      if (!student) throw new Error('No student selected.');
      return studentApi.removePhoto(student.id);
    },
    onSuccess: (updated) => {
      refresh();
      onSaved?.(updated);
      onClose();
    },
  });

  const onPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLocalError(null);
    try {
      setSelected(await processImageForUpload(file, STUDENT_PHOTO_LIMIT));
    } catch (error) {
      setSelected(null);
      setLocalError(error instanceof Error ? error.message : 'The image could not be read.');
    }
  };

  const busy = uploadMutation.isPending || removeMutation.isPending;
  const preview = selected ?? student?.photoUrl ?? null;
  const initials = student?.fullName.slice(0, 2).toUpperCase() ?? '';

  return (
    <Modal
      open={open}
      title="Student photo"
      description={student ? `Upload a photo for ${student.fullName}.` : 'Student photo.'}
      icon={<Camera className="h-5 w-5" />}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            loading={uploadMutation.isPending}
            disabled={!selected || busy}
            onClick={() => uploadMutation.mutate()}
          >
            <Upload className="h-3.5 w-3.5" /> Save photo
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {localError && <ErrorBanner error={new Error(localError)} />}
        {uploadMutation.error && <ErrorBanner error={uploadMutation.error} />}
        {removeMutation.error && <ErrorBanner error={removeMutation.error} />}

        <div className="flex justify-center">
          <div className="flex h-40 w-32 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] shadow-inner">
            {preview ? (
              <img src={preview} alt={student?.fullName ?? 'Student photo'} className="h-full w-full object-cover" />
            ) : (
              <span className="text-3xl font-bold text-[#94A3B8]">{initials || '?'}</span>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          className="hidden"
          onChange={(event) => void onPick(event)}
        />

        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Upload className="h-3.5 w-3.5" /> {student?.photoUrl ? 'Replace photo' : 'Choose photo'}
          </Button>
          {student?.photoUrl && !selected && (
            <Button
              variant="danger"
              size="sm"
              loading={removeMutation.isPending}
              disabled={busy}
              onClick={() => removeMutation.mutate()}
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          )}
          {selected && (
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)} disabled={busy}>
              Discard selection
            </Button>
          )}
        </div>

        <p className="text-center text-[11px] leading-relaxed text-[#64748B]">
          Used on roster cards, ID cards and admit cards. PNG, JPEG or WebP up to 200 KB. Larger
          images are resized automatically and stored on Cloudinary through the server.
        </p>
      </div>
    </Modal>
  );
}
