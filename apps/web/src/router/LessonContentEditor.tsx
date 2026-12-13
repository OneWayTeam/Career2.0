import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Button, Input, useToast } from '@/ui';
import {
  assignmentFromApi,
  getAssignmentMaxScore,
  validateAssignmentDraft,
  type AssignmentCheckMode,
  type AssignmentDraft,
} from '@/services/assignmentModel';
import type { OrgTrialLesson } from '@/services/orgTrialsRepository';
import { LessonAssignmentEditor } from './LessonAssignmentEditor';
import { LessonAttachmentLink, LessonImage, LessonMediaEditor } from './LessonMediaEditor';

type LessonContent = Pick<
  OrgTrialLesson,
  | 'title'
  | 'type'
  | 'durationMinutes'
  | 'description'
  | 'theoryMarkdown'
  | 'videoUrl'
  | 'videoTranscript'
  | 'imageUrls'
  | 'attachments'
> & { assignment: AssignmentDraft | null };

const lessonTypeLabels: Record<OrgTrialLesson['type'], string> = {
  THEORY: 'Теория',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Практика с заданием',
  VIDEO: 'Видео',
};

const assignmentModeLabels: Record<AssignmentCheckMode, string> = {
  AUTO_TEST: 'Автоматическая проверка',
  AI_RUBRIC: 'Проверка по критериям (ИИ)',
  MANUAL_REVIEW: 'Проверка преподавателем',
};

const snippets = [
  { label: '+ Заголовок', text: '\n## Новый раздел\n' },
  { label: '+ Список', text: '\n- Первый пункт\n- Второй пункт\n' },
  { label: '+ Блок кода', text: '\n```\nВаш код\n```\n' },
  { label: '+ Важный совет', text: '\n> Важный совет\n' },
];

