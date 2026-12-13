import type { LessonAttachment } from '@career-nav/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Link2,
  PlayCircle,
} from 'lucide-react';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  formatLearningError,
  learningQueryKeys,
  learningRepository,
  type StudentLessonAttachment,
  type StudentLessonDetail,
  type TrialDetailData,
} from '@/services/learningRepository';
import { storageRepository } from '@/services/storageRepository';
import { studentQueryKeys } from '@/services/studentRepository';
import { Badge, Button, Card, ErrorState, Modal, Skeleton, useToast } from '@/ui';
import aerospaceLabImg from '../../../assets/landing/editorial-aerospace-lab.jpg';
import roboticsPracticeImg from '../../../assets/story/story-robotics-practice.jpg';
import campusImg from '../../../../mobile/assets/images/hero-campus.jpg';
import collegeImg from '../../../../mobile/assets/images/hero-college.jpg';
import diagnosticsImg from '../../../../mobile/assets/images/hero-diagnostics.jpg';
import trialsImg from '../../../../mobile/assets/images/hero-trials.jpg';
import { getLessonTypeLabel, safeDecodeRouteParam } from './TrialDetailPage';
import './student.css';
import './diagnostics.css';
import './learning.css';
import './education-hub.css';

const ASSET_IMAGE_MAP: Record<string, string> = {
  'asset://guap-campus': campusImg,
  'asset://guap-college': collegeImg,
  'asset://guap-trials': trialsImg,
  'asset://guap-diagnostics': diagnosticsImg,
  'asset://guap-aerospace-lab': aerospaceLabImg,
  'asset://guap-robotics-practice': roboticsPracticeImg,
};

const FALLBACK_LESSON_IMAGE = trialsImg;

export function getSafeResourceUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return null;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function resolveLessonImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (Object.prototype.hasOwnProperty.call(ASSET_IMAGE_MAP, trimmed)) {
    const mapped = ASSET_IMAGE_MAP[trimmed];
    return mapped ? (getSafeResourceUrl(mapped) ?? mapped) : null;
  }
  if (/^asset:\/\//i.test(trimmed)) {
    return getSafeResourceUrl(FALLBACK_LESSON_IMAGE) ?? FALLBACK_LESSON_IMAGE;
  }
  return getSafeResourceUrl(trimmed);
}

