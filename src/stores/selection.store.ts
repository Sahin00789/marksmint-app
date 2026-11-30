import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SelectionState {
  examId: string;
  classId: string;
  setExamId: (examId: string) => void;
  setClassId: (classId: string) => void;
}

export const useSelectionStore = create<SelectionState>()(
  persist(
    (set) => ({
      examId: '',
      classId: '',
      setExamId: (examId) => set({ examId: examId || '' }),
      setClassId: (classId) => set({ classId: classId || '' }),
    }),
    { name: 'marksmint-selection' },
  ),
);
