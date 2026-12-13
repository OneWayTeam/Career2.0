import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type DragEvent } from 'react';
import { FileUp, Image as ImageIcon, Link2, Paperclip, Upload, X } from 'lucide-react';
import { Button, FilterChips, Input, useToast } from '@/ui';
import { storageRepository } from '@/services/storageRepository';
import type { OrgTrialLesson } from '@/services/orgTrialsRepository';
import aerospaceLab from '../../assets/landing/editorial-aerospace-lab.jpg';
import roboticsPractice from '../../assets/story/story-robotics-practice.jpg';
import campus from '../../../mobile/assets/images/hero-campus.jpg';
import college from '../../../mobile/assets/images/hero-college.jpg';
import trials from '../../../mobile/assets/images/hero-trials.jpg';
import diagnostics from '../../../mobile/assets/images/hero-diagnostics.jpg';

export type LessonMediaAttachment = NonNullable<OrgTrialLesson['attachments']>[number];
const presets = [
  { id: 'campus', label: 'Кампус ГУАП', url: 'asset://guap-campus', source: campus },
  { id: 'college', label: 'Колледж СПО', url: 'asset://guap-college', source: college },
  { id: 'trials', label: 'Лаборатория профпроб', url: 'asset://guap-trials', source: trials },
  {
    id: 'aerospace-lab',
    label: 'Аэрокосмическая лаборатория',
    url: 'asset://guap-aerospace-lab',
    source: aerospaceLab,
  },
  {
    id: 'robotics-practice',
    label: 'Стенд бортовой телеметрии',
    url: 'asset://guap-robotics-practice',
    source: roboticsPractice,
  },
  {
    id: 'diagnostics',
    label: 'Инженерный стенд',
    url: 'asset://guap-diagnostics',
    source: diagnostics,
  },
];
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const fileTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/zip',
];
const maxBytes = 20 * 1024 * 1024;

function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function getLessonImageSource(url: string) {
  return presets.find((preset) => preset.url === url)?.source ?? url;
}

export function LessonImage({ url, alt }: { url: string; alt: string }) {
  const id = /^asset:\/\/lesson-file\/([0-9a-f-]{36})$/i.exec(url)?.[1];
  const query = useQuery({
    queryKey: ['lesson-image', id],
    enabled: Boolean(id),
    queryFn: ({ signal }) => storageRepository.lessonFileUrl(id ?? '', signal),
    staleTime: 240_000,
    refetchInterval: 240_000,
    retry: false,
  });
  const source = id ? query.data : getLessonImageSource(url);
  return source ? (
    <img src={source} alt={alt} />
  ) : (
    <span>{query.isError ? 'Фото недоступно' : 'Загружаем фото'}</span>
  );
}

export function LessonAttachmentLink({ attachment }: { attachment: LessonMediaAttachment }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  if (!attachment.fileId)
    return (
      <a href={attachment.url} target="_blank" rel="noreferrer">
        {attachment.name}
      </a>
    );
  const fileId = attachment.fileId;
  return (
    <Button
      variant="quiet"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const url = await storageRepository.lessonFileUrl(fileId);
          const link = document.createElement('a');
          link.href = url;
          link.rel = 'noreferrer';
          link.click();
        } catch {
          showToast({ tone: 'error', message: 'Не удалось скачать вложение' });
        } finally {
          setBusy(false);
        }
      }}
    >
      {attachment.name}
    </Button>
  );
}

