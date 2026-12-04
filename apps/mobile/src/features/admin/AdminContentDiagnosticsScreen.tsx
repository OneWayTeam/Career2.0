import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { FileCheck2, Plus, Sliders } from 'lucide-react-native';
import type { DiagnosticQuestion, LegalDocument } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Input,
  Screen,
  SegmentedTabs,
  Switch,
  Text,
  type SegmentedTabOption,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AdminAccessDenied,
  AdminOfflineBanner,
  AdminScreenError,
  AdminScreenSkeleton,
  formatShortDateTime,
  useActiveAdminActor,
  useAsyncResource,
  useSafeToast,
} from './support';

type ContentTab = 'diagnostics' | 'legal';

interface ContentBundle {
  questions: DiagnosticQuestion[];
  legalDocuments: LegalDocument[];
  consentsTotal: number;
}

const CONTENT_TABS: readonly SegmentedTabOption<ContentTab>[] = [
  { value: 'diagnostics', label: 'Диагностика' },
  { value: 'legal', label: 'Документы 152-ФЗ' },
];

export function AdminContentDiagnosticsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { can } = useActiveAdminActor();

  const canManageDiagnostics = can('admin:manage_diagnostics');
  const canManageLegal = can('admin:manage_legal_docs');

  const [activeTab, setActiveTab] = useState<ContentTab>('diagnostics');
  const [legalSheetOpen, setLegalSheetOpen] = useState<boolean>(false);
  const [versionInput, setVersionInput] = useState<string>('2.2');
  const [titleInput, setTitleInput] = useState<string>(
    'Политика обработки персональных данных (152-ФЗ)',
  );
  const [publishingLegal, setPublishingLegal] = useState<boolean>(false);

  const bundleResource = useAsyncResource<ContentBundle>(
    async () => {
      const [qRes, legalDocs, consentsRes] = await Promise.all([
        repositories.admin.listDiagnosticQuestions({ page: 1, pageSize: 50 }),
        repositories.admin.listLegalDocuments(),
        repositories.admin.listConsentRegistry({ page: 1, pageSize: 20 }),
      ]);

      return {
        questions: qRes.items,
        legalDocuments: legalDocs,
        consentsTotal: consentsRes.totalItems,
      };
    },
    canManageDiagnostics || canManageLegal ? 'ADMIN_CONTENT' : 'LOCKED',
  );

  const publishedQuestionsCount = useMemo(() => {
    const list = bundleResource.data?.questions ?? [];
    return list.filter((q) => q.isPublished).length;
  }, [bundleResource.data?.questions]);

  const handleToggleQuestion = useCallback(
    async (question: DiagnosticQuestion, nextPublished: boolean) => {
      try {
        const updated = await repositories.admin.upsertDiagnosticQuestion({
          id: question.id,
          prompt: question.prompt,
          isPublished: nextPublished,
        });
        if (bundleResource.data) {
          bundleResource.setData({
            ...bundleResource.data,
            questions: bundleResource.data.questions.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          });
        }
        toast.showToast({
          message: nextPublished
            ? `Вопрос №${updated.order} включён в диагностику`
            : `Вопрос №${updated.order} поставлен на паузу`,
          tone: 'info',
        });
      } catch (error) {
        toast.showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      }
    },
    [bundleResource, toast],
  );

  const handlePublishLegalVersion = useCallback(async () => {
    setPublishingLegal(true);
    try {
      await repositories.admin.publishLegalVersion({
        type: 'PRIVACY_POLICY',
        version: versionInput,
        title: titleInput,
        contentMarkdown: `# ${titleInput}\nАктуализированная редакция документа от оператора платформы ГУАП`,
      });
      const updatedLegal = await repositories.admin.listLegalDocuments();
      if (bundleResource.data) {
        bundleResource.setData({
          ...bundleResource.data,
          legalDocuments: updatedLegal,
        });
      }
      setLegalSheetOpen(false);
      toast.showToast({
        message: `Опубликована версия v${versionInput} документа 152-ФЗ`,
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    } finally {
      setPublishingLegal(false);
    }
  }, [bundleResource, titleInput, toast, versionInput]);

  if (!canManageDiagnostics && !canManageLegal) {
    return (
      <Screen testID="admin-content-screen">
        <AdminAccessDenied testID="admin-content-access-denied" />
      </Screen>
    );
  }

  if (bundleResource.status === 'loading') {
    return (
      <Screen testID="admin-content-screen">
        <AdminScreenSkeleton testID="admin-content-loading" />
      </Screen>
    );
  }

  if (bundleResource.status === 'error' || !bundleResource.data) {
    return (
      <Screen testID="admin-content-screen">
        <AdminScreenError
          testID="admin-content-error"
          message={bundleResource.errorMessage}
          onRetry={bundleResource.reload}
        />
      </Screen>
    );
  }

  const { questions, legalDocuments, consentsTotal } = bundleResource.data;

  const headerSection = (
    <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
      <AdminOfflineBanner />

      <SegmentedTabs
        testID="admin-content-tabs"
        options={CONTENT_TABS}
        value={activeTab}
        onChange={(tab) => setActiveTab(tab)}
      />

      {activeTab === 'diagnostics' ? (
        <Card variant="subtle" padding={16} testID="admin-diagnostics-summary">
          <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
            <Sliders size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />
            <View style={styles.flex}>
              <Text variant="label" color="textPrimary">
                Комплексная инженерно-цифровая диагностика ГУАП
              </Text>
              <Text
                variant="caption"
                color="textSecondary"
                tabular
                style={{ marginTop: theme.spacing[2] }}
              >
                {`Версия 2.4.0 • Активно вопросов: ${publishedQuestionsCount} из ${questions.length}`}
              </Text>
            </View>
          </View>
        </Card>
      ) : (
        <Card variant="subtle" padding={16} testID="admin-legal-summary">
          <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
            <FileCheck2 size={18} color={theme.colors.success} strokeWidth={1.5} />
            <View style={styles.flex}>
              <Text variant="label" color="textPrimary">
                Реестр юридических версий и согласий 152-ФЗ
              </Text>
              <Text
                variant="caption"
                color="textSecondary"
                tabular
                style={{ marginTop: theme.spacing[2] }}
              >
                {`Записей в реестре согласий: ${consentsTotal}`}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: theme.spacing[12] }}>
            <Button
              testID="admin-legal-publish-open"
              size="sm"
              variant="secondary"
              label="Выпустить новую версию документа"
              leftIcon={<Plus size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />}
              onPress={() => setLegalSheetOpen(true)}
            />
          </View>
        </Card>
      )}
    </View>
  );

  return (
    <Screen testID="admin-content-screen">
      <AppHeader
        title="Контент и 152-ФЗ"
        subtitle="Банк адаптивной диагностики и правовые версии"
      />
      <AnimatedScreen style={{ flex: 1 }}>
        {activeTab === 'diagnostics' ? (
          <FlatList
            data={questions}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[16],
              paddingBottom: 112,
              gap: theme.spacing[12],
            }}
            ListHeaderComponent={headerSection}
            renderItem={({ item }) => (
              <Card testID={`admin-question-card-${item.id}`} padding={16}>
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Badge label={`Вопрос №${item.order} • ${item.type}`} tone="brand" />
                  <Badge
                    label={item.isPublished ? 'Активен' : 'На паузе'}
                    tone={item.isPublished ? 'success' : 'neutral'}
                    showDot
                  />
                </View>

                <Text variant="label" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {item.prompt}
                </Text>

                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {`Шкала компетенций: ${item.skillDomain}`}
                </Text>

                <View style={{ marginTop: theme.spacing[8] }}>
                  <Switch
                    testID={`admin-question-toggle-${item.id}`}
                    value={item.isPublished}
                    onValueChange={(nextVal) => void handleToggleQuestion(item, nextVal)}
                    label={item.isPublished ? 'Участвует в расчёте профиля' : 'Скрыт из опросника'}
                  />
                </View>
              </Card>
            )}
            ListEmptyComponent={
              <EmptyState
                title="Банк вопросов пуст"
                description="Загрузите вопросы методики ГУАП"
                actionLabel="Обновить"
                onAction={bundleResource.reload}
              />
            }
          />
        ) : (
          <FlatList
            data={legalDocuments}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[16],
              paddingBottom: 112,
              gap: theme.spacing[12],
            }}
            ListHeaderComponent={headerSection}
            renderItem={({ item }) => (
              <Card testID={`admin-legal-doc-${item.id}`} padding={16}>
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Badge
                    label={`Версия ${item.version}`}
                    tone={item.isCurrent ? 'success' : 'neutral'}
                  />
                  <Badge
                    label={item.isCurrent ? 'Действующая редакция' : 'Архив'}
                    tone={item.isCurrent ? 'brand' : 'neutral'}
                  />
                </View>

                <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {item.title}
                </Text>

                <Text
                  variant="caption"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[8] }}
                >
                  {`Вступила в силу: ${formatShortDateTime(item.effectiveFrom)}`}
                </Text>
              </Card>
            )}
            ListEmptyComponent={
              <EmptyState
                title="Юридические документы не найдены"
                description="Опубликуйте актуальную редакцию Политики 152-ФЗ"
                actionLabel="Обновить"
                onAction={bundleResource.reload}
              />
            }
          />
        )}
      </AnimatedScreen>

      <BottomSheet
        testID="admin-legal-publish-sheet"
        visible={legalSheetOpen}
        onClose={() => setLegalSheetOpen(false)}
        title="Новая редакция 152-ФЗ"
        subtitle="Публикация фиксируется в системном журнале аудита"
        footer={
          <Button
            testID="admin-legal-publish-submit"
            label="Опубликовать версию"
            fullWidth
            loading={publishingLegal}
            onPress={() => void handlePublishLegalVersion()}
          />
        }
      >
        <View style={{ gap: theme.spacing[16] }}>
          <Input
            testID="admin-legal-version-input"
            label="Номер версии"
            value={versionInput}
            onChangeText={setVersionInput}
            placeholder="2.2"
          />
          <Input
            testID="admin-legal-title-input"
            label="Наименование документа"
            value={titleInput}
            onChangeText={setTitleInput}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex: {
    flex: 1,
  },
});
