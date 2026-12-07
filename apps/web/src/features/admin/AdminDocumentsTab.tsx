import { ApiError } from '@career-nav/api-contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Info,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { type FormEvent, useId, useMemo, useState } from 'react';
import {
  ADMIN_LEGAL_DOCUMENT_TYPE_LABELS,
  type AdminDashboard,
  type AdminLegalDocumentItem,
  type AdminLegalDocumentsList,
  type AdminLegalDocumentType,
  type PublishLegalVersionInput,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
  hasProhibitedLegalJargon,
  sanitizeLegalCopy,
} from '@/services/adminRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, Drawer, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';

type DocumentStatusFilter = 'ALL' | 'ACTIVE' | 'ARCHIVED';
type DocumentTypeFilter = 'ALL' | AdminLegalDocumentType;

const DOCUMENT_TYPE_OPTIONS: ReadonlyArray<{ value: AdminLegalDocumentType; label: string }> = [
  { value: 'PRIVACY_POLICY', label: ADMIN_LEGAL_DOCUMENT_TYPE_LABELS.PRIVACY_POLICY },
  { value: 'TERMS_OF_USE', label: ADMIN_LEGAL_DOCUMENT_TYPE_LABELS.TERMS_OF_USE },
  { value: 'MINOR_DATA_CONSENT', label: ADMIN_LEGAL_DOCUMENT_TYPE_LABELS.MINOR_DATA_CONSENT },
  { value: 'AI_PROCESSING_NOTICE', label: ADMIN_LEGAL_DOCUMENT_TYPE_LABELS.AI_PROCESSING_NOTICE },
];

type CleanDocumentBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] };

function formatVersionPill(version: string): string {
  const trimmed = version.trim();
  if (!trimmed) return 'v1.0';
  return /^v/i.test(trimmed) ? trimmed : `v${trimmed}`;
}