export function LessonMediaEditor({
  organizationId,
  imageUrls,
  attachments,
  disabled,
  onImagesChange,
  onAttachmentsChange,
}: {
  organizationId: string;
  imageUrls: string[];
  attachments: LessonMediaAttachment[];
  disabled: boolean;
  onImagesChange: (images: string[]) => void;
  onAttachmentsChange: (attachments: LessonMediaAttachment[]) => void;
}) {
  const id = useId();
  const imageInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [kind, setKind] = useState<'FILE' | 'LINK'>('FILE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  async function upload(file: File) {
    if (!organizationId) throw new Error('В профиле отсутствует организация.');
    if (!fileTypes.includes(file.type)) throw new Error('Формат файла не поддерживается.');
    if (file.size > maxBytes) throw new Error('Размер файла не должен превышать 20 МБ.');
    return storageRepository.uploadLessonFile(file, organizationId);
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setBusy(true);
    try {
      const selected = Array.from(files).slice(0, Math.max(0, 20 - imageUrls.length));
      if (!selected.length) throw new Error('В уроке можно сохранить не более 20 фотографий.');
      if (selected.some((file) => !photoTypes.includes(file.type)))
        throw new Error('Для фотографий доступны JPEG, PNG и WebP.');
      const next = await Promise.all(selected.map(upload));
      onImagesChange(
        [...imageUrls, ...next.map((file) => `asset://lesson-file/${file.fileId}`)].slice(0, 20),
      );
      showToast({ tone: 'success', message: 'Фотографии загружены.' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить фотографии.');
    } finally {
      setBusy(false);
      if (imageInput.current) imageInput.current.value = '';
    }
  }

  async function addFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const uploaded = await upload(file);
      if (attachments.length >= 20)
        throw new Error('В уроке можно сохранить не более 20 материалов.');
      const attachment: LessonMediaAttachment = {
        id: uploaded.fileId,
        fileId: uploaded.fileId,
        name: uploaded.name,
        url: `asset://lesson-file/${uploaded.fileId}`,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        kind: 'FILE',
      };
      onAttachmentsChange([...attachments, attachment]);
      showToast({ tone: 'success', message: 'Файл прикреплён.' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить файл.');
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function addImageUrl() {
    const url = safeUrl(imageUrl.trim());
    if (!url) {
      setError('Введите корректную ссылку на изображение.');
      return;
    }
    if (imageUrls.length >= 20) {
      setError('В уроке можно сохранить не более 20 фотографий.');
      return;
    }
    onImagesChange([...imageUrls, url]);
    setImageUrl('');
    setError('');
  }

  function addAttachmentLink() {
    const url = safeUrl(attachmentUrl.trim());
    if (!url || attachmentName.trim().length < 2) {
      setError('Укажите название и корректную ссылку.');
      return;
    }
    if (attachments.length >= 20) {
      setError('В уроке можно сохранить не более 20 материалов.');
      return;
    }
    const attachment: LessonMediaAttachment = {
      id: crypto.randomUUID(),
      name: attachmentName.trim(),
      url,
      kind: 'LINK',
    };
    onAttachmentsChange([...attachments, attachment]);
    setAttachmentName('');
    setAttachmentUrl('');
    setError('');
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void addPhotos(event.dataTransfer.files);
  }

  return (
    <section
      className="org-lesson-media"
      style={{ border: 0, padding: 0, background: 'transparent' }}
      aria-label="Фотографии и материалы урока"
      aria-busy={busy}
    >
      <div className="org-studio-card-head">
        <h4>
          <ImageIcon size={16} aria-hidden="true" /> Фотографии урока
        </h4>
        <span className="org-md-stats">{imageUrls.length} / 20</span>
      </div>

      <div
        className="org-media-dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || busy}
          onClick={() => imageInput.current?.click()}
        >
          <Upload size={15} aria-hidden="true" /> Загрузить фото
        </Button>
        <span className="org-studio-card-hint">
          Перетащите фото сюда или выберите файл. JPEG, PNG или WebP, до 20 МБ.
        </span>
        <input
          ref={imageInput}
          id={`${id}-photos`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          disabled={disabled || busy}
          onChange={(event) => void addPhotos(event.currentTarget.files)}
        />
      </div>

      <div className="org-media-preset-grid" role="group" aria-label="Фото лабораторий ГУАП">
        {presets.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            variant={imageUrls.includes(preset.url) ? 'secondary' : 'quiet'}
            disabled={disabled || busy || imageUrls.includes(preset.url) || imageUrls.length >= 20}
            onClick={() => onImagesChange([...imageUrls, preset.url])}
          >
            <img src={preset.source} alt="" className="org-media-preset-thumb" />
            <span>+ {preset.label}</span>
          </Button>
        ))}
      </div>

      <div className="org-lesson-photo-url">
        <Input
          label="URL изображения"
          type="url"
          placeholder="https://..."
          value={imageUrl}
          onChange={(event) => setImageUrl(event.currentTarget.value)}
        />
        <Button type="button" variant="secondary" disabled={disabled} onClick={addImageUrl}>
          <Link2 size={15} aria-hidden="true" /> Добавить ссылку
        </Button>
      </div>

      {!!imageUrls.length && (
        <div className="org-lesson-photo-strip">
          {imageUrls.map((url, index) => (
            <div className="org-lesson-photo" key={`${url}-${index}`}>
              <LessonImage url={url} alt={`Фото урока ${index + 1}`} />{' '}
              <Button
                type="button"
                variant="quiet"
                iconOnly
                aria-label={`Удалить фото ${index + 1}`}
                disabled={disabled || busy}
                onClick={() => onImagesChange(imageUrls.filter((_, item) => item !== index))}
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="org-studio-card-head" style={{ marginBlockStart: '0.5rem' }}>
        <h4>
          <Paperclip size={16} aria-hidden="true" /> Материалы и файлы урока
        </h4>
        <span className="org-md-stats">{attachments.length} / 20</span>
      </div>

      <FilterChips
        label="Тип материала"
        options={[
          { value: 'FILE', label: 'Файл' },
          { value: 'LINK', label: 'Ссылка' },
        ]}
        value={[kind]}
        onChange={(selected) => {
          if (selected.length) setKind(selected[selected.length - 1] === 'LINK' ? 'LINK' : 'FILE');
        }}
      />

      {kind === 'FILE' ? (
        <div className="org-media-dropzone">
          <Button
            type="button"
            variant="secondary"
            disabled={disabled || busy}
            onClick={() => fileInput.current?.click()}
          >
            <FileUp size={15} aria-hidden="true" /> Выбрать файл
          </Button>
          <span className="org-studio-card-hint">PDF, изображения, TXT или ZIP, до 20 МБ.</span>
          <input
            ref={fileInput}
            type="file"
            accept={fileTypes.join(',')}
            hidden
            disabled={disabled || busy}
            onChange={(event) => void addFile(event.currentTarget.files)}
          />
        </div>
      ) : (
        <div className="org-lesson-photo-url">
          <Input
            label="Название материала"
            value={attachmentName}
            onChange={(event) => setAttachmentName(event.currentTarget.value)}
          />
          <Input
            label="URL материала"
            type="url"
            value={attachmentUrl}
            onChange={(event) => setAttachmentUrl(event.currentTarget.value)}
          />
          <Button type="button" variant="secondary" disabled={disabled} onClick={addAttachmentLink}>
            Добавить ссылку
          </Button>
        </div>
      )}

      {!!attachments.length && (
        <ul className="org-lesson-attachment-list">
          {attachments.map((item, index) => (
            <li key={item.id ?? item.fileId ?? `${item.url}-${index}`}>
              <span>
                <strong>{item.name}</strong>
                <small>
                  {item.kind === 'FILE' ? 'Файл' : item.kind === 'IMAGE' ? 'Изображение' : 'Ссылка'}
                </small>
              </span>
              <Button
                type="button"
                variant="quiet"
                iconOnly
                aria-label={`Удалить материал ${item.name}`}
                disabled={disabled || busy}
                onClick={() =>
                  onAttachmentsChange(attachments.filter((_, itemIndex) => itemIndex !== index))
                }
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
