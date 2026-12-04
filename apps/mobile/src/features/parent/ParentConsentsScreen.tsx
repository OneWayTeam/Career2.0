import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { FileText, ShieldCheck, UserPlus } from 'lucide-react-native';
import type { ChildLink, Consent } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  Divider,
  EmptyState,
  Input,
  ModalDialog,
  Screen,
  Switch,
  Text,
  type BadgeTone,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  CONSENT_DOCUMENT_META,
  LinkChildSheet,
  OfflineBanner,
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  useAsyncResource,
  useSafeToast,
} from './support';

interface ConsentsBundle {
  consents: Consent[];
  children: ChildLink[];
}

function resolveConsentStatusBadge(status: Consent['status']): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'SIGNED':
      return { label: 'Подписано', tone: 'success' };
    case 'PENDING':
      return { label: 'Ожидает подписи', tone: 'warning' };
    case 'WITHDRAWN':
      return { label: 'Отозвано', tone: 'error' };
  }
}

export function ParentConsentsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();

  const [mutatingConsentId, setMutatingConsentId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Consent | null>(null);
  const [revokeReason, setRevokeReason] = useState<string>('');
  const [detailConsent, setDetailConsent] = useState<Consent | null>(null);
  const [linkSheetOpen, setLinkSheetOpen] = useState<boolean>(false);

  const loadConsents = useCallback(async (): Promise<ConsentsBundle> => {
    const [consents, children] = await Promise.all([
      repositories.parent.listConsents(),
      repositories.parent.listChildren(),
    ]);
    return { consents, children };
  }, []);

  const resource = useAsyncResource<ConsentsBundle>(loadConsents);
  const consents = resource.data?.consents ?? [];
  const children = resource.data?.children ?? [];

  const childNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const child of children) {
      map.set(child.studentId, child.studentName);
    }
    return map;
  }, [children]);

  const applyUpdatedConsent = useCallback(
    (updated: Consent) => {
      if (!resource.data) {
        return;
      }
      resource.setData({
        ...resource.data,
        consents: resource.data.consents.map((item) => (item.id === updated.id ? updated : item)),
      });
    },
    [resource],
  );

  const handleSignConsent = useCallback(
    async (consent: Consent) => {
      setMutatingConsentId(consent.id);
      try {
        const updated = await repositories.parent.signConsent(consent.id);
        applyUpdatedConsent(updated);
        showToast({
          message: 'Согласие подписано законным представителем',
          tone: 'success',
        });
      } catch (error: unknown) {
        showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setMutatingConsentId(null);
      }
    },
    [applyUpdatedConsent, showToast],
  );

  const handleWithdrawConsent = useCallback(
    async (consent: Consent, reason: string) => {
      setMutatingConsentId(consent.id);
      try {
        const updated = await repositories.parent.withdrawConsent(
          consent.id,
          reason.trim() || 'Отозвано законным представителем в мобильном приложении',
        );
        applyUpdatedConsent(updated);
        setRevokeTarget(null);
        setRevokeReason('');
        showToast({
          message: 'Согласие отозвано',
          tone: 'info',
        });
      } catch (error: unknown) {
        showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setMutatingConsentId(null);
      }
    },
    [applyUpdatedConsent, showToast],
  );

  const handleToggleSwitch = useCallback(
    (consent: Consent, nextValue: boolean) => {
      if (nextValue) {
        void handleSignConsent(consent);
        return;
      }

      const meta = CONSENT_DOCUMENT_META[consent.documentType];
      if (meta.required) {
        setRevokeReason('');
        setRevokeTarget(consent);
        return;
      }

      void handleWithdrawConsent(consent, 'Отключено родителем в настройках согласий');
    },
    [handleSignConsent, handleWithdrawConsent],
  );

  const handleChildLinked = useCallback(() => {
    resource.reload();
  }, [resource]);

  const signedCount = useMemo(
    () => consents.filter((c) => c.status === 'SIGNED').length,
    [consents],
  );

  const detailMeta = detailConsent ? CONSENT_DOCUMENT_META[detailConsent.documentType] : null;
  const revokeMeta = revokeTarget ? CONSENT_DOCUMENT_META[revokeTarget.documentType] : null;

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-consents-screen">
      <AppHeader
        title="Согласия 152-ФЗ"
        subtitle="Управление персональными данными детей"
        rightAction={
          <Button
            testID="consents-link-child-open"
            label="Привязать по коду"
            variant="ghost"
            size="sm"
            leftIcon={<UserPlus size={16} color={theme.colors.textLink} strokeWidth={1.5} />}
            onPress={() => setLinkSheetOpen(true)}
          />
        }
      />
      <OfflineBanner />

      {resource.status === 'loading' ? <ScreenSkeleton testID="parent-consents-loading" /> : null}

      {resource.status === 'error' ? (
        <ScreenError
          testID="parent-consents-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[24],
          }}
        >
          <Card variant="goal" padding={16} testID="parent-consents-summary">
            <View style={[styles.summaryRow, { gap: theme.spacing[12] }]}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colors.primarySubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />
              </View>
              <View style={styles.flex}>
                <Text variant="title">Реестр согласий законного представителя</Text>
                <Text
                  variant="bodySmall"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {`Действующих согласий: ${signedCount} из ${consents.length} · Привязано детей: ${children.length}`}
                </Text>
              </View>
            </View>
            <Button
              testID="consents-link-child-cta"
              label="Привязать ребёнка по коду"
              variant="secondary"
              size="sm"
              leftIcon={<UserPlus size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />}
              style={{ marginTop: theme.spacing[12], alignSelf: 'flex-start' }}
              onPress={() => setLinkSheetOpen(true)}
            />
          </Card>

          {consents.length === 0 ? (
            <EmptyState
              testID="parent-consents-empty"
              title="Нет оформленных согласий"
              description="Привяжите профиль ребёнка по коду доступа (например, GUAP26), чтобы сформировать пакет документов 152-ФЗ"
              actionLabel="Привязать ребёнка по коду"
              onAction={() => setLinkSheetOpen(true)}
            />
          ) : (
            <View style={{ gap: theme.spacing[12] }}>
              {consents.map((consent) => {
                const meta = CONSENT_DOCUMENT_META[consent.documentType];
                const statusBadge = resolveConsentStatusBadge(consent.status);
                const studentLabel = childNameById.get(consent.subjectUserId) ?? 'Профиль ученика';
                const isSigned = consent.status === 'SIGNED';
                const isBusy = mutatingConsentId === consent.id;

                return (
                  <Card key={consent.id} padding={16} testID={`consent-card-${consent.id}`}>
                    <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                      <Badge
                        testID={`consent-status-${consent.id}`}
                        label={statusBadge.label}
                        tone={statusBadge.tone}
                      />
                      <Badge
                        label={meta.required ? 'Обязательное 152-ФЗ' : 'Дополнительное'}
                        tone={meta.required ? 'brand' : 'neutral'}
                      />
                      <Badge label={`Ред. ${consent.documentVersion}`} tone="neutral" />
                    </View>

                    <Text variant="title" style={{ marginTop: theme.spacing[12] }}>
                      {meta.title}
                    </Text>
                    <Text
                      variant="caption"
                      color="textSecondary"
                      style={{ marginTop: theme.spacing[4] }}
                    >
                      {`Ученик: ${studentLabel} • ${meta.clauseReference}`}
                    </Text>

                    <Divider style={{ marginVertical: theme.spacing[12] }} />

                    <Switch
                      testID={`consent-switch-${consent.id}`}
                      value={isSigned}
                      disabled={isBusy}
                      onValueChange={(next) => handleToggleSwitch(consent, next)}
                      label={isSigned ? 'Согласие активно' : 'Подписать согласие'}
                      description={
                        consent.signedAt && isSigned
                          ? `Подписано ${formatShortDate(consent.signedAt)}`
                          : consent.withdrawnAt && consent.status === 'WITHDRAWN'
                            ? `Отозвано ${formatShortDate(consent.withdrawnAt)}`
                            : 'Переключите, чтобы подтвердить согласие'
                      }
                    />

                    <View
                      style={[
                        styles.footerRow,
                        { marginTop: theme.spacing[8], gap: theme.spacing[8] },
                      ]}
                    >
                      <Button
                        testID={`consent-detail-open-${consent.id}`}
                        label="Текст положения"
                        variant="ghost"
                        size="sm"
                        leftIcon={
                          <FileText size={16} color={theme.colors.textLink} strokeWidth={1.5} />
                        }
                        onPress={() => setDetailConsent(consent)}
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </ScrollView>
      ) : null}

      <ModalDialog
        visible={revokeTarget !== null}
        onClose={() => setRevokeTarget(null)}
        title="Отозвать обязательное согласие?"
        description={
          revokeMeta
            ? `Отзыв документа «${revokeMeta.title}» ограничит передачу профиля компетенций и анкеты ребёнка в приёмную комиссию ГУАП до повторного подписания`
            : undefined
        }
        testID="consent-revoke-dialog"
        secondaryAction={{
          label: 'Отмена',
          variant: 'secondary',
          testID: 'consent-revoke-cancel',
          onPress: () => setRevokeTarget(null),
        }}
        primaryAction={{
          label: 'Отозвать',
          variant: 'danger',
          loading: revokeTarget ? mutatingConsentId === revokeTarget.id : false,
          testID: 'consent-revoke-confirm',
          onPress: () => {
            if (revokeTarget) {
              void handleWithdrawConsent(revokeTarget, revokeReason);
            }
          },
        }}
      >
        <Input
          testID="consent-revoke-reason"
          label="Причина отзыва (необязательно)"
          placeholder="Основание отзыва"
          value={revokeReason}
          onChangeText={setRevokeReason}
          maxLength={200}
        />
      </ModalDialog>

      <BottomSheet
        visible={detailConsent !== null}
        onClose={() => setDetailConsent(null)}
        title={detailMeta?.title ?? 'Сведения о документе'}
        subtitle={
          detailConsent
            ? `Версия ${detailConsent.documentVersion} • ${detailMeta?.clauseReference ?? ''}`
            : undefined
        }
        testID="consent-detail-sheet"
        footer={
          <Button
            testID="consent-detail-close"
            label="Понятно"
            variant="secondary"
            fullWidth
            onPress={() => setDetailConsent(null)}
          />
        }
      >
        {detailMeta ? (
          <View style={{ gap: theme.spacing[12] }}>
            <Text variant="bodySmall" color="textPrimary">
              {detailMeta.summary}
            </Text>
            <Text variant="caption" color="textSecondary">
              Все операции подписания и отзыва фиксируются в защищённом журнале аудита платформы
              «Карьерный навигатор ГУАП» в соответствии с Федеральным законом № 152-ФЗ.
            </Text>
          </View>
        ) : null}
      </BottomSheet>

      <LinkChildSheet
        visible={linkSheetOpen}
        onClose={() => setLinkSheetOpen(false)}
        onLinked={handleChildLinked}
        testID="consents-link-child-sheet"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
