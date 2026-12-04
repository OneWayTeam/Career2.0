import type { RoadmapStep } from '@career-nav/shared-types';

export function calculateRoadmapProgress(steps: readonly RoadmapStep[]): number {
  if (steps.length === 0) {
    return 0;
  }
  const completedCount = steps.filter((step) => step.status === 'COMPLETED').length;
  return Math.min(100, Math.max(0, Math.round((completedCount / steps.length) * 100)));
}

export function getNextActiveRoadmapStep(steps: readonly RoadmapStep[]): RoadmapStep | null {
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  const active = sorted.find((step) => step.status === 'ACTIVE');
  if (active) {
    return active;
  }
  return sorted.find((step) => step.status !== 'COMPLETED') ?? null;
}

export function calculateEarnedRoadmapXp(steps: readonly RoadmapStep[]): number {
  return steps.reduce(
    (sum, step) => (step.status === 'COMPLETED' ? sum + Math.max(0, step.xpReward) : sum),
    0,
  );
}