function formatDateRu(iso: string | null | undefined): string {
  if (!iso) return 'Не указана';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Не указана';
  return parsed.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeRu(iso: string | null | undefined): string {
  if (!iso) return 'Не указана';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Не указана';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|\s)\*([^*]+)\*(?=\s|[.,;:!?]|$)/g, '$1$2')
    .replace(/(^|\s)_([^_]+)_(?=\s|[.,;:!?]|$)/g, '$1$2')
    .replace(/^>\s*/g, '')
    .trim();
}

function parseCleanDocumentBlocks(rawMarkdown: string): CleanDocumentBlock[] {
  const sanitized = sanitizeLegalCopy(rawMarkdown);
  if (!sanitized) return [];

  const lines = sanitized.split(/\r?\n/);
  const blocks: CleanDocumentBlock[] = [];
  let paragraphLines: string[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  function flushParagraph() {
    if (paragraphLines.length === 0) return;
    const text = stripInlineMarkdown(paragraphLines.join(' '));
    if (text) {
      blocks.push({ kind: 'paragraph', text });
    }
    paragraphLines = [];
  }

  function flushList() {
    if (listItems.length === 0) return;
    blocks.push({ kind: 'list', ordered: listOrdered, items: [...listItems] });
    listItems = [];
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = /^#{1,6}\s+(.+)$/.exec(trimmed);
    if (headingMatch?.[1]) {
      flushParagraph();
      flushList();
      const text = stripInlineMarkdown(headingMatch[1].replace(/#+\s*$/, '').trim());
      if (text) {
        blocks.push({ kind: 'heading', text });
      }
      continue;
    }

    const unorderedMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (unorderedMatch?.[1]) {
      flushParagraph();
      if (listItems.length > 0 && listOrdered) {
        flushList();
      }
      listOrdered = false;
      const itemText = stripInlineMarkdown(unorderedMatch[1]);
      if (itemText) listItems.push(itemText);
      continue;
    }

    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (orderedMatch?.[1]) {
      flushParagraph();
      if (listItems.length > 0 && !listOrdered) {
        flushList();
      }
      listOrdered = true;
      const itemText = stripInlineMarkdown(orderedMatch[1]);
      if (itemText) listItems.push(itemText);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushList();

  return blocks;
}

function extractMutationError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message.trim()) {
    return sanitizeLegalCopy(error.message) || fallback;
  }
  if (error instanceof Error && error.message.trim()) {
    return sanitizeLegalCopy(error.message) || fallback;
  }
  return fallback;
}

function sanitizeDocumentForDisplay(doc: AdminLegalDocumentItem): AdminLegalDocumentItem {
  const defaultLabel = ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[doc.type];
  const cleanedTitle = sanitizeLegalCopy(doc.title);
  const cleanedLabel = doc.friendlyTypeLabel ? sanitizeLegalCopy(doc.friendlyTypeLabel) : '';
  const cleanedContent = sanitizeLegalCopy(doc.contentMarkdown);

  return {
    ...doc,
    title: cleanedTitle || defaultLabel,
    friendlyTypeLabel: cleanedLabel || defaultLabel,
    contentMarkdown:
      cleanedContent || 'Актуальная редакция документа платформы «Карьерный навигатор ГУАП».',
  };
}

function DocumentsSkeleton() {
  return (
    <Card>
      <div aria-busy="true" className="admin-skeleton-stack">
        <Skeleton variant="line" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </Card>
  );
}

interface PublishFormState {
  type: AdminLegalDocumentType;
  version: string;
  title: string;
  contentMarkdown: string;
}

const INITIAL_PUBLISH_FORM: PublishFormState = {
  type: 'PRIVACY_POLICY',
  version: '',
  title: '',
  contentMarkdown: '',
};

export function AdminDocumentsTab() {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const typeFilterSelectId = useId();
  const publishTypeId = useId();
  const publishVersionId = useId();
  const publishTitleId = useId();
  const publishBodyId = useId();

  const isDemo = session?.source === 'mock';

  const [statusFilter, setStatusFilter] = useState<DocumentStatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<DocumentTypeFilter>('ALL');
  const [previewDoc, setPreviewDoc] = useState<AdminLegalDocumentItem | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [formState, setFormState] = useState<PublishFormState>(INITIAL_PUBLISH_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const docsQuery = useQuery({
    queryKey: adminQueryKeys.legalDocuments,
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.listLegalDocuments())
        : adminRepository.listLegalDocuments(signal),
    retry: false,
  });

  const documents = useMemo(
    () => (docsQuery.data?.items ?? []).map(sanitizeDocumentForDisplay),
    [docsQuery.data?.items],
  );

  const counts = useMemo(() => {
    let activeCount = 0;
    for (const doc of documents) {
      if (doc.isCurrent) activeCount += 1;
    }
    return {
      total: documents.length,
      activeCount,
      archivedCount: documents.length - activeCount,
    };
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      if (statusFilter === 'ACTIVE' && !doc.isCurrent) return false;
      if (statusFilter === 'ARCHIVED' && doc.isCurrent) return false;
      if (typeFilter !== 'ALL' && doc.type !== typeFilter) return false;
      return true;
    });
  }, [documents, statusFilter, typeFilter]);

  const currentVersionForSelectedType = useMemo(() => {
    const match = documents.find((doc) => doc.type === formState.type && doc.isCurrent);
    return match ? formatVersionPill(match.version) : null;
  }, [documents, formState.type]);

  const hasFormJargonWarning =
    hasProhibitedLegalJargon(formState.title) ||
    hasProhibitedLegalJargon(formState.contentMarkdown);

  const publishMutation = useMutation({
    mutationFn: (dto: PublishLegalVersionInput) => adminRepository.publishLegalVersion(dto, isDemo),
    onSuccess: (publishedRaw) => {
      const published = sanitizeDocumentForDisplay({
        ...publishedRaw,
        isCurrent: true,
      });

      queryClient.setQueryData<AdminLegalDocumentsList>(adminQueryKeys.legalDocuments, (old) => {
        const existingItems = old?.items ?? [];
        const updatedPrevious = existingItems
          .filter((item) => item.id !== published.id)
          .map((item) =>
            item.type === published.type && item.isCurrent ? { ...item, isCurrent: false } : item,
          );
        const nextItems = [published, ...updatedPrevious];
        const activeCount = nextItems.filter((item) => item.isCurrent).length;
        return {
          items: nextItems,
          total: nextItems.length,
          activeCount,
          archivedCount: nextItems.length - activeCount,
        };
      });

      queryClient.setQueryData<AdminDashboard>(adminQueryKeys.dashboard, (oldDashboard) => {
        if (!oldDashboard) return oldDashboard;
        const cachedList = queryClient.getQueryData<AdminLegalDocumentsList>(
          adminQueryKeys.legalDocuments,
        );
        return {
          ...oldDashboard,
          content: {
            ...oldDashboard.content,
            activeLegalDocumentsCount:
              cachedList?.activeCount ?? oldDashboard.content.activeLegalDocumentsCount,
          },
        };
      });

      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.legalDocuments });
      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard });

      if (statusFilter === 'ARCHIVED') {
        setStatusFilter('ALL');
      }
      if (typeFilter !== 'ALL' && typeFilter !== published.type) {
        setTypeFilter('ALL');
      }

      setPublishOpen(false);
      setFormState(INITIAL_PUBLISH_FORM);
      setFormError(null);
      showToast({ tone: 'success', message: 'Новая редакция документа опубликована' });
    },
    onError: (error) => {
      const message = extractMutationError(
        error,
        'Не удалось опубликовать новую редакцию документа. Попробуйте ещё раз',
      );
      setFormError(message);
      showToast({ tone: 'error', message });
    },
  });

  function openPublishModal(defaultType: AdminLegalDocumentType = 'PRIVACY_POLICY') {
    setFormError(null);
    setFormState({
      type: defaultType,
      version: '',
      title: '',
      contentMarkdown: '',
    });
    setPublishOpen(true);
  }

  function closePublishModal() {
    if (publishMutation.isPending) return;
    setPublishOpen(false);
    setFormError(null);
  }

  function handlePublishSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (publishMutation.isPending) return;

    const trimmedVersion = formState.version.trim();
    const cleanedTitle = sanitizeLegalCopy(formState.title);
    const cleanedBody = sanitizeLegalCopy(formState.contentMarkdown);

    if (!trimmedVersion) {
      setFormError('Укажите номер новой версии документа (например, 2.1).');
      return;
    }
    if (trimmedVersion.length > 32) {
      setFormError('Номер версии не должен превышать 32 символа.');
      return;
    }
    if (cleanedTitle.length < 2) {
      setFormError(
        'Укажите понятное название документа для школьников и родителей (минимум 2 символа).',
      );
      return;
    }
    if (cleanedBody.length < 10) {
      setFormError('Текст документа должен содержать минимум 10 символов.');
      return;
    }

    setFormError(null);
    publishMutation.mutate({
      type: formState.type,
      version: trimmedVersion,
      title: cleanedTitle,
      contentMarkdown: cleanedBody,
    });
  }

  function handleResetFilters() {
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  }

  const hasActiveFilters = statusFilter !== 'ALL' || typeFilter !== 'ALL';

  const statusFilterOptions: ReadonlyArray<{
    value: DocumentStatusFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все', count: counts.total },
    { value: 'ACTIVE', label: 'Актуальные', count: counts.activeCount },
    { value: 'ARCHIVED', label: 'Архивные', count: counts.archivedCount },
  ];

  const previewBlocks = useMemo(
    () => (previewDoc ? parseCleanDocumentBlocks(previewDoc.contentMarkdown) : []),
    [previewDoc],
  );

  return (
    <section className="admin-users-section" aria-label="Документы и согласия">
      <div className="admin-users-subheader">
        <div className="admin-users-subheader-copy">
          <h2 className="admin-users-heading">Документы и согласия</h2>
          <p className="admin-section-subtitle">
            Актуальные и архивные редакции правил платформы, согласий родителей и уведомлений
          </p>
        </div>

        <div className="admin-content-actions">
          <Button
            variant="secondary"
            disabled={docsQuery.isFetching}
            onClick={() => void docsQuery.refetch()}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{docsQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
          </Button>
          <Button variant="primary" onClick={() => openPublishModal()}>
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Опубликовать новую редакцию</span>
          </Button>
        </div>
      </div>

      <div className="admin-content-controls">
        <div className="admin-toolbar">
          <div
            className="admin-status-filters"
            role="group"
            aria-label="Фильтр документов по статусу"
          >
            {statusFilterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className="admin-status-filter-btn"
                aria-pressed={statusFilter === option.value}
                onClick={() => setStatusFilter(option.value)}
              >
                <span>{option.label}</span>
                <span className="admin-status-filter-count">{option.count}</span>
              </button>
            ))}
          </div>

          <div className="admin-select-group">
            <label className="admin-select-label" htmlFor={typeFilterSelectId}>
              <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Тип документа</span>
            </label>
            <select
              id={typeFilterSelectId}
              className="admin-select"
              aria-label="Фильтр по типу документа"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.currentTarget.value as DocumentTypeFilter)}
            >
              <option value="ALL">Все типы документов</option>
              {DOCUMENT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {docsQuery.isPending ? (
        <DocumentsSkeleton />
      ) : docsQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить реестр документов"
            description="Проверьте подключение к серверу и повторите попытку"
            onRetry={() => void docsQuery.refetch()}
          />
        </Card>
      ) : filteredDocuments.length === 0 ? (
        <Card>
          <EmptyState
            title="Документы не найдены"
            description={
              hasActiveFilters
                ? 'По выбранному статусу и типу документа нет подходящих редакций.'
                : 'В реестре пока нет опубликованных документов. Опубликуйте первую редакцию.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              ) : (
                <Button variant="primary" onClick={() => openPublishModal()}>
                  Опубликовать новую редакцию
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="admin-orgs-table-surface">
          <table
            className="admin-orgs-table admin-documents-table"
            aria-label="Реестр документов и согласий"
          >
            <thead>
              <tr>
                <th scope="col">Документ</th>
                <th scope="col">Версия</th>
                <th scope="col">Статус</th>
                <th scope="col">Подписания</th>
                <th scope="col">Дата вступления</th>
                <th scope="col" className="admin-col-actions">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredDocuments.map((doc) => {
                const versionLabel = formatVersionPill(doc.version);
                const typeLabel =
                  doc.friendlyTypeLabel || ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[doc.type];
                return (
                  <tr
                    key={doc.id}
                    className="admin-orgs-row admin-document-row"
                    onClick={() => setPreviewDoc(doc)}
                  >
                    <td className="admin-org-cell-primary admin-doc-title-cell">
                      <div className="admin-question-identity">
                        <strong className="admin-doc-title">{doc.title}</strong>
                        <span className="admin-question-type-tag">{typeLabel}</span>
                      </div>
                    </td>
                    <td data-label="Версия" className="admin-doc-version-cell">
                      <span className="admin-doc-version-pill admin-mono">{versionLabel}</span>
                    </td>
                    <td data-label="Статус">
                      <span
                        className="admin-role-pill"
                        data-tone={doc.isCurrent ? 'success' : 'neutral'}
                      >
                        {doc.isCurrent ? 'Актуальная' : 'Архив'}
                      </span>
                    </td>
                    <td data-label="Подписания">
                      <span className="admin-doc-signatures">
                        Подписаний: {doc.signaturesCount}
                      </span>
                    </td>
                    <td data-label="Дата вступления" className="admin-doc-date-cell">
                      <span className="admin-doc-date">{formatDateRu(doc.effectiveFrom)}</span>
                    </td>
                    <td className="admin-org-cell-actions">
                      <div className="admin-org-actions">
                        <Button
                          variant="secondary"
                          className="admin-org-action-btn"
                          aria-label={`Открыть текст документа ${doc.title} ${versionLabel}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setPreviewDoc(doc);
                          }}
                        >
                          <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Открыть текст</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc ? previewDoc.title : 'Просмотр документа'}
        footer={
          previewDoc ? (
            <div className="admin-drawer-footer-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  const docType = previewDoc.type;
                  setPreviewDoc(null);
                  openPublishModal(docType);
                }}
              >
                <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Новая редакция</span>
              </Button>
              <Button variant="primary" onClick={() => setPreviewDoc(null)}>
                Закрыть
              </Button>
            </div>
          ) : undefined
        }
      >
        {previewDoc && (
          <div className="admin-drawer-content">
            <div className="admin-drawer-status-bar">
              <div className="admin-drawer-badges">
                <span className="admin-doc-version-pill admin-mono">
                  {formatVersionPill(previewDoc.version)}
                </span>
                <span
                  className="admin-role-pill"
                  data-tone={previewDoc.isCurrent ? 'success' : 'neutral'}
                >
                  {previewDoc.isCurrent ? 'Актуальная' : 'Архив'}
                </span>
              </div>
              <span className="admin-drawer-meta-date">
                {previewDoc.friendlyTypeLabel || ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[previewDoc.type]}
              </span>
            </div>

            <dl className="admin-drawer-dl">
              <div className="admin-drawer-dl-row">
                <dt className="admin-drawer-dt-icon">
                  <Users size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Согласия участников</span>
                </dt>
                <dd>Подписаний: {previewDoc.signaturesCount}</dd>
              </div>
              <div className="admin-drawer-dl-row">
                <dt className="admin-drawer-dt-icon">
                  <Calendar size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Дата вступления в силу</span>
                </dt>
                <dd>{formatDateRu(previewDoc.effectiveFrom)}</dd>
              </div>
              {previewDoc.publishedAt && (
                <div className="admin-drawer-dl-row">
                  <dt className="admin-drawer-dt-icon">
                    <FileCheck2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Дата публикации</span>
                  </dt>
                  <dd>{formatDateTimeRu(previewDoc.publishedAt)}</dd>
                </div>
              )}
            </dl>

            <div className="admin-drawer-section">
              <h3 className="admin-drawer-dt-icon">
                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Текст документа</span>
              </h3>
              <div className="admin-doc-preview-body" aria-label="Содержимое документа">
                {previewBlocks.length === 0 ? (
                  <p className="admin-doc-preview-paragraph">Текст документа не заполнен.</p>
                ) : (
                  previewBlocks.map((block, index) => {
                    if (block.kind === 'heading') {
                      return (
                        <h4 key={index} className="admin-doc-preview-heading">
                          {block.text}
                        </h4>
                      );
                    }
                    if (block.kind === 'list') {
                      const ListTag = block.ordered ? 'ol' : 'ul';
                      return (
                        <ListTag key={index} className="admin-doc-preview-list">
                          {block.items.map((item, itemIdx) => (
                            <li key={itemIdx}>{item}</li>
                          ))}
                        </ListTag>
                      );
                    }
                    return (
                      <p key={index} className="admin-doc-preview-paragraph">
                        {block.text}
                      </p>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={publishOpen} onClose={closePublishModal} title="Опубликовать новую редакцию">
        <form className="admin-modal-form" onSubmit={handlePublishSubmit} noValidate>
          <p className="admin-modal-hint">
            Новая редакция сразу станет актуальной для выбранного типа документа, а предыдущая
            актуальная версия будет перенесена в архив. Публикация фиксируется в журнале аудита.
          </p>

          {formError && (
            <div className="admin-drawer-alert" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Проверьте заполнение формы</strong>
                <p>{formError}</p>
              </div>
            </div>
          )}

          {hasFormJargonWarning && (
            <div className="admin-doc-warning-note" role="status">
              <Info size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Понятный язык для участников</strong>
                <p>
                  Избегайте ссылок на номера законов и статей — используйте ясные формулировки для
                  школьников и родителей. Технические юридические коды будут автоматически очищены
                  при публикации.
                </p>
              </div>
            </div>
          )}

          <div className="admin-form-grid-2">
            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={publishTypeId}>
                Тип документа
              </label>
              <select
                id={publishTypeId}
                className="admin-select admin-select-full"
                value={formState.type}
                disabled={publishMutation.isPending}
                onChange={(event) => {
                  const nextType = event.currentTarget.value as AdminLegalDocumentType;
                  setFormState((prev) => ({ ...prev, type: nextType }));
                  if (formError) setFormError(null);
                }}
              >
                {DOCUMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-modal-field">
              <div className="admin-modal-label-row">
                <label className="admin-modal-label" htmlFor={publishVersionId}>
                  Версия
                </label>
                <span className="admin-modal-required-hint">
                  {currentVersionForSelectedType
                    ? `Текущая: ${currentVersionForSelectedType}`
                    : 'Обязательно'}
                </span>
              </div>
              <input
                id={publishVersionId}
                type="text"
                className="admin-text-input admin-mono"
                placeholder="2.1"
                maxLength={32}
                value={formState.version}
                aria-invalid={Boolean(formError && !formState.version.trim())}
                disabled={publishMutation.isPending}
                onChange={(event) => {
                  const nextValue = event.currentTarget.value;
                  setFormState((prev) => ({ ...prev, version: nextValue }));
                  if (formError) setFormError(null);
                }}
              />
            </div>
          </div>

          <div className="admin-modal-field">
            <div className="admin-modal-label-row">
              <label className="admin-modal-label" htmlFor={publishTitleId}>
                Название документа
              </label>
              <span className="admin-modal-required-hint">Обязательно</span>
            </div>
            <input
              id={publishTitleId}
              type="text"
              className="admin-text-input"
              placeholder={ADMIN_LEGAL_DOCUMENT_TYPE_LABELS[formState.type]}
              maxLength={255}
              value={formState.title}
              aria-invalid={Boolean(formError && sanitizeLegalCopy(formState.title).length < 2)}
              disabled={publishMutation.isPending}
              onChange={(event) => {
                const nextValue = event.currentTarget.value;
                setFormState((prev) => ({ ...prev, title: nextValue }));
                if (formError) setFormError(null);
              }}
            />
          </div>

          <div className="admin-modal-field">
            <div className="admin-modal-label-row">
              <label className="admin-modal-label" htmlFor={publishBodyId}>
                Текст документа
              </label>
              <span className="admin-modal-required-hint">Минимум 10 символов</span>
            </div>
            <textarea
              id={publishBodyId}
              className="admin-modal-textarea admin-doc-body-textarea"
              placeholder="Опишите правила работы сервиса понятным языком для школьников, родителей и партнёров…"
              value={formState.contentMarkdown}
              aria-invalid={Boolean(
                formError && sanitizeLegalCopy(formState.contentMarkdown).length < 10,
              )}
              disabled={publishMutation.isPending}
              onChange={(event) => {
                const nextValue = event.currentTarget.value;
                setFormState((prev) => ({ ...prev, contentMarkdown: nextValue }));
                if (formError) setFormError(null);
              }}
            />
            <div className="admin-modal-field-footer">
              <p className="admin-modal-field-hint">
                Абзацы разделяйте пустой строкой — в карточке просмотра текст отображается чисто,
                без служебной разметки.
              </p>
              <span className="admin-modal-char-count">
                {formState.contentMarkdown.trim().length} симв.
              </span>
            </div>
          </div>

          <div className="admin-modal-actions">
            <Button
              variant="secondary"
              disabled={publishMutation.isPending}
              onClick={closePublishModal}
            >
              Отмена
            </Button>
            <Button type="submit" variant="primary" disabled={publishMutation.isPending}>
              <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {publishMutation.isPending ? 'Публикация…' : 'Опубликовать новую редакцию'}
              </span>
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