function renderMarkdown(markdown: string) {
  const blocks: { kind: 'heading' | 'paragraph' | 'list' | 'tip' | 'code'; text: string }[] = [];
  let code: string[] | null = null;
  let list: string[] = [];
  const flushList = () => {
    if (list.length) blocks.push({ kind: 'list', text: list.join('\n') });
    list = [];
  };
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      flushList();
      if (code) {
        blocks.push({ kind: 'code', text: code.join('\n') });
        code = null;
      } else code = [];
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!trimmed) {
      flushList();
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      list.push(trimmed.replace(/^[-*]\s+/, ''));
      continue;
    }
    flushList();
    if (trimmed.startsWith('>')) blocks.push({ kind: 'tip', text: trimmed.replace(/^>\s?/, '') });
    else if (trimmed.startsWith('#'))
      blocks.push({ kind: 'heading', text: trimmed.replace(/^#+\s*/, '') });
    else blocks.push({ kind: 'paragraph', text: trimmed });
  }
  if (code) blocks.push({ kind: 'code', text: code.join('\n') });
  flushList();
  return blocks.map((block, index) => {
    if (block.kind === 'heading') return <h3 key={index}>{block.text}</h3>;
    if (block.kind === 'tip') return <blockquote key={index}>{block.text}</blockquote>;
    if (block.kind === 'code')
      return (
        <pre key={index}>
          <code>{block.text}</code>
        </pre>
      );
    if (block.kind === 'list')
      return (
        <ul key={index}>
          {block.text.split('\n').map((item, itemIndex) => (
            <li key={itemIndex}>{item}</li>
          ))}
        </ul>
      );
    return <p key={index}>{block.text}</p>;
  });
}

function safeVideoHref(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function LessonContentEditor({
  lesson,
  organizationId,
  busy,
  onSave,
  onClose,
  onDirtyChange,
}: {
  lesson: OrgTrialLesson;
  organizationId: string;
  busy: boolean;
  onSave: (content: LessonContent) => Promise<void>;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { showToast } = useToast();
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const onDirtyChangeRef = useRef(onDirtyChange);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [values, setValues] = useState<LessonContent>({
    title: lesson.title,
    type: lesson.type,
    durationMinutes: lesson.durationMinutes,
    description: lesson.description ?? '',
    theoryMarkdown: lesson.theoryMarkdown ?? '',
    videoUrl: lesson.videoUrl ?? '',
    videoTranscript: lesson.videoTranscript ?? '',
    imageUrls: lesson.imageUrls ?? [],
    attachments: lesson.attachments ?? [],
    assignment: lesson.assignment ? assignmentFromApi(lesson.assignment) : null,
  });
  const [baselineSnapshot, setBaselineSnapshot] = useState(() => JSON.stringify(values));
  const dirty = JSON.stringify(values) !== baselineSnapshot;

  useEffect(() => {
    onDirtyChangeRef.current = onDirtyChange;
  }, [onDirtyChange]);

  useEffect(() => {
    onDirtyChangeRef.current?.(dirty);
  }, [dirty]);

  useEffect(() => {
    return () => {
      onDirtyChangeRef.current?.(false);
    };
  }, []);

  function insert(text: string) {
    const field = textarea.current;
    if (!field) return;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const content = values.theoryMarkdown ?? '';
    const next = content.slice(0, start) + text + content.slice(end);
    setValues({ ...values, theoryMarkdown: next });
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + text.length, start + text.length);
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const title = values.title.trim();
    if (title.length < 2) {
      setError('Введите название от двух символов.');
      return;
    }
    if (
      !Number.isInteger(values.durationMinutes) ||
      values.durationMinutes < 1 ||
      values.durationMinutes > 600
    ) {
      setError('Укажите длительность от 1 до 600 минут.');
      return;
    }
    if (values.videoUrl?.trim()) {
      try {
        const url = new URL(values.videoUrl);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
      } catch {
        setError('Введите корректную ссылку на видео или презентацию.');
        return;
      }
    }
    if (values.assignment) {
      const assignmentErrors = validateAssignmentDraft(values.assignment);
      if (assignmentErrors.length) {
        setError(assignmentErrors.join(' '));
        return;
      }
    }
    try {
      await onSave({
        ...values,
        title,
        description: values.description?.trim() || null,
        theoryMarkdown: values.theoryMarkdown?.trim() || null,
        videoUrl: values.videoUrl?.trim() || null,
        videoTranscript: values.videoTranscript?.trim() || null,
        imageUrls: values.imageUrls ?? [],
        attachments: values.attachments ?? [],
      });
      setBaselineSnapshot(JSON.stringify(values));
    } catch {
      setError('Не удалось сохранить урок. Попробуйте ещё раз.');
      showToast({ tone: 'error', message: 'Не удалось сохранить урок. Попробуйте ещё раз.' });
    }
  }

  const trimmedVideoUrl = values.videoUrl?.trim() ?? '';
  const validVideoHref = trimmedVideoUrl ? safeVideoHref(trimmedVideoUrl) : undefined;
  const hasPreviewBody = Boolean(
    values.description?.trim() ||
    values.theoryMarkdown?.trim() ||
    trimmedVideoUrl ||
    values.videoTranscript?.trim() ||
    values.imageUrls?.length ||
    values.attachments?.length ||
    values.assignment,
  );

  return (
    <section className="org-lesson-content-editor" aria-label={`Редактор урока ${lesson.title}`}>
      <div className="org-trial-toolbar">
        <h3>Редактор урока</h3>
        <div className="org-staff-actions">
          <Button
            type="button"
            variant={preview ? 'quiet' : 'secondary'}
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
          >
            Редактор
          </Button>
          <Button
            type="button"
            variant={preview ? 'secondary' : 'quiet'}
            aria-pressed={preview}
            onClick={() => setPreview(true)}
          >
            Предпросмотр урока
          </Button>
        </div>
      </div>
      {preview ? (
        <section className="org-lesson-preview" aria-label="Предпросмотр урока">
          <header>
            <h3>{values.title.trim() || 'Урок без названия'}</h3>
            <p>
              {lessonTypeLabels[values.type] ?? values.type} ·{' '}
              {Number.isFinite(values.durationMinutes) && values.durationMinutes > 0
                ? `${values.durationMinutes} мин`
                : 'Длительность не указана'}
            </p>
          </header>
          {values.description?.trim() && <p>{values.description.trim()}</p>}
          {values.theoryMarkdown?.trim() && (
            <section aria-labelledby={`${id}-preview-theory`}>
              <h4 id={`${id}-preview-theory`}>Теория</h4>
              {renderMarkdown(values.theoryMarkdown)}
            </section>
          )}
          {(trimmedVideoUrl || values.videoTranscript?.trim()) && (
            <section aria-labelledby={`${id}-preview-video`}>
              <h4 id={`${id}-preview-video`}>Видеоматериалы</h4>
              {trimmedVideoUrl && (
                <p>
                  {validVideoHref ? (
                    <a href={validVideoHref} target="_blank" rel="noreferrer">
                      Открыть видео или презентацию
                    </a>
                  ) : (
                    'Проверьте ссылку на видео или презентацию.'
                  )}
                </p>
              )}
              {values.videoTranscript?.trim() && (
                <blockquote>{values.videoTranscript.trim()}</blockquote>
              )}
            </section>
          )}
          {!!values.imageUrls?.length && (
            <section aria-labelledby={`${id}-preview-images`}>
              <h4 id={`${id}-preview-images`}>Иллюстрации</h4>
              <div className="org-lesson-photo-strip">
                {values.imageUrls.map((url, index) => (
                  <div className="org-lesson-photo" key={`${url}-${index}`}>
                    <LessonImage url={url} alt={`Фото урока ${index + 1}`} />
                  </div>
                ))}
              </div>
            </section>
          )}
          {!!values.attachments?.length && (
            <section aria-labelledby={`${id}-preview-attachments`}>
              <h4 id={`${id}-preview-attachments`}>Материалы для скачивания</h4>
              <ul className="org-lesson-attachment-list">
                {values.attachments.map((attachment, index) => (
                  <li key={attachment.id ?? attachment.fileId ?? `${attachment.url}-${index}`}>
                    <LessonAttachmentLink attachment={attachment} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {values.assignment && (
            <section aria-labelledby={`${id}-preview-assignment`}>
              <h4 id={`${id}-preview-assignment`}>
                {values.assignment.title.trim() || 'Практическое задание'}
              </h4>
              <p>{values.assignment.instructions.trim() || 'Инструкция пока не добавлена.'}</p>
              <p>
                {assignmentModeLabels[values.assignment.evaluationMode]} · Проходной балл:{' '}
                {values.assignment.passingScore} из {getAssignmentMaxScore(values.assignment)}
              </p>
              {values.assignment.allowFileUpload && (
                <p>Для выполнения можно прикрепить файл (режим чтения).</p>
              )}
              {values.assignment.evaluationMode !== 'AUTO_TEST' &&
                values.assignment.criteria.length > 0 && (
                  <div>
                    <h5>Критерии оценивания</h5>
                    <ul>
                      {values.assignment.criteria.map((criterion, index) => (
                        <li key={criterion.key}>
                          <strong>{criterion.title.trim() || `Критерий ${index + 1}`}</strong> —{' '}
                          {Number.isFinite(criterion.maxScore) ? criterion.maxScore : 0} б.
                          {criterion.description.trim() ? `: ${criterion.description.trim()}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </section>
          )}
          {!hasPreviewBody && <p>Добавьте описание или материал для предпросмотра.</p>}
        </section>
      ) : (
        <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
          <Input
            label="Название урока"
            disabled={busy}
            value={values.title}
            onChange={(event) => setValues({ ...values, title: event.currentTarget.value })}
          />
          <div className="ui-field">
            <label htmlFor={`${id}-type`}>Тип урока</label>
            <select
              id={`${id}-type`}
              className="ui-theme-select"
              disabled={busy}
              value={values.type}
              onChange={(event) =>
                setValues({ ...values, type: event.currentTarget.value as OrgTrialLesson['type'] })
              }
            >
              {(Object.entries(lessonTypeLabels) as [OrgTrialLesson['type'], string][]).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>
          <Input
            label="Длительность, минут"
            type="number"
            min="1"
            max="600"
            disabled={busy}
            value={values.durationMinutes}
            onChange={(event) =>
              setValues({ ...values, durationMinutes: event.currentTarget.valueAsNumber })
            }
          />
          <label className="ui-field">
            <span>Краткое описание урока</span>
            <textarea
              rows={3}
              disabled={busy}
              value={values.description ?? ''}
              onChange={(event) => setValues({ ...values, description: event.currentTarget.value })}
            />
          </label>
          <LessonMediaEditor
            organizationId={organizationId}
            imageUrls={values.imageUrls ?? []}
            attachments={values.attachments ?? []}
            disabled={busy}
            onImagesChange={(imageUrls) => setValues({ ...values, imageUrls })}
            onAttachmentsChange={(attachments) => setValues({ ...values, attachments })}
          />
          <LessonAssignmentEditor
            value={values.assignment}
            disabled={busy}
            onChange={(assignment) => setValues({ ...values, assignment })}
          />
          <div className="ui-field">
            <label htmlFor={`${id}-markdown`}>Полный текст урока</label>
            <div className="org-lesson-markdown-tools">
              {snippets.map((item) => (
                <Button
                  key={item.label}
                  type="button"
                  variant="quiet"
                  disabled={busy}
                  onClick={() => insert(item.text)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <textarea
              ref={textarea}
              id={`${id}-markdown`}
              rows={14}
              disabled={busy}
              value={values.theoryMarkdown ?? ''}
              onChange={(event) =>
                setValues({ ...values, theoryMarkdown: event.currentTarget.value })
              }
            />
          </div>
          <Input
            label="Ссылка на видео или презентацию"
            type="url"
            disabled={busy}
            value={values.videoUrl ?? ''}
            onChange={(event) => setValues({ ...values, videoUrl: event.currentTarget.value })}
          />
          <label className="ui-field">
            <span>Заметки видеоразбора</span>
            <textarea
              rows={4}
              disabled={busy}
              value={values.videoTranscript ?? ''}
              onChange={(event) =>
                setValues({ ...values, videoTranscript: event.currentTarget.value })
              }
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="org-staff-actions">
            {dirty && <span role="status">Есть несохранённые изменения</span>}
            <Button type="submit" disabled={busy}>
              Сохранить урок
            </Button>
            <Button type="button" variant="quiet" disabled={busy} onClick={onClose}>
              Закрыть
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
