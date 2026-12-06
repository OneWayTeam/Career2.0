import { describe, expect, it } from 'vitest';
import {
  assignmentFromApi,
  assignmentToApi,
  createEmptyAssignmentDraft,
  getAssignmentMaxScore,
  validateAssignmentDraft,
} from './assignmentModel';

describe('assignment model', () => {
  it('maps all editor checking modes to the backend contract', () => {
    expect(assignmentToApi(createEmptyAssignmentDraft('AUTO_TEST')).evaluationMode).toBe('AUTO');
    expect(assignmentToApi(createEmptyAssignmentDraft('AI_RUBRIC')).evaluationMode).toBe(
      'AI_RUBRIC',
    );
    expect(assignmentToApi(createEmptyAssignmentDraft('MANUAL_REVIEW')).evaluationMode).toBe(
      'MANUAL',
    );
  });

  it('uses the rubric sum as the maximum score and sends ordered criteria', () => {
    const draft = createEmptyAssignmentDraft('AI_RUBRIC');
    draft.title = 'Практическое задание';
    draft.instructions = 'Соберите и проверьте схему.';
    draft.passingScore = 7;
    draft.criteria = [
      { key: 'second', title: 'Проверка', description: 'Проверяет результат.', maxScore: 6 },
      { key: 'first', title: 'Сборка', description: 'Точность сборки.', maxScore: 4 },
    ];

    expect(getAssignmentMaxScore(draft)).toBe(10);
    expect(assignmentToApi(draft)).toMatchObject({
      evaluationMode: 'AI_RUBRIC',
      maxScore: 10,
      passingScore: 7,
      rubric: {
        criteria: [
          { orderIndex: 1, title: 'Проверка', maxScore: 6 },
          { orderIndex: 2, title: 'Сборка', maxScore: 4 },
        ],
      },
    });
  });

  it('restores persisted rubric criteria in their saved order', () => {
    const draft = assignmentFromApi({
      id: 'assignment-1',
      title: 'Сборка стенда',
      instructions: 'Подготовьте схему.',
      evaluationMode: 'MANUAL',
      maxScore: 10,
      passingScore: 7,
      allowFileUpload: true,
      autoTestSchema: null,
      rubric: {
        id: 'rubric-1',
        version: 2,
        criteria: [
          {
            id: 'criterion-2',
            orderIndex: 2,
            title: 'Проверка',
            description: 'Проверка.',
            maxScore: 6,
          },
          {
            id: 'criterion-1',
            orderIndex: 1,
            title: 'Сборка',
            description: 'Сборка.',
            maxScore: 4,
          },
        ],
      },
    });

    expect(draft).toMatchObject({
      id: 'assignment-1',
      evaluationMode: 'MANUAL_REVIEW',
      maxScore: 10,
      criteria: [
        { key: 'criterion-1', title: 'Сборка' },
        { key: 'criterion-2', title: 'Проверка' },
      ],
    });
  });

  it('rejects invalid rubric and a passing score above its total', () => {
    const draft = createEmptyAssignmentDraft('AI_RUBRIC');
    draft.title = 'Задание';
    draft.instructions = 'Выполните задачу.';
    draft.criteria = [
      { key: 'c1', title: 'Сборка', description: 'Описание критерия.', maxScore: 4 },
    ];
    draft.passingScore = 5;

    expect(validateAssignmentDraft(draft)).toContain(
      'Проходной балл не может превышать общий максимальный балл.',
    );
    draft.passingScore = 3;
    draft.criteria = [];
    expect(validateAssignmentDraft(draft)).toContain('Добавьте хотя бы один критерий рубрики.');
  });
});
