import { type FormEvent, useId, useRef, useState } from 'react';
import { Button, Input, useToast } from '@/ui';
import {
  assignmentFromApi,
  getAssignmentMaxScore,
  validateAssignmentDraft,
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
}: {
  lesson: OrgTrialLesson;
  organizationId: string;
  busy: boolean;
  onSave: (content: LessonContent) => Promise<void>;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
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
    } catch {
      setError('Не удалось сохранить урок. Попробуйте ещё раз.');
      showToast({ tone: 'error', message: 'Не удалось сохранить урок. Попробуйте ещё раз.' });
    }
  }

  return (
    <section className="org-lesson-content-editor" aria-label={`Редактор урока ${lesson.title}`}>
      <div className="org-trial-toolbar">
        <h3>Редактор урока</h3>
        <div className="org-staff-actions">
          <Button variant={preview ? 'quiet' : 'secondary'} onClick={() => setPreview(false)}>
            Редактор
          </Button>
          <Button variant={preview ? 'secondary' : 'quiet'} onClick={() => setPreview(true)}>
            Предпросмотр
          </Button>
        </div>
      </div>
      {preview ? (
        <article className="org-lesson-preview">
          {values.description && <p>{values.description}</p>}
          {renderMarkdown(values.theoryMarkdown ?? '')}
          {values.videoUrl && (
            <p>
              {safeVideoHref(values.videoUrl) ? (
                <a href={safeVideoHref(values.videoUrl)} target="_blank" rel="noreferrer">
                  Открыть видео или презентацию
                </a>
              ) : (
                'Проверьте ссылку на видео или презентацию.'
              )}
            </p>
          )}
          {values.videoTranscript && <blockquote>{values.videoTranscript}</blockquote>}
          {!!values.imageUrls?.length && (
            <div className="org-lesson-photo-strip">
              {values.imageUrls.map((url, index) => (
                <div className="org-lesson-photo" key={`${url}-${index}`}>
                  <LessonImage url={url} alt={`Фото урока ${index + 1}`} />
                </div>
              ))}
            </div>
          )}
          {!!values.attachments?.length && (
            <ul className="org-lesson-attachment-list">
              {values.attachments.map((attachment, index) => (
                <li key={attachment.id ?? attachment.fileId ?? `${attachment.url}-${index}`}>
                  <LessonAttachmentLink attachment={attachment} />
                </li>
              ))}
            </ul>
          )}
          {values.assignment && (
            <section aria-label="Практическое задание">
              <h3>{values.assignment.title || 'Практическое задание'}</h3>
              <p>{values.assignment.instructions}</p>
              <p>
                Проходной балл: {values.assignment.passingScore} из{' '}
                {getAssignmentMaxScore(values.assignment)}
              </p>
            </section>
          )}
          {!values.description &&
            !values.theoryMarkdown &&
            !values.videoUrl &&
            !values.videoTranscript &&
            !values.imageUrls?.length &&
            !values.attachments?.length &&
            !values.assignment && <p>Добавьте описание или материал для предпросмотра.</p>}
        </article>
      ) : (
        <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
          <Input
            label="Название урока"
            value={values.title}
            onChange={(event) => setValues({ ...values, title: event.currentTarget.value })}
          />
          <div className="ui-field">
            <label htmlFor={`${id}-type`}>Тип урока</label>
            <select
              id={`${id}-type`}
              className="ui-theme-select"
              value={values.type}
              onChange={(event) =>
                setValues({ ...values, type: event.currentTarget.value as OrgTrialLesson['type'] })
              }
            >
              <option value="THEORY">Теория</option>
              <option value="CHECKLIST">Практика</option>
              <option value="ASSIGNMENT">Практика с заданием</option>
              <option value="VIDEO">Видео</option>
            </select>
          </div>
          <Input
            label="Длительность, минут"
            type="number"
            min="1"
            max="600"
            value={values.durationMinutes}
            onChange={(event) =>
              setValues({ ...values, durationMinutes: event.currentTarget.valueAsNumber })
            }
          />
          <label className="ui-field">
            <span>Краткое описание урока</span>
            <textarea
              rows={3}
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
              value={values.theoryMarkdown ?? ''}
              onChange={(event) =>
                setValues({ ...values, theoryMarkdown: event.currentTarget.value })
              }
            />
          </div>
          <Input
            label="Ссылка на видео или презентацию"
            type="url"
            value={values.videoUrl ?? ''}
            onChange={(event) => setValues({ ...values, videoUrl: event.currentTarget.value })}
          />
          <label className="ui-field">
            <span>Заметки видеоразбора</span>
            <textarea
              rows={4}
              value={values.videoTranscript ?? ''}
              onChange={(event) =>
                setValues({ ...values, videoTranscript: event.currentTarget.value })
              }
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="org-staff-actions">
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
