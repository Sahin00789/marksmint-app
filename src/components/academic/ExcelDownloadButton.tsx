import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../ui/Button.js';
import {
  ExcelDownloadModal,
  type ExcelExportOption,
} from './ExcelDownloadModal.js';
import type { ExcelSheetData } from '../../utils/excel-export.js';

interface ExcelDownloadButtonProps {
  title: string;
  description?: string;
  loadSheet: (option?: string) => Promise<ExcelSheetData>;
  options?: ExcelExportOption[];
  disabled?: boolean;
  disabledTitle?: string;
  label?: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  onExported?: () => void;
}

/** Opens a preview modal, then exports the reviewed spreadsheet from inside it. */
export function ExcelDownloadButton({
  title,
  description,
  loadSheet,
  options,
  disabled = false,
  disabledTitle,
  label = 'Export Excel',
  size = 'md',
  className = '',
  onExported,
}: ExcelDownloadButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={disabled}
        title={disabled ? disabledTitle : undefined}
        className={className}
        onClick={() => setOpen(true)}
      >
        <Download className="h-4 w-4" /> {label}
      </Button>
      <ExcelDownloadModal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
        options={options}
        loadSheet={loadSheet}
        onExported={onExported}
      />
    </>
  );
}
