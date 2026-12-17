import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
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
  AnimatedScreen,
  Badge,
  BarChart,
  BrandLogo,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  ModalDialog,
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
import { IS_MOCK_MODE, isForceMockMode, normalizeError, repositories } from '@/services/api';
import { mapMobileNaviRoute } from '@/services/http/httpRepositories';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import { matchLocalNavigationScript, normalizeNaviQuery } from './naviLocalRouter';

export type AiAssistantScreenProps = Partial<StudentAssistantScreenProps<'AiAssistant'>> & {
  threadId?: string;
  initialPrompt?: string;
};

export const NAVI_QUICK_PROMPTS: readonly string[] = [
  'Какие специальности ГУАП мне подходят?',
  'Как повысить шансы на бюджет?',
  'Какие специальности Колледжа ГУАП подходят под мой аттестат?',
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

type NaviContentSegment =
  | { kind: 'text'; text: string }
  | { kind: 'bar'; title?: string; items: Array<{ label: string; value: number }> }
  | { kind: 'metrics'; title?: string; items: Array<{ label: string; value: string }> }
  | { kind: 'actions'; items: Array<{ label: string; route?: string }> };

function parseNaviContentSegments(content: string): NaviContentSegment[] {
  const segments: NaviContentSegment[] = [];
  const fenceRegex = /```chart\s*([\s\S]*?)```/gi;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    const before = content.slice(lastIdx, match.index).trim();
    if (before) {
      segments.push({ kind: 'text', text: stripMarkdownBold(before) });
    }
    const rawJson = (match[1] ?? '').trim();
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const type = parsed?.type;
      const title = typeof parsed?.title === 'string' ? parsed.title.trim() : undefined;
      const items = Array.isArray(parsed?.items) ? parsed.items : [];

      if (type === 'bar' && items.length > 0) {
        const barItems = items
          .map((it) => {
            const o = (it ?? {}) as Record<string, unknown>;
            const val = Number(o.value);
            if (!Number.isFinite(val)) return null;
            return { label: String(o.label ?? ''), value: val };
          })
          .filter((x): x is { label: string; value: number } => x !== null);
        if (barItems.length > 0) {
          segments.push({ kind: 'bar', title, items: barItems });
        }
      } else if (type === 'metrics' && items.length > 0) {
        const metricItems = items.map((it) => {
          const o = (it ?? {}) as Record<string, unknown>;
          return { label: String(o.label ?? ''), value: String(o.value ?? '') };
        });
        segments.push({ kind: 'metrics', title, items: metricItems });
      } else if (type === 'actions' && items.length > 0) {
        const actionItems = items.map((it) => {
          const o = (it ?? {}) as Record<string, unknown>;
          const rawRoute = typeof o.route === 'string' ? o.route : undefined;
          return {
            label: String(o.label ?? o.title ?? 'Открыть'),
            route: mapMobileNaviRoute(rawRoute),
          };
        });
        segments.push({ kind: 'actions', items: actionItems });
      }
    } catch {
      // Ignore malformed chart JSON instead of showing raw JSON code fence
    }
    lastIdx = fenceRegex.lastIndex;
  }

  const tail = content.slice(lastIdx).trim();
  if (tail) {
    segments.push({ kind: 'text', text: stripMarkdownBold(tail) });
  }

  return segments.length > 0 ? segments : [{ kind: 'text', text: stripMarkdownBold(content) }];
}

