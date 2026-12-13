import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  ShieldCheck,
  User,
  WifiOff,
} from 'lucide-react';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import {
  applyConsentUpdateToBundle,
  formatParentApiError,
  formatParentDate,
  type ParentConsentItem,
  type ParentConsentsBundle,
  type ParentConsentStatus,
  parentDemoData,
  parentQueryKeys,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';
import { ParentStatusText } from './ParentVisuals';
import './parent.css';

type ConsentFilter = 'ALL' | ParentConsentStatus;

function getWithdrawalConsequences(
  documentType: string,
  isCurrentEdition = true,
  hasOtherActiveSignature = false,
): {
  title: string;
  description: string;
} {
  if (!isCurrentEdition) {
    return {
      title: 'Что изменится после отзыва устаревшей редакции',
      description:
        'Архивная редакция документа перейдёт в статус «Отозвано», дата и причина сохранятся в истории и журнале аудита. Повторное подписание устаревшей редакции недоступно — при необходимости подтвердите действующую редакцию документа.',
    };
  }
  switch (documentType) {
    case 'MINOR_DATA_CONSENT':
      return {
        title: 'Что изменится после отзыва согласия представителя',
        description: hasOtherActiveSignature
          ? 'Ваша подпись перейдёт в статус «Отозвано» и сохранится в журнале аудита. Поскольку у ребёнка остаётся действующая подпись другого законного представителя, документ в сводном отчёте сохранит статус подписанного и напоминание не появится — при необходимости вы сможете подписать согласие снова.'
          : 'Документ перейдёт в статус «Отозвано», а отзыв сохранится в журнале аудита. Если у ребёнка не останется действующей подписи другого законного представителя, в сводном отчёте появится напоминание. Уже оформленные записи на профпробы и сохранённый прогресс при этом автоматически не удаляются — при необходимости вы сможете подписать согласие снова.',
      };
    case 'AI_PROCESSING_NOTICE':
      return {
        title: 'Что изменится после отзыва уведомления об ИИ-ассистенте',
        description:
          'Уведомление об использовании ИИ-ассистента «Нави» перейдёт в статус «Отозвано» с записью в журнале аудита, а в сводном отчёте появится напоминание. Сохранённые результаты диагностики, профпроб и маршрута останутся доступными, а документ можно подтвердить повторно в любой момент.',
      };
    case 'PRIVACY_POLICY':
      return {
        title: 'Что изменится после отзыва подтверждения политики данных',
        description:
          'Статус документа сменится на «Отозвано», отзыв зафиксируется в журнале аудита, а в сводном отчёте появится напоминание о неподписанной редакции. Автоматического удаления уже созданных записей и отчётов не происходит.',
      };
    case 'TERMS_OF_USE':
      return {
        title: 'Что изменится после отзыва соглашения платформы',
        description:
          'Подтверждение правил пользования перейдёт в статус «Отозвано» с записью в журнале аудита и отобразится в напоминаниях отчёта. Ранее сохранённые материалы и просмотр профиля не блокируются автоматически; согласие можно подписать повторно.',
      };
    default:
      return {
        title: 'Что изменится после отзыва документа',
        description:
          'Документ перейдёт в статус «Отозвано», дата и причина отзыва сохранятся в журнале аудита, а в сводном отчёте появится напоминание. При необходимости вы сможете подписать документ повторно.',
      };
  }
}

function getStatusMeta(status: ParentConsentStatus): {
  label: string;
  tone: 'warning' | 'success' | 'neutral';
} {
  switch (status) {
    case 'PENDING':
      return { label: 'Ожидает подписи', tone: 'warning' };
    case 'SIGNED':
      return { label: 'Подписано', tone: 'success' };
    case 'REVOKED':
      return { label: 'Отозвано', tone: 'neutral' };
  }
}

function getEmptyFilterCopy(filter: ConsentFilter): { title: string; description: string } {
  switch (filter) {
    case 'PENDING':
      return {
        title: 'Нет ожидающих согласий',
        description: 'Все актуальные согласия для подключённых профилей детей уже обработаны.',
      };
    case 'SIGNED':
      return {
        title: 'Нет подписанных согласий',
        description: 'После подтверждения разрешений подписанные документы появятся в этом списке.',
      };
    case 'REVOKED':
      return {
        title: 'Нет отозванных согласий',
        description: 'Отозванные ранее разрешения и причина отзыва будут отображаться здесь.',
      };
    case 'ALL':
      return {
        title: 'Нет оформленных согласий',
        description:
          'Когда к кабинету будет привязан профиль ребёнка, здесь появятся разрешения на участие в профпробах и сохранение прогресса.',
      };
  }
}

function formatDocumentParagraphs(raw: string): string[] {
  return raw
    .split(/\n+/)
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s*[-*•]\s+/, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .trim(),
    )
    .filter((line) => line.length > 0);
}

