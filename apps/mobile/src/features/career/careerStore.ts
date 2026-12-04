import { create } from 'zustand';
import type { AdmissionChanceBand } from '@career-nav/shared-types';

export interface SavedCalculationRecord {
  specialtyId: string;
  specialtyCode: string;
  specialtyTitle: string;
  studentScore: number;
  cutoffScore: number;
  contractCutoffScore: number;
  delta: number;
  band: AdmissionChanceBand;
  savedAt: string;
}

export interface VacancyApplicationRecord {
  vacancyId: string;
  vacancyTitle: string;
  employerName: string;
  appliedAt: string;
}

export interface CareerClientState {
  favoriteSpecialtyIds: string[];
  savedCalculations: SavedCalculationRecord[];
  appliedVacancies: Record<string, VacancyApplicationRecord>;
  toggleFavoriteSpecialty: (specialtyId: string) => boolean;
  saveCalculation: (record: SavedCalculationRecord) => void;
  applyToVacancy: (record: Omit<VacancyApplicationRecord, 'appliedAt'>) => VacancyApplicationRecord;
  reset: () => void;
}

const INITIAL_FAVORITE_SPECIALTIES = ['spec_09_03_04'];

export const useCareerStore = create<CareerClientState>((set, get) => ({
  favoriteSpecialtyIds: [...INITIAL_FAVORITE_SPECIALTIES],
  savedCalculations: [],
  appliedVacancies: {},

  toggleFavoriteSpecialty(specialtyId: string): boolean {
    const current = get().favoriteSpecialtyIds;
    const exists = current.includes(specialtyId);
    const next = exists ? current.filter((id) => id !== specialtyId) : [...current, specialtyId];
    set({ favoriteSpecialtyIds: next });
    return !exists;
  },

  saveCalculation(record: SavedCalculationRecord): void {
    const existing = get().savedCalculations.filter(
      (item) => item.specialtyId !== record.specialtyId,
    );
    set({
      savedCalculations: [record, ...existing],
    });
  },

  applyToVacancy(input: Omit<VacancyApplicationRecord, 'appliedAt'>): VacancyApplicationRecord {
    const entry: VacancyApplicationRecord = {
      ...input,
      appliedAt: new Date().toISOString(),
    };
    set((state) => ({
      appliedVacancies: {
        ...state.appliedVacancies,
        [input.vacancyId]: entry,
      },
    }));
    return entry;
  },

  reset(): void {
    set({
      favoriteSpecialtyIds: [...INITIAL_FAVORITE_SPECIALTIES],
      savedCalculations: [],
      appliedVacancies: {},
    });
  },
}));

export function resetCareerStore(): void {
  useCareerStore.getState().reset();
}
