import {
  BookOpen,
  ClipboardCheck,
  Eye,
  Image as ImageIcon,
  PenLine,
  Save,
  Video,
  X,
} from 'lucide-react';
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
import { RichTextEditor } from './RichTextEditor';
import { StudioSelect } from './StudioSelect';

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

type LessonSectionTab = 'content' | 'media' | 'assignment';

const lessonTypeLabels: Record<OrgTrialLesson['type'], string> = {
  THEORY: 'Теория',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Практика с заданием',
  VIDEO: 'Видео',
};

const lessonTypeOptions = [
  { value: 'THEORY', label: 'Теория', description: 'Текстовый материал, схемы и примеры' },
  { value: 'VIDEO', label: 'Видео', description: 'Видеоурок, презентация и заметки' },
  { value: 'CHECKLIST', label: 'Практика', description: 'Пошаговая инструкция и разбор' },
  {
    value: 'ASSIGNMENT',
    label: 'Практика с заданием',
    description: 'Кейс с проверкой и оцениванием',
  },
];

const assignmentModeLabels: Record<AssignmentCheckMode, string> = {
  AUTO_TEST: 'Автоматическая проверка',
  AI_RUBRIC: 'Проверка по критериям (ИИ)',
  MANUAL_REVIEW: 'Проверка преподавателем',
};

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
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      list.push(trimmed.replace(/^(?:[-*]|\d+\.)\s+/, ''));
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
  const onDirtyChangeRef = useRef(onDirtyChange);
  const [preview, setPreview] = useState(false);
  const [section, setSection] = useState<LessonSectionTab>('content');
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
  const markdownText = values.theoryMarkdown?.trim() ?? '';
  const mediaCount =
    (values.imageUrls?.length ?? 0) + (values.attachments?.length ?? 0) + (trimmedVideoUrl ? 1 : 0);
  const hasPreviewBody = Boolean(
    values.description?.trim() ||
    markdownText ||
    trimmedVideoUrl ||
    values.videoTranscript?.trim() ||
    values.imageUrls?.length ||
    values.attachments?.length ||
    values.assignment,
  );

  return (
    <section className="org-studio-canvas" aria-label={`Редактор урока ${lesson.title}`}>
      <div className="org-studio-footer-bar">
        <div
          className="org-studio-tabs"
          role="tablist"
          aria-label="Разделы урока"
          style={{ borderBlockEnd: 0 }}
        >
          <button
            type="button"
            role="tab"
            className="org-studio-tab"
            aria-selected={!preview && section === 'content'}
            onClick={() => {
              setPreview(false);
              setSection('content');
            }}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Содержание</span>
          </button>
          <button
            type="button"
            role="tab"
            className="org-studio-tab"
            aria-selected={!preview && section === 'media'}
            onClick={() => {
              setPreview(false);
              setSection('media');
            }}
          >
            <ImageIcon size={15} aria-hidden="true" />
            <span>Видео и материалы</span>
            {mediaCount > 0 && <span className="org-studio-tab-count">{mediaCount}</span>}
          </button>
          <button
            type="button"
            role="tab"
            className="org-studio-tab"
            aria-selected={!preview && section === 'assignment'}
            onClick={() => {
              setPreview(false);
              setSection('assignment');
            }}
          >
            <ClipboardCheck size={15} aria-hidden="true" />
            <span>Задание и оценка</span>
          </button>
        </div>

        <div className="org-studio-topbar-actions">
          {dirty && (
            <span className="org-studio-dirty-note" role="status">
              Есть несохранённые изменения
            </span>
          )}
          <Button
            type="button"
            variant={preview ? 'secondary' : 'quiet'}
            aria-pressed={preview}
            onClick={() => setPreview((prev) => !prev)}
          >
            {preview ? (
              <>
                <PenLine size={15} aria-hidden="true" /> Редактор
              </>
            ) : (
              <>
                <Eye size={15} aria-hidden="true" /> Предпросмотр урока
              </>
            )}
          </Button>
          <Button type="button" variant="quiet" disabled={busy} onClick={onClose}>
            <X size={15} aria-hidden="true" /> Закрыть
          </Button>
          {!preview && (
            <Button type="submit" form={`${id}-lesson-form`} disabled={busy}>
              <Save size={15} aria-hidden="true" /> Сохранить урок
            </Button>
          )}
        </div>
      </div>

      {preview ? (
        <section className="org-studio-card org-lesson-preview" aria-label="Предпросмотр урока">
          <div className="org-studio-card-head">
            <h3>{values.title.trim() || 'Урок без названия'}</h3>
            <span className="org-md-stats">
              {lessonTypeLabels[values.type] ?? values.type} ·{' '}
              {Number.isFinite(values.durationMinutes) && values.durationMinutes > 0
                ? `${values.durationMinutes} мин`
                : 'Длительность не указана'}
            </span>
          </div>
          <div className="org-live-preview-body">
            {values.description?.trim() && <p>{values.description.trim()}</p>}
            {markdownText && (
              <section aria-labelledby={`${id}-preview-theory`}>
                <h4 id={`${id}-preview-theory`}>Материал урока</h4>
                {renderMarkdown(values.theoryMarkdown ?? '')}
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
                            {criterion.description.trim()
                              ? `: ${criterion.description.trim()}`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </section>
            )}
            {!hasPreviewBody && <p>Добавьте описание или материал для предпросмотра.</p>}
          </div>
        </section>
      ) : (
        <form
          id={`${id}-lesson-form`}
          className="org-studio-canvas"
          onSubmit={(event) => void submit(event)}
          noValidate
        >
          {section === 'content' && (
            <>
              <section className="org-studio-card">
                <div className="org-lesson-meta-grid">
                  <Input
                    label="Название урока"
                    disabled={busy}
                    value={values.title}
                    onChange={(event) => setValues({ ...values, title: event.currentTarget.value })}
                  />
                  <StudioSelect
                    id={`${id}-type`}
                    label="Тип урока"
                    value={values.type}
                    disabled={busy}
                    options={lessonTypeOptions}
                    onChange={(nextValue) =>
                      setValues({ ...values, type: nextValue as OrgTrialLesson['type'] })
                    }
                  />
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
                </div>

                <label className="ui-field">
                  <span>Краткое описание урока</span>
                  <textarea
                    rows={2}
                    disabled={busy}
                    placeholder="Короткое резюме — отображается в карточке урока у школьника."
                    value={values.description ?? ''}
                    onChange={(event) =>
                      setValues({ ...values, description: event.currentTarget.value })
                    }
                  />
                </label>
              </section>

              <section className="org-studio-card">
                <RichTextEditor
                  label="Полный текст урока"
                  value={values.theoryMarkdown ?? ''}
                  disabled={busy}
                  onChange={(theoryMarkdown) => setValues({ ...values, theoryMarkdown })}
                />
              </section>

              <div className="org-studio-card">
                <LessonMediaEditor
                  organizationId={organizationId}
                  imageUrls={values.imageUrls ?? []}
                  attachments={values.attachments ?? []}
                  disabled={busy}
                  onImagesChange={(imageUrls) => setValues({ ...values, imageUrls })}
                  onAttachmentsChange={(attachments) => setValues({ ...values, attachments })}
                />
              </div>
            </>
          )}

          {section === 'media' && (
            <>
              <section className="org-studio-card">
                <div className="org-studio-card-head">
                  <h4>
                    <Video size={16} aria-hidden="true" /> Видео или презентация
                  </h4>
                  {trimmedVideoUrl && (
                    <span className="org-md-stats">
                      {validVideoHref ? 'Ссылка корректна' : 'Проверьте адрес ссылки'}
                    </span>
                  )}
                </div>
                <Input
                  label="Ссылка на видео или презентацию"
                  type="url"
                  placeholder="https://rutube.ru/... или https://vk.com/video..."
                  disabled={busy}
                  value={values.videoUrl ?? ''}
                  onChange={(event) =>
                    setValues({ ...values, videoUrl: event.currentTarget.value })
                  }
                />
                <label className="ui-field">
                  <span>Заметки видеоразбора</span>
                  <textarea
                    rows={3}
                    disabled={busy}
                    placeholder="Таймкоды, ключевые тезисы или расшифровка видео."
                    value={values.videoTranscript ?? ''}
                    onChange={(event) =>
                      setValues({ ...values, videoTranscript: event.currentTarget.value })
                    }
                  />
                </label>
              </section>

              <div className="org-studio-card">
                <LessonMediaEditor
                  organizationId={organizationId}
                  imageUrls={values.imageUrls ?? []}
                  attachments={values.attachments ?? []}
                  disabled={busy}
                  onImagesChange={(imageUrls) => setValues({ ...values, imageUrls })}
                  onAttachmentsChange={(attachments) => setValues({ ...values, attachments })}
                />
              </div>
            </>
          )}

          {section === 'assignment' && (
            <div className="org-studio-card">
              <LessonAssignmentEditor
                value={values.assignment}
                disabled={busy}
                onChange={(assignment) => setValues({ ...values, assignment })}
              />
            </div>
          )}

          {error && (
            <div className="org-studio-footer-bar">
              <p
                role="alert"
                style={{ margin: 0, color: 'var(--cn-error, #b91c1c)', fontWeight: 600 }}
              >
                {error}
              </p>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