function ConsentsSkeleton() {
  return (
    <div aria-busy="true" className="parent-skeleton-stack">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

function DocumentBodyParagraphs({ text }: { text: string }) {
  const paragraphs = useMemo(() => formatDocumentParagraphs(text), [text]);
  return (
    <div className="parent-consent-document-text">
      {paragraphs.map((paragraph, index) => (
        <p key={`${index}-${paragraph.slice(0, 16)}`}>{paragraph}</p>
      ))}
    </div>
  );
}

export function ParentConsentsPage() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const isDemo = session?.source === 'mock';

  const [activeFilter, setActiveFilter] = useState<ConsentFilter>('ALL');
  const filterTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [previewConsent, setPreviewConsent] = useState<ParentConsentItem | null>(null);
  const [signTarget, setSignTarget] = useState<ParentConsentItem | null>(null);
  const [signChecked, setSignChecked] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<ParentConsentItem | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const consentsQuery = useQuery({
    queryKey: parentQueryKeys.consents,
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(parentDemoData.getConsents())
        : parentRepository.listConsents(signal),
    retry: false,
  });

  async function syncConsentCaches(updated: ParentConsentItem, previousId: string) {
    await queryClient.cancelQueries({ queryKey: parentQueryKeys.consents });
    queryClient.setQueryData<ParentConsentsBundle>(parentQueryKeys.consents, (prev) =>
      applyConsentUpdateToBundle(prev, updated, previousId),
    );
    void queryClient.invalidateQueries({ queryKey: parentQueryKeys.consents });
    void queryClient.invalidateQueries({ queryKey: parentQueryKeys.overviewAll });
    void queryClient.invalidateQueries({ queryKey: parentQueryKeys.moreSummary });
    void queryClient.invalidateQueries({ queryKey: parentQueryKeys.reportAll });
  }

  const signMutation = useMutation({
    mutationFn: (target: ParentConsentItem) =>
      parentRepository.signConsent({ id: target.id, subjectUserId: target.subjectUserId }, isDemo),
    onSuccess: async (updated, target) => {
      await syncConsentCaches(updated, target.id);
      setSignTarget(null);
      setSignChecked(false);
      setSignError(null);
      showToast({ tone: 'success', message: 'Согласие подписано' });
    },
    onError: (cause) => {
      const message = formatParentApiError(
        cause,
        'Не удалось подписать согласие. Попробуйте ещё раз.',
      );
      setSignError(message);
      showToast({ tone: 'error', message });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: ({ target, reason }: { target: ParentConsentItem; reason: string }) =>
      parentRepository.withdrawConsent(target.id, reason, isDemo),
    onSuccess: async (updated, { target }) => {
      await syncConsentCaches(updated, target.id);
      setWithdrawTarget(null);
      setWithdrawReason('');
      setWithdrawError(null);
      showToast({ tone: 'info', message: 'Согласие отозвано' });
    },
    onError: (cause) => {
      const message = formatParentApiError(
        cause,
        'Не удалось отозвать согласие. Попробуйте ещё раз.',
      );
      setWithdrawError(message);
      showToast({ tone: 'error', message });
    },
  });

  function openSignModal(consent: ParentConsentItem) {
    setSignTarget(consent);
    setSignChecked(false);
    setSignError(null);
  }

  function closeSignModal() {
    if (signMutation.isPending) return;
    setSignTarget(null);
    setSignChecked(false);
    setSignError(null);
  }

  function openWithdrawModal(consent: ParentConsentItem) {
    setWithdrawTarget(consent);
    setWithdrawReason('');
    setWithdrawError(null);
  }

  function closeWithdrawModal() {
    if (withdrawMutation.isPending) return;
    setWithdrawTarget(null);
    setWithdrawReason('');
    setWithdrawError(null);
  }

  const bundle = consentsQuery.data ?? null;
  const consents = bundle?.consents ?? [];
  const counts = bundle?.counts ?? {
    all: 0,
    pending: 0,
    signed: 0,
    revoked: 0,
  };

  const filteredConsents = useMemo(() => {
    if (activeFilter === 'ALL') return consents;
    return consents.filter((item) => item.status === activeFilter);
  }, [activeFilter, consents]);

  const filterTabs: ReadonlyArray<{
    value: ConsentFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все', count: counts.all },
    { value: 'PENDING', label: 'Ожидают', count: counts.pending },
    { value: 'SIGNED', label: 'Подписаны', count: counts.signed },
    { value: 'REVOKED', label: 'Отозваны', count: counts.revoked },
  ];

  function handleFilterKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % filterTabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + filterTabs.length) % filterTabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = filterTabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = filterTabs[nextIndex];
    if (!nextTab) return;
    setActiveFilter(nextTab.value);
    filterTabRefs.current[nextIndex]?.focus();
  }

  const emptyCopy = getEmptyFilterCopy(activeFilter);
  const hasOtherActiveSignature =
    withdrawTarget !== null &&
    withdrawTarget.documentType === 'MINOR_DATA_CONSENT' &&
    consents.some(
      (item) =>
        item.id !== withdrawTarget.id &&
        item.documentId === withdrawTarget.documentId &&
        item.subjectUserId === withdrawTarget.subjectUserId &&
        item.status === 'SIGNED',
    );
  const withdrawConsequences = withdrawTarget
    ? getWithdrawalConsequences(
        withdrawTarget.documentType,
        withdrawTarget.isCurrentEdition,
        hasOtherActiveSignature,
      )
    : null;

  return (
    <div className="parent-workspace parent-consents-page">
      <header className="parent-page-head">
        <div>
          <span className="parent-masthead-kicker">
            Разрешения родителя · Кабинет сопровождения
          </span>
          <h1>Согласия родителей</h1>
          <p className="parent-consents-subtitle">
            Управляйте разрешениями на участие ребёнка в профпробах, сохранение портфолио и
            персональные рекомендации по специальностям.
          </p>
        </div>
      </header>

      {isOffline && (
        <div className="parent-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные данные</span>
        </div>
      )}

      {consentsQuery.isPending ? (
        <ConsentsSkeleton />
      ) : consentsQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить реестр согласий"
            description={formatParentApiError(
              consentsQuery.error,
              'Проверьте подключение к серверу и повторите попытку.',
            )}
            onRetry={() => void consentsQuery.refetch()}
          />
        </Card>
      ) : (
        <>
          <div className="parent-consents-toolbar">
            <div className="parent-consents-filters" role="tablist" aria-label="Фильтр по статусу">
              {filterTabs.map((tab, index) => {
                const selected = activeFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    ref={(el) => {
                      filterTabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    className="parent-consents-filter-tab"
                    data-active={selected ? 'true' : undefined}
                    onClick={() => setActiveFilter(tab.value)}
                    onKeyDown={(event) => handleFilterKeyDown(event, index)}
                  >
                    <span>{tab.label}</span>
                    <span className="parent-consents-filter-count">({tab.count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredConsents.length === 0 ? (
            <Card>
              <EmptyState
                title={emptyCopy.title}
                description={emptyCopy.description}
                action={
                  activeFilter !== 'ALL' && counts.all > 0 ? (
                    <Button variant="secondary" onClick={() => setActiveFilter('ALL')}>
                      Показать все согласия
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <ul className="parent-consents-list">
              {filteredConsents.map((consent) => {
                const statusMeta = getStatusMeta(consent.status);
                return (
                  <li key={consent.id} className="parent-consent-card" data-status={consent.status}>
                    <div className="parent-consent-top">
                      <div className="parent-consent-meta-row">
                        <span className="parent-consent-child">
                          <User size={14} strokeWidth={1.7} aria-hidden="true" />
                          <span>{consent.subjectName}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="parent-mono parent-consent-version">
                          Ред. {consent.documentVersion}
                        </span>
                        {consent.isRequired && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="parent-consent-required">Обязательное</span>
                          </>
                        )}
                      </div>

                      <ParentStatusText tone={statusMeta.tone}>{statusMeta.label}</ParentStatusText>
                    </div>

                    <div className="parent-consent-body">
                      <h2>{consent.friendlyTitle}</h2>
                      <p className="parent-consent-purpose">{consent.purpose}</p>
                    </div>

                    <div className="parent-consent-footer">
                      <div className="parent-consent-dates">
                        {consent.status === 'SIGNED' && consent.signedAt && (
                          <span className="parent-step-meta">
                            <Calendar size={14} strokeWidth={1.65} aria-hidden="true" />
                            <span>Подписано {formatParentDate(consent.signedAt)}</span>
                          </span>
                        )}
                        {consent.status === 'REVOKED' && (
                          <div className="parent-consent-revoked-meta">
                            {consent.revokedAt && (
                              <span className="parent-step-meta">
                                <Calendar size={14} strokeWidth={1.65} aria-hidden="true" />
                                <span>Отозвано {formatParentDate(consent.revokedAt)}</span>
                              </span>
                            )}
                            {consent.withdrawalReason && (
                              <p className="parent-consent-reason">
                                Причина: {consent.withdrawalReason}
                              </p>
                            )}
                          </div>
                        )}
                        {consent.status === 'PENDING' && (
                          <span className="parent-step-meta">
                            <ShieldCheck size={14} strokeWidth={1.65} aria-hidden="true" />
                            <span>Требуется подтверждение родителя</span>
                          </span>
                        )}
                      </div>

                      <div className="parent-consent-actions">
                        <Button variant="quiet" onClick={() => setPreviewConsent(consent)}>
                          <FileText size={15} strokeWidth={1.7} aria-hidden="true" />
                          <span>Текст документа</span>
                        </Button>

                        {!consent.isOwnConsent && (
                          <span className="parent-step-meta">Оформлено другим представителем</span>
                        )}

                        {consent.canSign && consent.status === 'PENDING' && (
                          <Button variant="primary" onClick={() => openSignModal(consent)}>
                            <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            <span>Подписать</span>
                          </Button>
                        )}

                        {consent.canSign && consent.status === 'REVOKED' && (
                          <Button variant="secondary" onClick={() => openSignModal(consent)}>
                            <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            <span>Подписать снова</span>
                          </Button>
                        )}

                        {!consent.isCurrentEdition && (
                          <span className="parent-step-meta">
                            Устаревшая редакция (архив) — подписание недоступно
                          </span>
                        )}

                        {consent.isCurrentEdition &&
                          consent.isOwnConsent &&
                          consent.status === 'REVOKED' &&
                          !consent.canSign && (
                            <span className="parent-step-meta">
                              Связь с профилем отключена — повторная подпись недоступна
                            </span>
                          )}

                        {consent.canWithdraw && consent.status === 'SIGNED' && (
                          <Button
                            variant="secondary"
                            className="parent-consent-withdraw-trigger"
                            onClick={() => openWithdrawModal(consent)}
                          >
                            <span>Отозвать</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Modal
        open={previewConsent !== null}
        onClose={() => setPreviewConsent(null)}
        title={previewConsent?.friendlyTitle ?? 'Текст документа'}
        footer={
          <Button variant="secondary" onClick={() => setPreviewConsent(null)}>
            Закрыть
          </Button>
        }
      >
        {previewConsent && (
          <div className="parent-consent-modal-body">
            <div className="parent-step-meta">
              <span>Профиль: {previewConsent.subjectName}</span>
              <span aria-hidden="true">·</span>
              <span className="parent-mono">Версия {previewConsent.documentVersion}</span>
              {previewConsent.isRequired && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="parent-consent-required">Обязательное</span>
                </>
              )}
            </div>
            <p className="parent-consent-modal-purpose">{previewConsent.purpose}</p>
            <div className="parent-hairline" />
            <DocumentBodyParagraphs text={previewConsent.documentBody} />
          </div>
        )}
      </Modal>

      <Modal
        open={signTarget !== null}
        onClose={closeSignModal}
        title={signTarget?.friendlyTitle ?? 'Подписание согласия'}
        footer={
          <div className="parent-modal-actions">
            <Button variant="secondary" disabled={signMutation.isPending} onClick={closeSignModal}>
              Отмена
            </Button>
            <Button
              variant="primary"
              disabled={!signChecked || signMutation.isPending}
              onClick={() => {
                if (signTarget && signChecked) {
                  setSignError(null);
                  signMutation.mutate(signTarget);
                }
              }}
            >
              {signMutation.isPending ? 'Подписание…' : 'Подписать согласие'}
            </Button>
          </div>
        }
      >
        {signTarget && (
          <div className="parent-consent-modal-body">
            <div className="parent-step-meta">
              <span>Профиль: {signTarget.subjectName}</span>
              <span aria-hidden="true">·</span>
              <span className="parent-mono">Версия {signTarget.documentVersion}</span>
              {signTarget.isRequired && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="parent-consent-required">Обязательное</span>
                </>
              )}
            </div>
            <p className="parent-consent-modal-purpose">{signTarget.purpose}</p>
            <div className="parent-hairline" />
            <DocumentBodyParagraphs text={signTarget.documentBody} />

            <label className="parent-consent-checkbox" htmlFor="consent-sign-checkbox">
              <input
                id="consent-sign-checkbox"
                type="checkbox"
                checked={signChecked}
                disabled={signMutation.isPending}
                onChange={(event) => setSignChecked(event.target.checked)}
              />
              <span>
                Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя
              </span>
            </label>

            {signError && (
              <p className="parent-consent-modal-error" role="alert">
                {signError}
              </p>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={withdrawTarget !== null}
        onClose={closeWithdrawModal}
        title="Отозвать согласие?"
        footer={
          <div className="parent-modal-actions">
            <Button
              variant="secondary"
              disabled={withdrawMutation.isPending}
              onClick={closeWithdrawModal}
            >
              Отмена
            </Button>
            <Button
              variant="danger"
              disabled={withdrawMutation.isPending}
              onClick={() => {
                if (withdrawTarget) {
                  setWithdrawError(null);
                  withdrawMutation.mutate({ target: withdrawTarget, reason: withdrawReason });
                }
              }}
            >
              {withdrawMutation.isPending ? 'Отзыв…' : 'Отозвать согласие'}
            </Button>
          </div>
        }
      >
        {withdrawTarget && (
          <div className="parent-consent-modal-body">
            <div className="parent-step-meta">
              <span>Профиль: {withdrawTarget.subjectName}</span>
              <span aria-hidden="true">·</span>
              <span>{withdrawTarget.friendlyTitle}</span>
            </div>

            {withdrawConsequences && (
              <div className="parent-consent-warning-callout" role="note">
                <AlertTriangle
                  size={18}
                  strokeWidth={1.75}
                  className="parent-consent-warning-icon"
                  aria-hidden="true"
                />
                <div className="parent-consent-warning-copy">
                  <strong>{withdrawConsequences.title}</strong>
                  <p>{withdrawConsequences.description}</p>
                </div>
              </div>
            )}

            <div className="parent-consent-field">
              <label htmlFor="consent-withdraw-reason">Причина отзыва (необязательно)</label>
              <textarea
                id="consent-withdraw-reason"
                className="parent-consent-textarea"
                rows={3}
                maxLength={500}
                placeholder="Например: временно приостанавливаем участие в профпробах"
                value={withdrawReason}
                disabled={withdrawMutation.isPending}
                onChange={(event) => setWithdrawReason(event.target.value)}
              />
            </div>

            {withdrawError && (
              <p className="parent-consent-modal-error" role="alert">
                {withdrawError}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
