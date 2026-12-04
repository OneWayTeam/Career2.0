import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ArrowRight,
  Calculator,
  Cpu,
  MessageSquare,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react-native';
import type { AiChatMessage } from '@career-nav/shared-types';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  HeroBanner,
  IconButton,
  Input,
  ModalDialog,
  NaviAvatarArt,
  OfflineState,
  Screen,
  Skeleton,
  Text,
} from '@/components/ui';
import {
  useSafeNavigation,
  useSafeRouteParams,
  useSafeToast,
} from '@/features/career/navigationHelpers';
import type { StudentAssistantScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';

export type AiAssistantScreenProps = Partial<StudentAssistantScreenProps<'AiAssistant'>> & {
  threadId?: string;
  initialPrompt?: string;
};

export const NAVI_QUICK_PROMPTS: readonly string[] = [
  'Какие специальности ГУАП мне подходят?',
  'Как повысить шансы на бюджет?',
  'Составь план подготовки к ЕГЭ',
];

function formatMessageTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '12:00';
  }
  const hours = String(parsed.getUTCHours()).padStart(2, '0');
  const minutes = String(parsed.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function stripMarkdownBold(content: string): string {
  return content.replace(/\*\*/g, '');
}

export function AiAssistantScreen({
  navigation: propNavigation,
  route: propRoute,
  threadId: propThreadId,
  initialPrompt: propInitialPrompt,
}: AiAssistantScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ threadId?: string; initialPrompt?: string }>(propRoute);
  const { showToast } = useSafeToast();
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);

  const requestedThreadId = propThreadId ?? routeParams.threadId;
  const requestedInitialPrompt = propInitialPrompt ?? routeParams.initialPrompt;

  const [activeThreadId, setActiveThreadId] = useState<string | undefined>(requestedThreadId);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputValue, setInputValue] = useState<string>(requestedInitialPrompt ?? '');
  const [inputError, setInputError] = useState<string | undefined>(undefined);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState<boolean>(false);

  const listRef = useRef<FlatList<AiChatMessage> | null>(null);

  const loadInitialConversation = useCallback(async () => {
    setIsInitialLoading(true);
    setErrorMessage(null);
    try {
      let targetThreadId = requestedThreadId;
      if (!targetThreadId) {
        const threads = await repositories.aiAssistant.listThreads();
        targetThreadId = threads[0]?.id;
      }

      if (targetThreadId) {
        const history = await repositories.aiAssistant.getThreadMessages(targetThreadId);
        setActiveThreadId(targetThreadId);
        setMessages(history);
      } else {
        setActiveThreadId(undefined);
        setMessages([]);
      }
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsInitialLoading(false);
    }
  }, [requestedThreadId]);

  useEffect(() => {
    void loadInitialConversation();
  }, [loadInitialConversation]);

  const handleSendPrompt = useCallback(
    async (overridePrompt?: string) => {
      const textToSend = (overridePrompt ?? inputValue).trim();
      if (textToSend.length < 2) {
        setInputError('Введите вопрос длиной от 2 символов');
        return;
      }

      setInputError(undefined);
      if (!overridePrompt) {
        setInputValue('');
      }
      setIsSending(true);

      try {
        const result = await repositories.aiAssistant.sendMessage({
          threadId: activeThreadId,
          prompt: textToSend,
        });

        setActiveThreadId(result.thread.id);
        setMessages((prev) => [...prev, result.userMessage, result.assistantMessage]);
      } catch (err) {
        const normalized = normalizeError(err);
        showToast({
          message: normalized.message,
          tone: 'error',
        });
      } finally {
        setIsSending(false);
      }
    },
    [activeThreadId, inputValue, showToast],
  );

  const handleConfirmClear = useCallback(() => {
    setMessages([]);
    setActiveThreadId(undefined);
    setIsClearModalOpen(false);
    showToast({
      message: 'История текущего диалога с Нави очищена',
      tone: 'info',
    });
  }, [showToast]);

  const renderAssistantHeader = (
    <View
      testID="navi-contrast-header"
      style={[
        styles.assistantHeaderWrap,
        {
          backgroundColor: theme.colors.surfaceAssistant,
          paddingHorizontal: theme.spacing[16],
          paddingVertical: theme.spacing[12],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      <HeroBanner
        tone="navy"
        eyebrow="ИИ-ассистент ГУАП"
        badge="Онлайн"
        title="Нави · Карьерный навигатор"
        subtitle="Разбор направлений, баллов ЕГЭ и стажировок ГУАП"
        artwork={<NaviAvatarArt size={44} />}
        testID="navi-hero-banner"
      >
        <View style={styles.heroActionsBar}>
          <View style={styles.heroPillsWrap}>
            <Pressable
              testID="navi-jump-calculator"
              onPress={() => nav.navigate('AdmissionCalculator')}
              accessibilityRole="button"
              accessibilityLabel="Открыть калькулятор ЕГЭ"
              style={({ pressed }) => [styles.heroJumpPill, { opacity: pressed ? 0.84 : 1 }]}
            >
              <Calculator size={14} color="#FFFFFF" strokeWidth={1.8} />
              <Text variant="micro" style={styles.heroJumpText}>
                Калькулятор
              </Text>
            </Pressable>

            <Pressable
              testID="navi-jump-trials"
              onPress={() => nav.navigate('Trials')}
              accessibilityRole="button"
              accessibilityLabel="Открыть профпробы"
              style={({ pressed }) => [styles.heroJumpPill, { opacity: pressed ? 0.84 : 1 }]}
            >
              <Cpu size={14} color="#FFFFFF" strokeWidth={1.8} />
              <Text variant="micro" style={styles.heroJumpText}>
                Профпробы
              </Text>
            </Pressable>

            <Pressable
              testID="navi-jump-matching"
              onPress={() => nav.navigate('SpecialtyMatching')}
              accessibilityRole="button"
              accessibilityLabel="Открыть подбор направлений"
              style={({ pressed }) => [styles.heroJumpPill, { opacity: pressed ? 0.84 : 1 }]}
            >
              <SlidersHorizontal size={14} color="#FFFFFF" strokeWidth={1.8} />
              <Text variant="micro" style={styles.heroJumpText}>
                Подбор вуза
              </Text>
            </Pressable>
          </View>

          <IconButton
            icon={<Trash2 size={17} color="#FFFFFF" strokeWidth={1.6} />}
            accessibilityLabel="Очистить диалог"
            disabled={messages.length === 0 && !isSending}
            onPress={() => setIsClearModalOpen(true)}
            testID="navi-clear-button"
          />
        </View>
      </HeroBanner>
    </View>
  );

  if (isOfflineDemo) {
    return (
      <Screen testID="ai-assistant-screen">
        {renderAssistantHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState
            testID="navi-offline-state"
            title="Ассистент Нави требует подключения к сети"
            description="Подключитесь к интернету для генерации персональных рекомендаций ГУАП"
            onRetry={loadInitialConversation}
          />
        </View>
      </Screen>
    );
  }

  if (isInitialLoading) {
    return (
      <Screen testID="ai-assistant-screen">
        {renderAssistantHeader}
        <View
          testID="navi-initial-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={36} radius="md" />
          <Skeleton height={84} width="78%" radius="lg" />
          <Skeleton height={132} width="92%" radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage) {
    return (
      <Screen testID="ai-assistant-screen">
        {renderAssistantHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="navi-error-state"
            description={errorMessage}
            onRetry={loadInitialConversation}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen keyboardAvoiding testID="ai-assistant-screen">
      {renderAssistantHeader}

      <View
        style={{
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          paddingVertical: theme.spacing[8],
        }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[16],
            gap: theme.spacing[8],
          }}
          testID="navi-quick-prompts"
        >
          {NAVI_QUICK_PROMPTS.map((promptText, idx) => (
            <Pressable
              key={promptText}
              disabled={isSending}
              onPress={() => {
                void handleSendPrompt(promptText);
              }}
              accessibilityRole="button"
              accessibilityLabel={promptText}
              testID={`navi-prompt-chip-${idx}`}
              style={({ pressed }) => [
                styles.promptChip,
                {
                  minHeight: 36,
                  paddingHorizontal: theme.spacing[12],
                  paddingVertical: theme.spacing[8],
                  borderRadius: theme.radii.full,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: pressed
                    ? theme.colors.primarySubtle
                    : theme.colors.surfaceSubtle,
                },
              ]}
            >
              <Text variant="caption" color="textPrimary">
                {promptText}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        ref={listRef}
        testID="navi-messages-list"
        data={messages}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.flex}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          paddingBottom: theme.spacing[20],
          flexGrow: 1,
        }}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing[12] }} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState
              testID="navi-empty-state"
              title="Начните диалог с Нави"
              description="Выберите один из быстрых запросов выше или напишите свой вопрос о направлениях ГУАП, баллах ЕГЭ и стажировках"
              actionLabel="Подобрать специальности ГУАП"
              onAction={() => {
                void handleSendPrompt(NAVI_QUICK_PROMPTS[0]);
              }}
              icon={<MessageSquare size={20} color={theme.colors.brandBlue} strokeWidth={1.5} />}
            />
          </View>
        }
        ListFooterComponent={
          isSending ? (
            <View
              testID="navi-loading-indicator"
              style={[
                styles.sendingRow,
                {
                  marginTop: theme.spacing[12],
                  padding: theme.spacing[12],
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colors.surfaceSubtle,
                  gap: theme.spacing[8],
                },
              ]}
            >
              <ActivityIndicator size="small" color={theme.colors.brandBlue} />
              <Text variant="caption" color="textSecondary">
                Нави анализирует ваш профиль и формирует ответ…
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const isUser = item.sender === 'USER';
          const timeLabel = formatMessageTime(item.createdAt);

          if (isUser) {
            return (
              <View style={styles.userRow} testID={`navi-msg-${item.id}`}>
                <View
                  style={[
                    styles.userBubble,
                    {
                      backgroundColor: theme.colors.primary,
                      borderTopLeftRadius: 16,
                      borderTopRightRadius: 16,
                      borderBottomLeftRadius: 16,
                      borderBottomRightRadius: 4,
                      paddingHorizontal: theme.spacing[16],
                      paddingVertical: theme.spacing[12],
                    },
                  ]}
                >
                  <Text variant="body" color="textInverse">
                    {item.content}
                  </Text>
                  <Text
                    variant="micro"
                    color="textInverseMuted"
                    tabular
                    align="right"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {timeLabel}
                  </Text>
                </View>
              </View>
            );
          }

          return (
            <View style={styles.assistantRow} testID={`navi-msg-${item.id}`}>
              <Card
                variant="surface"
                padding={16}
                style={[
                  styles.assistantBubble,
                  {
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 16,
                    borderBottomLeftRadius: 16,
                    borderBottomRightRadius: 16,
                  },
                ]}
              >
                <View style={[styles.assistantLabelRow, { gap: theme.spacing[8] }]}>
                  <Badge label="Нави · ГУАП" tone="brand" />
                  <Text variant="micro" color="textSecondary" tabular>
                    {timeLabel}
                  </Text>
                </View>

                <Text variant="body" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {stripMarkdownBold(item.content)}
                </Text>

                {item.structuredPlan && item.structuredPlan.length > 0 ? (
                  <View style={{ marginTop: theme.spacing[12] }}>
                    <Divider spacing={8} />
                    <Text
                      variant="caption"
                      color="textSecondary"
                      style={{ marginBottom: theme.spacing[8] }}
                    >
                      Рекомендуемые шаги
                    </Text>

                    <View style={{ gap: theme.spacing[8] }}>
                      {item.structuredPlan.map((step) => (
                        <Pressable
                          key={`${item.id}_step_${step.order}`}
                          disabled={!step.actionRoute}
                          onPress={() => {
                            if (step.actionRoute) {
                              nav.navigate(step.actionRoute);
                            }
                          }}
                          accessibilityRole={step.actionRoute ? 'button' : 'text'}
                          accessibilityLabel={step.title}
                          testID={`navi-plan-step-${item.id}-${step.order}`}
                          style={({ pressed }) => [
                            styles.planStepCard,
                            {
                              minHeight: theme.touchTargets.minSize,
                              padding: theme.spacing[12],
                              borderRadius: theme.radii.md,
                              backgroundColor: pressed
                                ? theme.colors.secondaryPressed
                                : theme.colors.surfaceGoal,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              gap: theme.spacing[8],
                            },
                          ]}
                        >
                          <Badge label={`${step.order}`} tone="brand" />
                          <View style={styles.flex}>
                            <Text variant="bodySmall" color="textPrimary">
                              {step.title}
                            </Text>
                            <Text variant="caption" color="textSecondary">
                              Срок: {step.timeframe}
                            </Text>
                          </View>
                          {step.actionRoute ? (
                            <ArrowRight
                              size={16}
                              color={theme.colors.brandBlue}
                              strokeWidth={1.5}
                            />
                          ) : null}
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </Card>
            </View>
          );
        }}
      />

      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: theme.colors.surface,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.border,
            paddingHorizontal: theme.spacing[16],
            paddingVertical: theme.spacing[12],
            gap: theme.spacing[8],
          },
        ]}
      >
        <View style={styles.flex}>
          <Input
            testID="navi-message-input"
            value={inputValue}
            onChangeText={(val) => {
              setInputValue(val);
              if (inputError) {
                setInputError(undefined);
              }
            }}
            placeholder="Вопрос для Нави"
            accessibilityLabel="Поле ввода вопроса ассистенту Нави"
            error={inputError}
            returnKeyType="send"
            onSubmitEditing={() => {
              void handleSendPrompt();
            }}
          />
        </View>

        <Button
          variant="primary"
          label="Отправить"
          loading={isSending}
          disabled={isSending || inputValue.trim().length === 0}
          leftIcon={<Send size={18} color={theme.colors.textInverse} strokeWidth={1.5} />}
          onPress={() => {
            void handleSendPrompt();
          }}
          accessibilityLabel="Отправить сообщение Нави"
          testID="navi-send-button"
        />
      </View>

      <ModalDialog
        testID="navi-clear-modal"
        visible={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        title="Очистить диалог с Нави"
        description="Текущие сообщения на экране будут скрыты, и вы сможете начать новую консультацию с чистого листа"
        secondaryAction={{
          label: 'Отмена',
          variant: 'secondary',
          onPress: () => setIsClearModalOpen(false),
          testID: 'navi-clear-cancel',
        }}
        primaryAction={{
          label: 'Очистить',
          variant: 'danger',
          onPress: handleConfirmClear,
          testID: 'navi-clear-confirm',
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  assistantHeaderWrap: {
    width: '100%',
  },
  heroActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroPillsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  heroJumpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  heroJumpText: {
    color: '#FFFFFF',
  },
  promptChip: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  sendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userRow: {
    alignItems: 'flex-end',
    width: '100%',
  },
  userBubble: {
    maxWidth: '86%',
  },
  assistantRow: {
    alignItems: 'flex-start',
    width: '100%',
  },
  assistantBubble: {
    maxWidth: '96%',
  },
  assistantLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planStepCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
});
