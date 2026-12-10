import { z } from 'zod';
import { env } from '@/config/env';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from './apiClient';

export interface StudentSpecialtySummary {
  id: string;
  code: string;
  title: string;
  level: string;
}

export interface StudentDiagnosticRadarAxis {
  label: string;
  score: number;
}

export interface StudentTrialsSummary {
  total: number;
}

export const studentExtrasQueryKeys = {
  specialties: ['student', 'extras', 'specialties'] as const,
  latestDiagnostic: ['student', 'extras', 'diagnostic', 'latest'] as const,
  trials: ['student', 'extras', 'trials'] as const,
} as const;

const MAX_CATALOG_LIMIT = 100;
const MIN_RADAR_AXES = 3;
const MAX_RADAR_AXES = 6;

const paginationMetaSchema = z.object({
  total: z.number().int().min(0).optional(),
});

const specialtyItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  level: z.string().optional(),
});

const specialtiesResponseSchema = z.union([
  z.array(specialtyItemSchema),
  z.object({
    data: z.array(specialtyItemSchema),
    meta: paginationMetaSchema.optional(),
  }),
  z.object({
    items: z.array(specialtyItemSchema),
    meta: paginationMetaSchema.optional(),
    pagination: paginationMetaSchema.optional(),
  }),
]);

const trialItemSchema = z.object({
  id: z.string(),
});

const trialsResponseSchema = z.union([
  z.array(trialItemSchema),
  z.object({
    data: z.array(trialItemSchema),
    meta: paginationMetaSchema.optional(),
  }),
  z.object({
    items: z.array(trialItemSchema),
    meta: paginationMetaSchema.optional(),
    pagination: paginationMetaSchema.optional(),
  }),
  z.object({
    meta: paginationMetaSchema,
  }),
]);

const directionScoreSchema = z.object({
  direction: z.string().min(1),
  score: z.number(),
});

const skillScoreSchema = z.object({
  name: z.string().min(1).optional(),
  code: z.string().min(1).optional(),
  score: z.number(),
});

const specialtyScoreSchema = z.object({
  title: z.string().min(1).optional(),
  code: z.string().min(1).optional(),
  matchScore: z.number(),
});

const structuredScoresSchema = z.object({
  directionScores: z.array(directionScoreSchema).optional(),
  hardSkillScores: z.array(skillScoreSchema).optional(),
  softSkillScores: z.array(skillScoreSchema).optional(),
  specialtyScores: z.array(specialtyScoreSchema).optional(),
});

const latestDiagnosticResponseSchema = z.object({
  scoresSnapshot: z.unknown().optional(),
  directionScores: z.array(directionScoreSchema).optional(),
  hardSkillScores: z.array(skillScoreSchema).optional(),
  softSkillScores: z.array(skillScoreSchema).optional(),
  specialtyScores: z.array(specialtyScoreSchema).optional(),
});

function isMockSession(): boolean {
  const session = useAuthStore.getState().session;
  return session?.source === 'mock' || (!session && env.dataSource === 'mock');
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toAxesFromStructured(
  input: z.infer<typeof structuredScoresSchema>,
): StudentDiagnosticRadarAxis[] | null {
  const directions = (input.directionScores ?? [])
    .filter((item) => Number.isFinite(item.score))
    .map((item) => ({ label: item.direction.trim(), score: clampScore(item.score) }))
    .filter((item) => item.label.length > 0);
  if (directions.length >= MIN_RADAR_AXES) {
    return directions.slice(0, MAX_RADAR_AXES);
  }

  const hardSkills = (input.hardSkillScores ?? [])
    .filter((item) => Number.isFinite(item.score))
    .map((item) => ({
      label: (item.name ?? item.code ?? '').trim(),
      score: clampScore(item.score),
    }))
    .filter((item) => item.label.length > 0);
  if (hardSkills.length >= MIN_RADAR_AXES) {
    return hardSkills.slice(0, MAX_RADAR_AXES);
  }

  const softSkills = (input.softSkillScores ?? [])
    .filter((item) => Number.isFinite(item.score))
    .map((item) => ({
      label: (item.name ?? item.code ?? '').trim(),
      score: clampScore(item.score),
    }))
    .filter((item) => item.label.length > 0);
  const combinedSkills = [...hardSkills, ...softSkills];
  if (combinedSkills.length >= MIN_RADAR_AXES) {
    return combinedSkills.slice(0, MAX_RADAR_AXES);
  }

  const specialties = (input.specialtyScores ?? [])
    .filter((item) => Number.isFinite(item.matchScore))
    .map((item) => ({
      label: (item.title ?? item.code ?? '').trim(),
      score: clampScore(item.matchScore),
    }))
    .filter((item) => item.label.length > 0);
  if (specialties.length >= MIN_RADAR_AXES) {
    return specialties.slice(0, MAX_RADAR_AXES);
  }

  return null;
}

function extractDiagnosticRadarAxes(
  payload: z.infer<typeof latestDiagnosticResponseSchema>,
): StudentDiagnosticRadarAxis[] | null {
  if (payload.scoresSnapshot !== undefined && payload.scoresSnapshot !== null) {
    const structuredSnapshot = structuredScoresSchema.safeParse(payload.scoresSnapshot);
    if (structuredSnapshot.success) {
      const axes = toAxesFromStructured(structuredSnapshot.data);
      if (axes) return axes;
    }

    const numericRecord = z.record(z.string(), z.number()).safeParse(payload.scoresSnapshot);
    if (numericRecord.success) {
      const entries = Object.entries(numericRecord.data)
        .filter(([key, value]) => key.trim().length > 0 && Number.isFinite(value))
        .map(([key, value]) => ({ label: key.trim(), score: clampScore(value) }));
      if (entries.length >= MIN_RADAR_AXES) {
        return entries.slice(0, MAX_RADAR_AXES);
      }
    }
  }

  return toAxesFromStructured(payload);
}

export const studentDashboardExtras = {
  async listSpecialties(signal?: AbortSignal): Promise<StudentSpecialtySummary[]> {
    if (isMockSession()) {
      return [];
    }

    try {
      const raw = await apiClient.request(
        `/specialties?limit=${MAX_CATALOG_LIMIT}`,
        specialtiesResponseSchema,
        { signal },
      );
      const list = Array.isArray(raw) ? raw : 'data' in raw ? raw.data : raw.items;
      return list.map((item) => ({
        id: item.id,
        code: item.code,
        title: item.title,
        level: item.level ?? '',
      }));
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      return [];
    }
  },

  async getLatestDiagnosticRadar(
    signal?: AbortSignal,
  ): Promise<StudentDiagnosticRadarAxis[] | null> {
    if (isMockSession()) {
      return null;
    }

    try {
      const raw = await apiClient.request(
        '/diagnostics/results/latest',
        latestDiagnosticResponseSchema,
        { signal },
      );
      return extractDiagnosticRadarAxes(raw);
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      return null;
    }
  },

  async getTrialsSummary(signal?: AbortSignal): Promise<StudentTrialsSummary | null> {
    if (isMockSession()) {
      return null;
    }

    try {
      const raw = await apiClient.request(
        `/trials?limit=${MAX_CATALOG_LIMIT}`,
        trialsResponseSchema,
        { signal },
      );
      if (Array.isArray(raw)) {
        return { total: raw.length };
      }
      if ('data' in raw) {
        return { total: raw.meta?.total ?? raw.data.length };
      }
      if ('items' in raw) {
        return { total: raw.meta?.total ?? raw.pagination?.total ?? raw.items.length };
      }
      return raw.meta.total !== undefined ? { total: raw.meta.total } : null;
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      return null;
    }
  },
};
