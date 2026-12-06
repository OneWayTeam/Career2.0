import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Button, Input } from '@/ui';
import {
  createEmptyAssignmentDraft,
  getAssignmentMaxScore,
  type AssignmentDraft,
} from '@/services/assignmentModel';

export function LessonAssignmentEditor({
  value,
  onChange,
  disabled,
}: {
  value: AssignmentDraft | null;
  onChange: (value: AssignmentDraft | null) => void;
  disabled: boolean;
}) {
  const modeId = useId();
  if (!value) {
    return (
      <section className="org-assignment-editor" aria-label="Практические задания и рубрики">
        <h4>Практические задания и рубрики</h4>
        <p>Добавьте задание для практической части профпробы.</p>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          onClick={() => onChange(createEmptyAssignmentDraft())}
        >
          <Plus aria-hidden="true" size={16} /> Добавить задание
        </Button>
      </section>
    );
  }

  const current = value;

  function update(patch: Partial<AssignmentDraft>) {
    onChange({ ...current, ...patch });
  }

  function updateCriterion(index: number, patch: Partial<AssignmentDraft['criteria'][number]>) {
    update({
      criteria: current.criteria.map((criterion, itemIndex) =>
        itemIndex === index ? { ...criterion, ...patch } : criterion,
      ),
    });
  }

  const maxScore = getAssignmentMaxScore(current);
  const usesRubric = current.evaluationMode !== 'AUTO_TEST';

  return (
    <section className="org-assignment-editor" aria-label="Практические задания и рубрики">
      <div className="org-assignment-heading">
        <h4>Практические задания и рубрики</h4>
        <Button
          type="button"
          variant="quiet"
          iconOnly
          aria-label="Удалить задание"
          disabled={disabled}
          onClick={() => onChange(null)}
        >
          <Trash2 aria-hidden="true" size={16} />
        </Button>
      </div>

      <Input
        label="Название задания"
        value={value.title}
        maxLength={255}
        disabled={disabled}
        onChange={(event) => update({ title: event.currentTarget.value })}
      />
      <label className="ui-field">
        <span>Инструкция школьнику</span>
        <textarea
          rows={4}
          maxLength={20_000}
          value={value.instructions}
          disabled={disabled}
          onChange={(event) => update({ instructions: event.currentTarget.value })}
        />
      </label>
      <div className="ui-field">
        <label htmlFor={modeId}>Режим проверки</label>
        <select
          id={modeId}
          className="ui-theme-select"
          value={current.evaluationMode}
          disabled={disabled}
          onChange={(event) =>
            update({
              evaluationMode: event.currentTarget.value as AssignmentDraft['evaluationMode'],
            })
          }
        >
          <option value="AUTO_TEST">Автотест</option>
          <option value="AI_RUBRIC">Оценка по рубрике</option>
          <option value="MANUAL_REVIEW">Ручная проверка</option>
        </select>
      </div>

      {usesRubric ? (
        <div className="org-assignment-rubric" aria-label="Критерии рубрики">
          <div className="org-assignment-rubric-heading">
            <h5>Критерии рубрики</h5>
            <span aria-live="polite">Общий максимальный балл: {maxScore}</span>
          </div>
          {value.criteria.map((criterion, index) => (
            <fieldset
              className="org-assignment-criterion"
              key={criterion.key}
              aria-label={`Критерий ${index + 1}`}
              disabled={disabled}
            >
              <Input
                label={`Название критерия ${index + 1}`}
                value={criterion.title}
                maxLength={255}
                onChange={(event) => updateCriterion(index, { title: event.currentTarget.value })}
              />
              <label className="ui-field">
                <span>Описание критерия {index + 1}</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={criterion.description}
                  onChange={(event) =>
                    updateCriterion(index, { description: event.currentTarget.value })
                  }
                />
              </label>
              <Input
                label={`Максимальный балл критерия ${index + 1}`}
                type="number"
                min="0.01"
                max="1000"
                step="0.1"
                value={criterion.maxScore || ''}
                onChange={(event) =>
                  updateCriterion(index, { maxScore: event.currentTarget.valueAsNumber || 0 })
                }
              />
              <Button
                type="button"
                variant="quiet"
                disabled={disabled}
                onClick={() =>
                  update({ criteria: value.criteria.filter((_, itemIndex) => itemIndex !== index) })
                }
              >
                Удалить критерий
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={disabled || value.criteria.length >= 30}
            onClick={() =>
              update({
                criteria: [
                  ...value.criteria,
                  {
                    key:
                      globalThis.crypto?.randomUUID?.() ??
                      `criterion-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    title: '',
                    description: '',
                    maxScore: 0,
                  },
                ],
              })
            }
          >
            <Plus aria-hidden="true" size={16} /> Добавить критерий
          </Button>
        </div>
      ) : (
        <Input
          label="Максимальный балл"
          type="number"
          min="1"
          max="1000"
          step="0.1"
          value={Number.isFinite(value.maxScore) ? value.maxScore : ''}
          disabled={disabled}
          onChange={(event) => update({ maxScore: event.currentTarget.valueAsNumber })}
        />
      )}

      <Input
        label="Проходной балл"
        type="number"
        min="0"
        max={maxScore}
        step="0.1"
        value={value.passingScore}
        disabled={disabled}
        onChange={(event) => update({ passingScore: event.currentTarget.valueAsNumber })}
      />
      <label className="org-assignment-file-option">
        <input
          type="checkbox"
          checked={value.allowFileUpload}
          disabled={disabled}
          onChange={(event) => update({ allowFileUpload: event.currentTarget.checked })}
        />
        Разрешить прикреплять файлы к ответу
      </label>
    </section>
  );
}