export function AiAssistantScreen({
  navigation: propNavigation,
  route: propRoute,
  threadId: propThreadId,
  initialPrompt: propInitialPrompt,
}: AiAssistantScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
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
  const queryRepeatMapRef = useRef<Map<string, number>>(new Map());
  const localMsgSeqRef = useRef<number>(0);
  const shouldScrollToEndRef = useRef<boolean>(false);

  useEffect(() => {
    if (!shouldScrollToEndRef.current || messages.length === 0) {
      return undefined;
    }
    shouldScrollToEndRef.current = false;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 40);
    return () => clearTimeout(timer);
  }, [messages.length]);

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

      Keyboard.dismiss();
      setInputError(undefined);
      if (!overridePrompt) {
        setInputValue('');
      }

      const normalizedQuery = normalizeNaviQuery(textToSend);
      const nextRepeatCount = (queryRepeatMapRef.current.get(normalizedQuery) ?? 0) + 1;
      queryRepeatMapRef.current.set(normalizedQuery, nextRepeatCount);

      const useLocalScript = IS_MOCK_MODE || isForceMockMode() || isOfflineDemo;
      const localReply = useLocalScript
        ? matchLocalNavigationScript(textToSend, nextRepeatCount)
        : null;
      if (localReply) {
        localMsgSeqRef.current += 1;
        const seq = localMsgSeqRef.current;
        const timestamp = new Date().toISOString();
        const threadKey = activeThreadId ?? 'local_nav_thread';

        const localUserMessage: AiChatMessage = {
          id: `local_user_${Date.now()}_${seq}`,
          threadId: threadKey,
          sender: 'USER',
          content: textToSend,
          status: 'SENT',
          createdAt: timestamp,
        };

        const localAssistantMessage: AiChatMessage = {
          id: `local_assistant_${Date.now()}_${seq}`,
          threadId: threadKey,
          sender: 'ASSISTANT',
          content: localReply.content,
          structuredPlan: localReply.structuredPlan,
          status: 'SENT',
          latencyMs: 0,
          createdAt: timestamp,
        };

        shouldScrollToEndRef.current = true;
        setMessages((prev) => [...prev, localUserMessage, localAssistantMessage]);
        return;
      }

      setIsSending(true);

      try {
        const result = await repositories.aiAssistant.sendMessage({
          threadId: activeThreadId,
          prompt: textToSend,
        });

        setActiveThreadId(result.thread.id);
        shouldScrollToEndRef.current = true;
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

  const handleConfirmClear = useCallback(async () => {
    const previousThreadId = activeThreadId;
    setMessages([]);
    setActiveThreadId(undefined);
    queryRepeatMapRef.current.clear();
    setIsClearModalOpen(false);
    if (previousThreadId && repositories.aiAssistant.deleteThread) {
      try {
        await repositories.aiAssistant.deleteThread(previousThreadId);
      } catch {
        // local state already cleared
      }
    }
    showToast({
      message: 'История текущего диалога с Нави очищена',
      tone: 'info',
    });
  }, [activeThreadId, showToast]);

  const renderAssistantHeader = (
    <View
      testID="navi-contrast-header"
      style={[
        styles.assistantHeaderWrap,
        {
          backgroundColor: theme.colors.surface,
          paddingHorizontal: theme.spacing[16],
          paddingVertical: theme.spacing[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.compactHeaderLeft}>
        <BrandLogo size={28} variant="plain" testID="navi-brand-logo" />
        <View style={styles.compactTitleWrap}>
          <View style={styles.compactTitleRow}>
            <Text variant="title" color="textPrimary">
              Нави
            </Text>
            <View style={[styles.onlineDot, { backgroundColor: theme.colors.success }]} />
          </View>
          <Text variant="micro" color="textSecondary" numberOfLines={1}>
            Консультант Колледжа ГУАП
          </Text>
        </View>
      </View>

      <IconButton
        variant="ghost"
        icon={<Trash2 size={18} color={theme.colors.textSecondary} strokeWidth={1.7} />}
        accessibilityLabel="Очистить диалог"
        disabled={messages.length === 0 && !isSending}
        onPress={() => setIsClearModalOpen(true)}
        testID="navi-clear-button"
      />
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
            description="Подключитесь к интернету для генерации персональных рекомендаций Колледжа ГУАП"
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
      <AnimatedScreen style={styles.flex}>
        {renderAssistantHeader}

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
            paddingBottom: theme.spacing[24],
            flexGrow: 1,
          }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing[12] }} />}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                testID="navi-empty-state"
                title="Начните диалог с Нави"
                description="Выберите быстрый запрос ниже или напишите вопрос о специальностях Колледжа ГУАП, среднем балле аттестата и профпробах"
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
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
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
                    <View style={styles.assistantAuthorInline}>
                      <BrandLogo size={20} variant="plain" />
                      <Badge label="Нави · ГУАП" tone="brand" />
                    </View>
                    <Text variant="micro" color="textSecondary" tabular>
                      {timeLabel}
                    </Text>
                  </View>

                  <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[8] }}>
                    {parseNaviContentSegments(item.content).map((seg, segIdx) => {
                      if (seg.kind === 'text') {
                        return (
                          <Text key={`${item.id}_seg_${segIdx}`} variant="body" color="textPrimary">
                            {seg.text}
                          </Text>
                        );
                      }
                      if (seg.kind === 'bar') {
                        return (
                          <View
                            key={`${item.id}_seg_${segIdx}`}
                            style={{
                              padding: theme.spacing[12],
                              borderRadius: theme.radii.md,
                              backgroundColor: theme.colors.surfaceSubtle,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              gap: theme.spacing[8],
                            }}
                          >
                            {seg.title ? (
                              <Text variant="label" color="textPrimary">
                                {seg.title}
                              </Text>
                            ) : null}
                            <BarChart
                              data={seg.items.map((b, bIdx) => ({
                                label: b.label,
                                value: b.value,
                                tone: bIdx === 0 ? 'primary' : 'positive',
                              }))}
                            />
                          </View>
                        );
                      }
                      if (seg.kind === 'metrics') {
                        return (
                          <View
                            key={`${item.id}_seg_${segIdx}`}
                            style={{
                              padding: theme.spacing[12],
                              borderRadius: theme.radii.md,
                              backgroundColor: theme.colors.surfaceSubtle,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              gap: theme.spacing[4],
                            }}
                          >
                            {seg.title ? (
                              <Text variant="label" color="textPrimary">
                                {seg.title}
                              </Text>
                            ) : null}
                            {seg.items.map((m, mIdx) => (
                              <View
                                key={`${item.id}_m_${mIdx}`}
                                style={{
                                  flexDirection: 'row',
                                  justifyContent: 'space-between',
                                  gap: theme.spacing[8],
                                }}
                              >
                                <Text variant="bodySmall" color="textSecondary">
                                  {m.label}
                                </Text>
                                <Text variant="label" color="textPrimary" tabular>
                                  {m.value}
                                </Text>
                              </View>
                            ))}
                          </View>
                        );
                      }
                      return (
                        <View key={`${item.id}_seg_${segIdx}`} style={{ gap: theme.spacing[8] }}>
                          {seg.items.map((act, actIdx) => (
                            <Pressable
                              key={`${item.id}_act_${actIdx}`}
                              disabled={!act.route}
                              onPress={() => {
                                if (act.route) {
                                  nav.navigate(act.route);
                                }
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={act.label}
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
                              <View style={styles.flex}>
                                <Text variant="bodySmall" color="brandBlue">
                                  {act.label}
                                </Text>
                              </View>
                              {act.route ? (
                                <ArrowRight
                                  size={16}
                                  color={theme.colors.brandBlue}
                                  strokeWidth={1.5}
                                />
                              ) : null}
                            </Pressable>
                          ))}
                        </View>
                      );
                    })}
                  </View>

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
          testID="navi-quick-commands-bar"
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.background,
            paddingVertical: theme.spacing[8],
          }}
        >
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[16],
              gap: theme.spacing[8],
              alignItems: 'center',
            }}
            testID="navi-quick-prompts"
          >
            <Pressable
              testID="navi-jump-calculator"
              onPress={() => {
                Keyboard.dismiss();
                nav.navigate('AdmissionCalculator');
              }}
              accessibilityRole="button"
              accessibilityLabel="Открыть калькулятор аттестата"
              style={({ pressed }) => [
                styles.jumpChip,
                {
                  borderRadius: theme.radii.md,
                  borderColor: pressed ? theme.colors.primary : theme.colors.border,
                  backgroundColor: theme.colors.surfaceSubtle,
                },
              ]}
            >
              <Calculator size={14} color={theme.colors.brandBlue} strokeWidth={1.8} />
              <Text variant="caption" color="brandBlue">
                Калькулятор аттестата
              </Text>
            </Pressable>

            <Pressable
              testID="navi-jump-trials"
              onPress={() => {
                Keyboard.dismiss();
                nav.navigate('Trials');
              }}
              accessibilityRole="button"
              accessibilityLabel="Открыть профпробы"
              style={({ pressed }) => [
                styles.jumpChip,
                {
                  borderRadius: theme.radii.md,
                  borderColor: pressed ? theme.colors.primary : theme.colors.border,
                  backgroundColor: theme.colors.surfaceSubtle,
                },
              ]}
            >
              <Cpu size={14} color={theme.colors.brandBlue} strokeWidth={1.8} />
              <Text variant="caption" color="brandBlue">
                Профпробы
              </Text>
            </Pressable>

            <Pressable
              testID="navi-jump-matching"
              onPress={() => {
                Keyboard.dismiss();
                nav.navigate('SpecialtyMatching');
              }}
              accessibilityRole="button"
              accessibilityLabel="Открыть подбор специальностей СПО"
              style={({ pressed }) => [
                styles.jumpChip,
                {
                  borderRadius: theme.radii.md,
                  borderColor: pressed ? theme.colors.primary : theme.colors.border,
                  backgroundColor: theme.colors.surfaceSubtle,
                },
              ]}
            >
              <SlidersHorizontal size={14} color={theme.colors.brandBlue} strokeWidth={1.8} />
              <Text variant="caption" color="brandBlue">
                Подбор СПО
              </Text>
            </Pressable>

            <View style={[styles.stripDivider, { backgroundColor: theme.colors.border }]} />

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
                    borderRadius: theme.radii.md,
                    borderWidth: 1,
                    borderColor: pressed ? theme.colors.primary : theme.colors.border,
                    backgroundColor: theme.colors.surface,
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

        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: theme.colors.surface,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.colors.border,
              paddingHorizontal: theme.spacing[16],
              paddingTop: theme.spacing[12],
              paddingBottom:
                tabBarHeight > 0 ? tabBarHeight + theme.spacing[12] : theme.spacing[12],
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
      </AnimatedScreen>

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
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  compactHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  compactTitleWrap: {
    flex: 1,
  },
  compactTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  jumpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
  },
  stripDivider: {
    width: 1,
    height: 22,
    marginHorizontal: 2,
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
  assistantAuthorInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