function renderInlineMarkdown(text: string): ReactNode {
  const parts = text.split(/(`[^`\n]+`)/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) => {
    if (part.length >= 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="lesson-md-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part.length > 0 ? <Fragment key={idx}>{part}</Fragment> : null;
  });
}

export type LessonMarkdownBlock =
  | { kind: 'h1'; text: string }
  | { kind: 'h2'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'tip'; text: string }
  | { kind: 'code'; text: string };

export function parseLessonMarkdown(markdown: string): LessonMarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: LessonMarkdownBlock[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let bulletItems: string[] = [];
  let orderedItems: string[] = [];

  const flushLists = () => {
    if (bulletItems.length > 0) {
      blocks.push({ kind: 'ul', items: bulletItems });
      bulletItems = [];
    }
    if (orderedItems.length > 0) {
      blocks.push({ kind: 'ol', items: orderedItems });
      orderedItems = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushLists();
      if (inCode) {
        if (codeLines.length > 0) {
          blocks.push({ kind: 'code', text: codeLines.join('\n') });
        }
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    if (trimmed.length === 0) {
      flushLists();
      continue;
    }

    if (trimmed.startsWith('# ')) {
      flushLists();
      blocks.push({ kind: 'h1', text: trimmed.replace(/^#\s+/, '') });
      continue;
    }

    if (/^#{2,6}\s+/.test(trimmed)) {
      flushLists();
      blocks.push({ kind: 'h2', text: trimmed.replace(/^#{2,6}\s+/, '') });
      continue;
    }

    if (trimmed.startsWith('>')) {
      flushLists();
      blocks.push({ kind: 'tip', text: trimmed.replace(/^>\s*/, '') });
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (orderedItems.length > 0) {
        blocks.push({ kind: 'ol', items: orderedItems });
        orderedItems = [];
      }
      bulletItems.push(trimmed.replace(/^[-*]\s+/, ''));
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      if (bulletItems.length > 0) {
        blocks.push({ kind: 'ul', items: bulletItems });
        bulletItems = [];
      }
      orderedItems.push(trimmed.replace(/^\d+\.\s+/, ''));
      continue;
    }

    flushLists();
    blocks.push({ kind: 'paragraph', text: trimmed });
  }

  flushLists();
  if (inCode && codeLines.length > 0) {
    blocks.push({ kind: 'code', text: codeLines.join('\n') });
  }

  return blocks;
}

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url.trim());
}

function isPlaceholderVideoUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url, window.location.origin);
    return hostname === 'cdn.guap-demo.ru' || hostname === 'video.guap.ru';
  } catch {
    return false;
  }
}

function formatAttachmentSize(sizeBytes?: number): string | null {
  if (!sizeBytes || sizeBytes <= 0) return null;
  if (sizeBytes < 1024) return `${sizeBytes} Б`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} КБ`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function extractLessonFileId(attachment: StudentLessonAttachment): string | null {
  if (attachment.fileId) return attachment.fileId;
  const match = /^asset:\/\/lesson-file\/([0-9a-f-]{36})$/i.exec(attachment.url.trim());
  return match?.[1] ?? null;
}

function renderAttachmentIcon(kind: LessonAttachment['kind']) {
  if (kind === 'LINK') return <Link2 size={18} strokeWidth={1.75} aria-hidden="true" />;
  if (kind === 'IMAGE') return <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" />;
  return <FileText size={18} strokeWidth={1.75} aria-hidden="true" />;
}

function LessonSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function LessonPage() {
  const params = useParams<{ trialId?: string; lessonId?: string }>();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const pathMatch = pathname.match(/^\/student\/trials\/([^/]+)\/lessons\/([^/]+)\/?$/);
  const trialId = params.trialId ?? safeDecodeRouteParam(pathMatch?.[1]);
  const lessonId = params.lessonId ?? safeDecodeRouteParam(pathMatch?.[2]);

  const lessonQuery = useQuery({
    queryKey: learningQueryKeys.lessonDetail(trialId, lessonId),
    queryFn: ({ signal }) => learningRepository.getLessonDetail(trialId, lessonId, signal),
    enabled: trialId.length > 0 && lessonId.length > 0,
    retry: false,
  });

  if (lessonQuery.isPending) {
    return <LessonSkeleton />;
  }

  if (lessonQuery.isError || !lessonQuery.data) {
    return (
      <div className="student-workspace diagnostics-page">
        <Card>
          <ErrorState
            title="Не удалось загрузить урок"
            description={formatLearningError(
              lessonQuery.error,
              'Проверьте подключение и повторите попытку или вернитесь к программе профпробы.',
            )}
            onRetry={() => void lessonQuery.refetch()}
          />
          {trialId && (
            <div className="diagnostics-hub-btn-row learning-inline-action">
              <Button
                variant="secondary"
                onClick={() => navigate(`/student/trials/${encodeURIComponent(trialId)}`)}
              >
                <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>К программе пробы</span>
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <LessonContentView
      key={lessonQuery.data.lesson.id}
      trialDetail={lessonQuery.data.trialDetail}
      lesson={lessonQuery.data.lesson}
      onBackToTrial={() => navigate(`/student/trials/${encodeURIComponent(trialId)}`)}
      onOpenNextHref={(href) => navigate(href)}
    />
  );
}

interface LessonContentViewProps {
  trialDetail: TrialDetailData;
  lesson: StudentLessonDetail;
  onBackToTrial: () => void;
  onOpenNextHref: (href: string) => void;
}

function LessonContentView({
  trialDetail,
  lesson,
  onBackToTrial,
  onOpenNextHref,
}: LessonContentViewProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [completedLocally, setCompletedLocally] = useState(lesson.isCompleted);
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      (lesson.checklistItems ?? []).map((item) => [item.id, item.checked || lesson.isCompleted]),
    ),
  );
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [videoFailed, setVideoFailed] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null);

  const isCompleted = completedLocally || lesson.isCompleted;
  const resolvedImages = useMemo(
    () =>
      (lesson.imageUrls ?? [])
        .map((raw) => resolveLessonImageUrl(raw))
        .filter((src): src is string => src !== null),
    [lesson.imageUrls],
  );
  const safeVideoUrl = useMemo(
    () => (lesson.videoUrl ? getSafeResourceUrl(lesson.videoUrl) : null),
    [lesson.videoUrl],
  );
  const markdownBlocks = useMemo(
    () => (lesson.theoryMarkdown ? parseLessonMarkdown(lesson.theoryMarkdown) : []),
    [lesson.theoryMarkdown],
  );
  const renderableAttachments = useMemo(
    () =>
      (lesson.attachments ?? [])
        .map((attachment) => ({
          attachment,
          safeHref: getSafeResourceUrl(attachment.url),
          storedFileId: extractLessonFileId(attachment),
        }))
        .filter((entry) => Boolean(entry.safeHref || entry.storedFileId)),
    [lesson.attachments],
  );

  async function handleDownloadStoredAttachment(
    attachment: StudentLessonAttachment,
    fileId: string,
  ) {
    setDownloadingAttachmentId(attachment.id);
    try {
      const signedUrl = await storageRepository.lessonFileUrl(fileId);
      const safeSignedUrl = getSafeResourceUrl(signedUrl);
      if (!safeSignedUrl) {
        showToast({
          tone: 'error',
          message: `Небезопасная ссылка для файла «${attachment.name}» заблокирована.`,
        });
        return;
      }
      const link = document.createElement('a');
      link.href = safeSignedUrl;
      link.download = attachment.name;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (error) {
      showToast({
        tone: 'error',
        message: formatLearningError(
          error,
          `Не удалось скачать файл «${attachment.name}» — хранилище временно недоступно.`,
        ),
      });
    } finally {
      setDownloadingAttachmentId(null);
    }
  }

  const currentIdx = trialDetail.lessons.findIndex((item) => item.id === lesson.id);
  const nextLessonSummary = currentIdx >= 0 ? trialDetail.lessons[currentIdx + 1] : undefined;

  const nextStepHref = useMemo(() => {
    if (lesson.assignmentId) {
      const assignmentLesson = trialDetail.lessons.find(
        (item) => item.type === 'ASSIGNMENT' && item.assignmentId === lesson.assignmentId,
      );
      const lessonQuery = assignmentLesson
        ? `?lessonId=${encodeURIComponent(assignmentLesson.id)}`
        : '';
      return `/student/trials/${encodeURIComponent(trialDetail.trial.id)}/assignments/${encodeURIComponent(lesson.assignmentId)}${lessonQuery}`;
    }
    if (!nextLessonSummary) return null;
    if (nextLessonSummary.type === 'ASSIGNMENT' && nextLessonSummary.assignmentId) {
      return `/student/trials/${encodeURIComponent(trialDetail.trial.id)}/assignments/${encodeURIComponent(nextLessonSummary.assignmentId)}?lessonId=${encodeURIComponent(nextLessonSummary.id)}`;
    }
    return `/student/trials/${encodeURIComponent(trialDetail.trial.id)}/lessons/${encodeURIComponent(nextLessonSummary.id)}`;
  }, [lesson.assignmentId, nextLessonSummary, trialDetail.lessons, trialDetail.trial.id]);

  const completeMutation = useMutation({
    mutationFn: () =>
      learningRepository.completeLesson(
        trialDetail.trial.id,
        lesson.id,
        lesson.checklistItems && lesson.checklistItems.length > 0 ? checklistState : undefined,
      ),
    onSuccess: (outcome) => {
      setCompletedLocally(true);
      void queryClient.invalidateQueries({
        queryKey: learningQueryKeys.trialDetail(trialDetail.trial.id),
      });
      void queryClient.invalidateQueries({
        queryKey: learningQueryKeys.lessonDetail(trialDetail.trial.id, lesson.id),
      });
      void queryClient.invalidateQueries({ queryKey: ['student', 'learning', 'trials'] });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.achievements });
      showToast({
        tone: 'success',
        message:
          outcome.xpAdded > 0 ? `Урок завершён: +${outcome.xpAdded} XP` : 'Урок отмечен пройденным',
      });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: formatLearningError(
          error,
          'Не удалось отметить урок пройденным. Попробуйте ещё раз.',
        ),
      });
    },
  });

  const activeLightboxSrc = lightboxIndex !== null ? resolvedImages[lightboxIndex] : undefined;

  return (
    <div className="student-workspace diagnostics-page edu-subpage" data-testid="lesson-page">
      <div className="runner-top-bar">
        <div>
          <div className="trial-card-badges">
            <Badge tone="brand">{getLessonTypeLabel(lesson.type)}</Badge>
            <Badge tone="neutral">
              Урок {lesson.order} из {trialDetail.lessons.length}
            </Badge>
            <span className="trial-duration">
              <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{lesson.durationMinutes} мин</span>
            </span>
            {isCompleted && (
              <span data-testid="lesson-completed-badge">
                <Badge tone="success">Пройден</Badge>
              </span>
            )}
          </div>
          <h1>{lesson.title}</h1>
          <p className="student-page-subtitle">{trialDetail.trial.title}</p>
        </div>

        <Button variant="secondary" onClick={onBackToTrial} data-testid="lesson-back-btn">
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>К программе пробы</span>
        </Button>
      </div>

      {lesson.description && lesson.description.trim().length > 0 && (
        <Card variant="subtle" className="lesson-intro-card" data-testid="lesson-description-card">
          <span className="lesson-intro-kicker">О чём этот урок</span>
          <p>{lesson.description}</p>
        </Card>
      )}

      {resolvedImages.length > 0 && (
        <section className="diagnostics-section" aria-labelledby="lesson-gallery-heading">
          <div className="diagnostics-section-head">
            <h2 id="lesson-gallery-heading">Иллюстрации и фото ({resolvedImages.length})</h2>
          </div>
          <div className="lesson-gallery-grid" data-testid="lesson-images-gallery">
            {resolvedImages.map((src, index) => {
              const isBroken = Boolean(failedImages[index]);
              return isBroken ? (
                <div
                  key={`${src}-${index}`}
                  className="lesson-image-fallback"
                  role="status"
                  data-testid={`lesson-image-fallback-${index}`}
                >
                  <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
                  <span>Иллюстрация {index + 1} временно недоступна</span>
                </div>
              ) : (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  className="lesson-gallery-btn"
                  data-testid={`lesson-image-btn-${index}`}
                  aria-label={`Открыть фото ${index + 1} крупным планом`}
                  onClick={() => setLightboxIndex(index)}
                >
                  <img
                    src={src}
                    alt={`${lesson.title} — иллюстрация ${index + 1}`}
                    loading="lazy"
                    onError={() => setFailedImages((prev) => ({ ...prev, [index]: true }))}
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {safeVideoUrl && (
        <Card variant="subtle" className="lesson-video-card" data-testid="lesson-video-card">
          {isDirectVideoFile(safeVideoUrl) &&
          !isPlaceholderVideoUrl(safeVideoUrl) &&
          !videoFailed ? (
            <video
              className="lesson-video-player"
              controls
              src={safeVideoUrl}
              onError={() => setVideoFailed(true)}
            >
              <track kind="captions" />
            </video>
          ) : isPlaceholderVideoUrl(safeVideoUrl) ? (
            <div className="lesson-video-link-row">
              <div className="lesson-video-link-meta">
                <PlayCircle size={20} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Видеоразбор урока</strong>
                  <div className="diagnostics-date-label">
                    Видеозапись готовится к публикации — ниже доступен текстовый конспект урока.
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="lesson-video-link-row">
              <div className="lesson-video-link-meta">
                <PlayCircle size={20} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Видеоразбор урока ГУАП</strong>
                  <div className="diagnostics-date-label">
                    {videoFailed
                      ? 'Откройте видео в отдельной вкладке или изучите конспект ниже.'
                      : safeVideoUrl}
                  </div>
                </div>
              </div>
              <a
                href={safeVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-button"
                data-variant="secondary"
              >
                <span>Смотреть видео</span>
                <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          )}

          {lesson.videoTranscript && (
            <div className="lesson-transcript" data-testid="lesson-video-transcript">
              <strong>Конспект видеоразбора: </strong>
              <span>{lesson.videoTranscript}</span>
            </div>
          )}
        </Card>
      )}

      {markdownBlocks.length > 0 && (
        <Card className="lesson-markdown-card" data-testid="lesson-markdown-card">
          {markdownBlocks.map((block, index) => {
            if (block.kind === 'h1') {
              return (
                <h2 key={index} className="lesson-md-h1">
                  {renderInlineMarkdown(block.text)}
                </h2>
              );
            }
            if (block.kind === 'h2') {
              return (
                <h3 key={index} className="lesson-md-h2">
                  {renderInlineMarkdown(block.text)}
                </h3>
              );
            }
            if (block.kind === 'ul') {
              return (
                <ul key={index} className="lesson-md-list">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                  ))}
                </ul>
              );
            }
            if (block.kind === 'ol') {
              return (
                <ol key={index} className="lesson-md-list">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                  ))}
                </ol>
              );
            }
            if (block.kind === 'tip') {
              return (
                <blockquote key={index} className="lesson-md-tip">
                  {renderInlineMarkdown(block.text)}
                </blockquote>
              );
            }
            if (block.kind === 'code') {
              return (
                <pre key={index} className="lesson-md-code">
                  <code>{block.text}</code>
                </pre>
              );
            }
            return (
              <p key={index} className="lesson-md-p">
                {renderInlineMarkdown(block.text)}
              </p>
            );
          })}
        </Card>
      )}

      {renderableAttachments.length > 0 && (
        <section className="diagnostics-section" aria-labelledby="lesson-attachments-heading">
          <div className="diagnostics-section-head">
            <h2 id="lesson-attachments-heading">Дополнительные материалы и методички</h2>
          </div>
          <div className="lesson-attachments-list" data-testid="lesson-attachments-list">
            {renderableAttachments.map(({ attachment, safeHref, storedFileId }) => {
              const sizeLabel = formatAttachmentSize(attachment.sizeBytes);
              const isFileLike = attachment.kind !== 'LINK';
              const isBusy = downloadingAttachmentId === attachment.id;

              if (!safeHref && storedFileId) {
                return (
                  <button
                    key={attachment.id}
                    type="button"
                    className="lesson-attachment-link"
                    disabled={isBusy}
                    data-testid={`lesson-attachment-${attachment.id}`}
                    onClick={() => void handleDownloadStoredAttachment(attachment, storedFileId)}
                  >
                    <span className="lesson-attachment-left">
                      {renderAttachmentIcon(attachment.kind)}
                      <span className="lesson-attachment-meta">
                        <span>{attachment.name}</span>
                        {sizeLabel && <small>{sizeLabel}</small>}
                      </span>
                    </span>
                    <span className="lesson-attachment-action">
                      <span>{isBusy ? 'Загрузка…' : 'Скачать'}</span>
                      <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  </button>
                );
              }

              if (!safeHref) return null;

              return (
                <a
                  key={attachment.id}
                  href={safeHref}
                  download={isFileLike ? attachment.name : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lesson-attachment-link"
                  data-testid={`lesson-attachment-${attachment.id}`}
                >
                  <span className="lesson-attachment-left">
                    {renderAttachmentIcon(attachment.kind)}
                    <span className="lesson-attachment-meta">
                      <span>{attachment.name}</span>
                      {sizeLabel && <small>{sizeLabel}</small>}
                    </span>
                  </span>
                  <span className="lesson-attachment-action">
                    <span>{isFileLike ? 'Скачать' : 'Открыть'}</span>
                    {isFileLike ? (
                      <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {lesson.checklistItems && lesson.checklistItems.length > 0 && (
        <section className="diagnostics-section" aria-labelledby="lesson-checklist-heading">
          <div className="diagnostics-section-head">
            <h2 id="lesson-checklist-heading">Чек-лист самопроверки</h2>
          </div>
          <Card className="lesson-checklist" data-testid="lesson-checklist-card">
            {lesson.checklistItems.map((item) => (
              <label key={item.id} className="lesson-check-item">
                <input
                  type="checkbox"
                  checked={Boolean(checklistState[item.id])}
                  data-testid={`lesson-check-${item.id}`}
                  onChange={(event) =>
                    setChecklistState((prev) => ({
                      ...prev,
                      [item.id]: event.target.checked,
                    }))
                  }
                />
                <span>{item.text}</span>
              </label>
            ))}
          </Card>
        </section>
      )}

      <div className="diagnostics-hub-btn-row">
        {lesson.type !== 'ASSIGNMENT' && (
          <Button
            disabled={isCompleted || completeMutation.isPending}
            data-testid="lesson-complete-btn"
            onClick={() => completeMutation.mutate()}
          >
            <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>
              {completeMutation.isPending
                ? 'Сохраняем…'
                : isCompleted
                  ? 'Урок завершён'
                  : 'Завершить урок'}
            </span>
          </Button>
        )}

        {nextStepHref && (
          <Button
            variant={isCompleted || lesson.type === 'ASSIGNMENT' ? 'primary' : 'secondary'}
            data-testid="lesson-next-step-btn"
            onClick={() => onOpenNextHref(nextStepHref)}
          >
            {lesson.assignmentId || nextLessonSummary?.type === 'ASSIGNMENT' ? (
              <>
                <FileCheck2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Перейти к практическому заданию</span>
              </>
            ) : (
              <>
                <span>Следующий урок</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </>
            )}
          </Button>
        )}
      </div>

      <Modal
        open={lightboxIndex !== null && Boolean(activeLightboxSrc)}
        onClose={() => setLightboxIndex(null)}
        title={`Фото ${(lightboxIndex ?? 0) + 1} из ${resolvedImages.length}`}
        footer={
          resolvedImages.length > 1 ? (
            <div className="student-modal-footer-actions">
              <Button
                variant="secondary"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev === null ? 0 : (prev - 1 + resolvedImages.length) % resolvedImages.length,
                  )
                }
              >
                <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Предыдущее</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev === null ? 0 : (prev + 1) % resolvedImages.length,
                  )
                }
              >
                <span>Следующее</span>
                <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          ) : undefined
        }
      >
        {activeLightboxSrc && (
          <img
            src={activeLightboxSrc}
            alt={`${lesson.title} — крупный просмотр`}
            className="lesson-lightbox-img"
            data-testid="lesson-lightbox-image"
          />
        )}
      </Modal>
    </div>
  );
}
