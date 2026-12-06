import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createEmptyAssignmentDraft, type AssignmentDraft } from '@/services/assignmentModel';
import { LessonAssignmentEditor } from './LessonAssignmentEditor';

function Harness() {
  const [assignment, setAssignment] = useState<AssignmentDraft | null>(null);
  return <LessonAssignmentEditor value={assignment} onChange={setAssignment} disabled={false} />;
}

describe('LessonAssignmentEditor', () => {
  it('lets a methodist add an assignment and manage a rubric with a live total', () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Добавить задание' }));
    expect(screen.getByLabelText('Название задания')).toBeVisible();
    expect(screen.getByLabelText('Инструкция школьнику')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Режим проверки'), {
      target: { value: 'AI_RUBRIC' },
    });
    fireEvent.change(screen.getByLabelText('Название критерия 1'), {
      target: { value: 'Точность сборки' },
    });
    fireEvent.change(screen.getByLabelText('Описание критерия 1'), {
      target: { value: 'Стенд собран по схеме' },
    });
    fireEvent.change(screen.getByLabelText('Максимальный балл критерия 1'), {
      target: { value: '4' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Добавить критерий' }));
    fireEvent.change(screen.getByLabelText('Название критерия 2'), {
      target: { value: 'Проверка результата' },
    });
    fireEvent.change(screen.getByLabelText('Описание критерия 2'), {
      target: { value: 'Результат соответствует требованиям' },
    });
    fireEvent.change(screen.getByLabelText('Максимальный балл критерия 2'), {
      target: { value: '6' },
    });

    expect(screen.getByText('Общий максимальный балл: 10')).toBeVisible();
    const secondCriterion = screen.getByRole('group', { name: 'Критерий 2' });
    fireEvent.click(within(secondCriterion).getByRole('button', { name: 'Удалить критерий' }));
    expect(screen.queryByLabelText('Название критерия 2')).not.toBeInTheDocument();
    expect(screen.getByText('Общий максимальный балл: 4')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Удалить задание' }));
    expect(screen.getByRole('button', { name: 'Добавить задание' })).toBeVisible();
  });

  it('offers the three product modes without changing the backend enum in the editor', () => {
    const assignment = createEmptyAssignmentDraft();
    expect(assignment.evaluationMode).toBe('AI_RUBRIC');
    render(
      <LessonAssignmentEditor value={assignment} onChange={() => undefined} disabled={false} />,
    );
    expect(screen.getByRole('option', { name: 'Автотест' })).toHaveValue('AUTO_TEST');
    expect(screen.getByRole('option', { name: 'Оценка по рубрике' })).toHaveValue('AI_RUBRIC');
    expect(screen.getByRole('option', { name: 'Ручная проверка' })).toHaveValue('MANUAL_REVIEW');
  });
});
