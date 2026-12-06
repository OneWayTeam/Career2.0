export type AssignmentCheckMode = 'AUTO_TEST' | 'AI_RUBRIC' | 'MANUAL_REVIEW';
export type ApiAssignmentCheckMode = 'AUTO' | 'AI_RUBRIC' | 'MANUAL';

export interface AssignmentCriterion {
  id?: string;
  orderIndex: number;
  title: string;
  description: string;
  maxScore: number;
}

export interface AssignmentRubric {
  id?: string;
  version?: number;
  criteria: AssignmentCriterion[];
}

export interface OrgTrialAssignment {
  id: string;
  title: string;
  instructions: string;
  evaluationMode: ApiAssignmentCheckMode;
  maxScore: number;
  passingScore: number;
  allowFileUpload: boolean;
  autoTestSchema?: unknown;
  rubric?: AssignmentRubric | null;
}

export interface AssignmentCriterionDraft {
  key: string;
  id?: string;
  title: string;
  description: string;
  maxScore: number;
}

export interface AssignmentDraft {
  id?: string;
  title: string;
  instructions: string;
  evaluationMode: AssignmentCheckMode;
  maxScore: number;
  passingScore: number;
  allowFileUpload: boolean;
  autoTestSchema?: unknown;
  criteria: AssignmentCriterionDraft[];
}

export interface AssignmentPayload {
  title: string;
  instructions: string;
  evaluationMode: ApiAssignmentCheckMode;
  maxScore: number;
  passingScore: number;
  allowFileUpload: boolean;
  autoTestSchema?: unknown;
  rubric?: {
    criteria: Array<Omit<AssignmentCriterion, 'id'>>;
  };
}

const modesToApi: Record<AssignmentCheckMode, ApiAssignmentCheckMode> = {
  AUTO_TEST: 'AUTO',
  AI_RUBRIC: 'AI_RUBRIC',
  MANUAL_REVIEW: 'MANUAL',
};
const modesFromApi: Record<ApiAssignmentCheckMode, AssignmentCheckMode> = {
  AUTO: 'AUTO_TEST',
  AI_RUBRIC: 'AI_RUBRIC',
  MANUAL: 'MANUAL_REVIEW',
};

function localKey() {
  return globalThis.crypto?.randomUUID?.() ?? `criterion-${Date.now()}-${Math.random()}`;
}

function blankCriterion(): AssignmentCriterionDraft {
  return { key: localKey(), title: '', description: '', maxScore: 0 };
}

export function createEmptyAssignmentDraft(
  evaluationMode: AssignmentCheckMode = 'AI_RUBRIC',
): AssignmentDraft {
  return {
    title: '',
    instructions: '',
    evaluationMode,
    maxScore: 10,
    passingScore: 0,
    allowFileUpload: true,
    autoTestSchema: null,
    criteria: evaluationMode === 'AUTO_TEST' ? [] : [blankCriterion()],
  };
}

export function assignmentFromApi(assignment: OrgTrialAssignment): AssignmentDraft {
  return {
    id: assignment.id,
    title: assignment.title,
    instructions: assignment.instructions,
    evaluationMode: modesFromApi[assignment.evaluationMode],
    maxScore: assignment.maxScore,
    passingScore: assignment.passingScore,
    allowFileUpload: assignment.allowFileUpload,
    autoTestSchema: assignment.autoTestSchema,
    criteria: [...(assignment.rubric?.criteria ?? [])]
      .sort((left, right) => left.orderIndex - right.orderIndex)
      .map((criterion) => ({
        key: criterion.id ?? localKey(),
        id: criterion.id,
        title: criterion.title,
        description: criterion.description,
        maxScore: criterion.maxScore,
      })),
  };
}

export function getAssignmentMaxScore(draft: AssignmentDraft) {
  if (draft.evaluationMode === 'AUTO_TEST') return draft.maxScore;
  const total = draft.criteria.reduce(
    (sum, criterion) => sum + (Number.isFinite(criterion.maxScore) ? criterion.maxScore : 0),
    0,
  );
  return Math.round(total * 100) / 100;
}

export function assignmentToApi(draft: AssignmentDraft): AssignmentPayload {
  const rubricMode = draft.evaluationMode !== 'AUTO_TEST';
  return {
    title: draft.title.trim(),
    instructions: draft.instructions.trim(),
    evaluationMode: modesToApi[draft.evaluationMode],
    maxScore: getAssignmentMaxScore(draft),
    passingScore: draft.passingScore,
    allowFileUpload: draft.allowFileUpload,
    autoTestSchema: rubricMode ? null : draft.autoTestSchema,
    ...(rubricMode
      ? {
          rubric: {
            criteria: draft.criteria.map((criterion, index) => ({
              orderIndex: index + 1,
              title: criterion.title.trim(),
              description: criterion.description.trim(),
              maxScore: criterion.maxScore,
            })),
          },
        }
      : {}),
  };
}

export function validateAssignmentDraft(draft: AssignmentDraft): string[] {
  const errors: string[] = [];
  if (draft.title.trim().length < 2)
    errors.push('Название задания должно содержать не менее 2 символов.');
  if (draft.instructions.trim().length < 5)
    errors.push('Инструкция должна содержать не менее 5 символов.');

  const hasRubric = draft.evaluationMode !== 'AUTO_TEST';
  if (hasRubric && draft.criteria.length === 0)
    errors.push('Добавьте хотя бы один критерий рубрики.');
  for (const [index, criterion] of draft.criteria.entries()) {
    if (criterion.title.trim().length < 2)
      errors.push(`Укажите название критерия ${index + 1} (не менее 2 символов).`);
    if (criterion.description.trim().length < 2)
      errors.push(`Укажите описание критерия ${index + 1} (не менее 2 символов).`);
    if (
      !Number.isFinite(criterion.maxScore) ||
      criterion.maxScore <= 0 ||
      criterion.maxScore > 1000
    )
      errors.push(`Максимальный балл критерия ${index + 1} должен быть больше 0.`);
  }

  const maxScore = getAssignmentMaxScore(draft);
  if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 1000)
    errors.push('Общий максимальный балл должен быть больше 0 и не превышать 1000.');
  if (
    !Number.isFinite(draft.passingScore) ||
    draft.passingScore < 0 ||
    draft.passingScore > maxScore
  ) {
    errors.push('Проходной балл не может превышать общий максимальный балл.');
  }
  return errors;
}
