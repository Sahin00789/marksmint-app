import { create } from 'zustand';

interface UiState {
  academicYearModalOpen: boolean;
  openAcademicYearModal: () => void;
  closeAcademicYearModal: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  academicYearModalOpen: false,
  openAcademicYearModal: () => set({ academicYearModalOpen: true }),
  closeAcademicYearModal: () => set({ academicYearModalOpen: false }),
}));
