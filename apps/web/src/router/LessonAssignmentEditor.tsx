import { ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Button, Input } from '@/ui';
import {
  createEmptyAssignmentDraft,
  getAssignmentMaxScore,
  type AssignmentDraft,
} from '@/services/assignmentModel';
import { StudioSelect } from './StudioSelect';

const EVALUATION_MODE_OPTIONS = [
  {
    value: 'AUTO_TEST',
    label: 'Автотест',
    description: 'Мгновенная автоматическая проверка ответов',
  },
  {
    value: 'AI_RUBRIC',
    label: 'Оценка по рубрике',
    description: 'Проверка ИИ-ассистентом ГУАП по заданным критериям',
  },
  {
    value: 'MANUAL_REVIEW',
    label: 'Ручная проверка',
    description: 'Оценка преподавателем или методистом вручную',
  },
];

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
      <section
        className="org-assignment-editor"
        style={{ border: 0, padding: 0, background: 'transparent' }}
        aria-label="Практические задания и рубрики"
      >
        <div className="org-studio-card-head">
          <h4>
            <ClipboardCheck size={16} aria-hidden="true" /> Практические задания и рубрики
          </h4>
        </div>
        <p className="org-studio-card-hint">
          Добавьте практический кейс или задание с автопроверкой, рубрикой или проверкой
          преподавателем.
        </p>
        <div>
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() => onChange(createEmptyAssignmentDraft())}
          >
            <Plus aria-hidden="true" size={16} /> Добавить задание
          </Button>
        </div>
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
  const safePassing = Number.isFinite(current.passingScore) ? current.passingScore : 0;
  const passingRatio =
    maxScore > 0 ? Math.min(100, Math.max(0, (safePassing / maxScore) * 100)) : 0;

  return (
    <section
      className="org-assignment-editor"
      style={{ border: 0, padding: 0, background: 'transparent' }}
      aria-label="Практические задания и рубрики"
    >
      <div className="org-assignment-heading">
        <h4>
          <ClipboardCheck size={16} aria-hidden="true" /> Практические задания и рубрики
        </h4>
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
        placeholder="Например: Декодирование телеметрии БПЛА"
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
          placeholder="Опишите шаги выполнения и формат результата, который нужно сдать."
          value={value.instructions}
          disabled={disabled}
          onChange={(event) => update({ instructions: event.currentTarget.value })}
        />
      </label>

      <StudioSelect
        id={modeId}
        label="Режим проверки"
        value={current.evaluationMode}
        disabled={disabled}
        options={EVALUATION_MODE_OPTIONS}
        onChange={(nextValue) =>
          update({ evaluationMode: nextValue as AssignmentDraft['evaluationMode'] })
        }
      />

      {usesRubric ? (
        <div className="org-assignment-rubric" aria-label="Критерии рубрики">
          <div className="org-assignment-rubric-heading">
            <h5>Критерии рубрики</h5>
            <span aria-live="polite">Общий максимальный балл: {maxScore}</span>
          </div>
          {value.criteria.map((criterion, index) => (
            <fieldset
              className="org-rubric-criterion-card"
              key={criterion.key}
              aria-label={`Критерий ${index + 1}`}
              disabled={disabled}
            >
              <div className="org-rubric-criterion-top">
                <Input
                  label={`Название критерия ${index + 1}`}
                  placeholder="Например: Точность расчётов и структура ответа"
                  value={criterion.title}
                  maxLength={255}
                  onChange={(event) => updateCriterion(index, { title: event.currentTarget.value })}
                />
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
              </div>
              <label className="ui-field">
                <span>Описание критерия {index + 1}</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  placeholder="За что выставляется полный балл по этому критерию."
                  value={criterion.description}
                  onChange={(event) =>
                    updateCriterion(index, { description: event.currentTarget.value })
                  }
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  type="button"
                  variant="quiet"
                  disabled={disabled}
                  onClick={() =>
                    update({
                      criteria: value.criteria.filter((_, itemIndex) => itemIndex !== index),
                    })
                  }
                >
                  Удалить критерий
                </Button>
              </div>
            </fieldset>
          ))}
          <div>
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

      <div className="org-rubric-score-bar">
        <div className="org-rubric-score-track">
          <div className="org-rubric-score-fill" style={{ inlineSize: `${passingRatio}%` }} />
        </div>
        <div className="org-rubric-score-meta">
          <span>
            Макс. балл: <strong>{maxScore}</strong> · Проходной: <strong>{safePassing}</strong>
          </span>
          {usesRubric && <span>Критериев: {value.criteria.length}</span>}
        </div>
      </div>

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
