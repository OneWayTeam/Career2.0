import { matchLocalNavigationScript, normalizeNaviQuery } from '@career-nav/domain';
import type { AiChatMessage } from '@career-nav/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUpRight,
  Award,
  Calculator,
  Compass,
  Cpu,
  GraduationCap,
  Layers,
  type LucideIcon,
  Map as MapIcon,
  Send,
  Trash2,
  TrendingUp,
  UserCircle,
} from 'lucide-react';
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { naviRepository } from '@/services/naviRepository';
import { Button, ErrorState, Modal, useToast } from '@/ui';
import { NaviMarkdown } from './NaviMarkdown';
import './navi.css';

export const NAVI_QUICK_COMMANDS = [
  { label: 'Калькулятор аттестата', prompt: 'Где открыть калькулятор аттестата?' },
  { label: 'Профпробы', prompt: 'Как открыть профпробы?' },
  { label: 'Подбор СПО', prompt: 'Помоги подобрать специальность СПО' },
] as const;
export const NAVI_POPULAR_QUESTIONS = [
  'Сравни мои навыки на графике',
  'Какие документы нужны для поступления?',
  'Посоветуй профпробу под мой профиль',
] as const;

const LOCAL_NAVI_ROUTES: Readonly<Record<string, string>> = {
  AdmissionCalculator: '/student/calculator',
  Trials: '/student/trials',
  Diagnostics: '/student/diagnostics',
  Specialties: '/student/specialties',
  SpecialtyMatching: '/student/matching',
  Roadmap: '/student/roadmap',
  Skills: '/student/skills',
  Settings: '/student/settings',
  Profile: '/student/profile',
  Notifications: '/student/notifications',
};

function getActionIcon(route?: string): LucideIcon {
  if (!route) return Compass;
  if (route.includes('calculator')) return Calculator;
  if (route.includes('trial')) return Cpu;
  if (route.includes('specialt') || route.includes('matching')) return GraduationCap;
  if (route.includes('diagnostic')) return Compass;
  if (route.includes('roadmap')) return MapIcon;
  if (route.includes('skill')) return Layers;
  if (route.includes('profile')) return UserCircle;
  if (route.includes('achiev')) return Award;
  if (route.includes('analytics') || route.includes('market')) return TrendingUp;
  return Compass;
}

function MessageCard({ message }: { message: AiChatMessage }) {
  const isUser = message.sender === 'USER';
  return (
    <article
      className={`navi-message navi-message--${isUser ? 'user' : 'assistant'}`}
      data-testid={`navi-message-${message.id}`}
    >
      <header>
        {isUser ? 'Вы' : 'Нави'}
        <time dateTime={message.createdAt}>
          {new Date(message.createdAt).toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </time>
      </header>
      {isUser ? (
        <p className="navi-message__text">{message.content}</p>
      ) : (
        <NaviMarkdown content={message.content} />
      )}
      {message.structuredPlan && message.structuredPlan.length > 0 && (
        <ol className="navi-plan">
          {message.structuredPlan.map((step) => {
            const Icon = getActionIcon(step.actionRoute);
            const inner = (
              <>
                <span className="navi-plan__badge" aria-hidden="true">
                  <Icon size={16} strokeWidth={1.85} />
                </span>
                <div className="navi-plan__copy">
                  <strong>{step.title}</strong>
                  <small>{step.timeframe}</small>
                </div>
                {step.actionRoute && (
                  <span className="navi-plan__arrow" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={1.85} />
                  </span>
                )}
              </>
            );
            return (
              <li key={`${step.order}-${step.title}`}>
                {step.actionRoute ? (
                  <Link
                    to={step.actionRoute}
                    className="navi-plan__link"
                    aria-label={`Перейти: ${step.title}`}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="navi-plan__static">{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}

export function AiAssistantPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const initial = useQuery({
    queryKey: ['student', 'navi', 'latest'],
    queryFn: ({ signal }) => naviRepository.loadLatest(signal),
  });
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string>();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const repeatCountsRef = useRef(new Map<string, number>());

  useEffect(() => {
    if (initial.data) {
      setMessages(initial.data.messages);
      setThreadId(initial.data.thread?.id);
    }
  }, [initial.data]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const feed = feedRef.current;
    if (feed && typeof feed.scrollTo === 'function') {
      feed.scrollTo({ top: feed.scrollHeight, behavior });
    } else {
      endRef.current?.scrollIntoView({ behavior, block: 'end' });
    }
  }, []);

  useEffect(() => {
    scrollToBottom('smooth');
  }, [messages, sending, scrollToBottom]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  function handleFeedScroll() {
    const feed = feedRef.current;
    if (!feed) return;
    const distanceFromBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
    setShowScrollBottom(distanceFromBottom > 120);
  }

  async function send(prompt = input) {
    const value = prompt.trim();
    if (value.length < 2 || sending) return;
    const isFromInput = prompt === input;
    if (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches) {
      inputRef.current?.blur();
    }
    if (isFromInput) setInput('');
    const normalized = normalizeNaviQuery(value);
    const repeatCount = (repeatCountsRef.current.get(normalized) ?? 0) + 1;
    repeatCountsRef.current.set(normalized, repeatCount);
    const localReply = matchLocalNavigationScript(value, repeatCount);
    if (localReply) {
      const createdAt = new Date().toISOString();
      const localThreadId = threadId ?? 'local-navi-thread';
      setMessages((current) => [
        ...current,
        {
          id: `local-user-${Date.now()}-${repeatCount}`,
          threadId: localThreadId,
          sender: 'USER',
          content: value,
          status: 'SENT',
          createdAt,
        },
        {
          id: `local-assistant-${Date.now()}-${repeatCount}`,
          threadId: localThreadId,
          sender: 'ASSISTANT',
          content: localReply.content,
          structuredPlan: localReply.structuredPlan.map((step) => ({
            ...step,
            actionRoute: step.actionRoute ? LOCAL_NAVI_ROUTES[step.actionRoute] : undefined,
          })),
          status: 'SENT',
          latencyMs: 0,
          createdAt,
        },
      ]);
      return;
    }

    // Immediately show the student's message in the chat while Navi thinks
    const optimisticId = `optimistic-user-${Date.now()}`;
    const optimisticUserMsg: AiChatMessage = {
      id: optimisticId,
      threadId: threadId ?? 'pending-navi-thread',
      sender: 'USER',
      content: value,
      status: 'SENT',
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimisticUserMsg]);
    setSending(true);

    try {
      const response = await naviRepository.sendMessage(value, threadId);
      setThreadId(response.threadId);
      setMessages((current) => [
        ...current.filter((item) => item.id !== optimisticId),
        response.userMessage,
        response.assistantMessage,
      ]);
    } catch (error) {
      setMessages((current) => current.filter((item) => item.id !== optimisticId));
      if (isFromInput) setInput(value);
      const detail =
        error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
          ? error.message
          : null;
      showToast({
        tone: 'error',
        message: detail
          ? `Не удалось отправить сообщение Нави: ${detail}`
          : 'Не удалось отправить сообщение Нави. Попробуйте ещё раз.',
      });
    } finally {
      setSending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  async function clearConversation() {
    if (clearing) return;
    setClearing(true);
    try {
      await queryClient.cancelQueries({ queryKey: ['student', 'navi', 'latest'] });
      await naviRepository.clear(threadId);
      queryClient.setQueryData(['student', 'navi', 'latest'], { thread: null, messages: [] });
      setMessages([]);
      setThreadId(undefined);
      repeatCountsRef.current.clear();
      setClearOpen(false);
      showToast({ tone: 'info', message: 'Диалог очищен' });
    } catch {
      showToast({
        tone: 'error',
        message: 'Не удалось очистить диалог. Попробуйте ещё раз.',
      });
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="navi-page" data-testid="ai-assistant-page">
      <header className="navi-header" data-testid="navi-header">
        <div className="navi-header__identity">
          <div>
            <h1>
              Нави <span>· Консультант Колледжа ГУАП</span>
            </h1>
            <p>
              <i className={sending ? 'is-busy' : undefined} />{' '}
              {sending ? 'Думает над ответом…' : 'На связи'}
            </p>
          </div>
        </div>
        <div className="navi-header__actions">
          <Button
            variant="quiet"
            aria-label="Очистить диалог"
            disabled={clearing || sending}
            onClick={() => setClearOpen(true)}
          >
            <Trash2 size={16} strokeWidth={1.85} aria-hidden="true" />
            <span className="navi-header__clear-text">Новый чат</span>
          </Button>
        </div>
      </header>

      <div className="navi-feed-wrap">
        <div ref={feedRef} className="navi-feed" aria-live="polite" onScroll={handleFeedScroll}>
          {initial.isLoading && <p className="navi-feed__loading">Загружаем диалог…</p>}
          {initial.isError && messages.length === 0 && (
            <ErrorState
              title="Не удалось загрузить историю чата"
              description="Проверьте соединение и попробуйте ещё раз."
              onRetry={() => void initial.refetch()}
            />
          )}
          {messages.length === 0 && !initial.isLoading && !initial.isError && (
            <div className="navi-welcome">
              <Compass size={26} strokeWidth={1.65} />
              <h2>С чего начнём?</h2>
              <p>
                Спросите о специальностях, аттестате, профпробах или попросите сравнить показатели
                на графике.
              </p>
            </div>
          )}
          {messages.map((message) => (
            <MessageCard key={message.id} message={message} />
          ))}
          {sending && (
            <div className="navi-generating" role="status" data-testid="navi-thinking-indicator">
              <span />
              <span />
              <span /> Нави готовит ответ…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {showScrollBottom && (
          <button
            type="button"
            className="navi-scroll-bottom"
            aria-label="Прокрутить к последнему сообщению"
            onClick={() => scrollToBottom('smooth')}
          >
            <ArrowDown size={17} strokeWidth={2} aria-hidden="true" />
            <span>К новым</span>
          </button>
        )}
      </div>

      <div className="navi-composer">
        <div className="navi-quick" data-testid="navi-quick-commands">
          {NAVI_QUICK_COMMANDS.map((item) => (
            <button key={item.label} type="button" onClick={() => void send(item.prompt)}>
              {item.label}
            </button>
          ))}
          {NAVI_POPULAR_QUESTIONS.map((question) => (
            <button key={question} type="button" onClick={() => void send(question)}>
              {question}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="navi-composer__form">
          <div className="navi-composer__field">
            <label htmlFor="navi-input">Сообщение Нави</label>
            <textarea
              ref={inputRef}
              id="navi-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Спросите про специальности, поступление, профпробы или попросите график…"
              rows={1}
            />
            <Button
              type="submit"
              iconOnly
              className="navi-composer__send"
              aria-label="Отправить сообщение"
              disabled={sending || input.trim().length < 2}
            >
              <Send size={18} />
            </Button>
          </div>
          <span className="navi-composer__hint">
            Enter — отправить · Shift+Enter — перенос строки
          </span>
        </form>
      </div>

      <Modal
        open={clearOpen}
        onClose={() => {
          if (!clearing) setClearOpen(false);
        }}
        title="Начать новый диалог?"
        footer={
          <>
            <Button variant="secondary" disabled={clearing} onClick={() => setClearOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={clearing} onClick={() => void clearConversation()}>
              {clearing ? 'Очищаем…' : 'Очистить'}
            </Button>
          </>
        }
      >
        <p>Сообщения текущего диалога будут удалены. Это действие нельзя отменить.</p>
      </Modal>
    </div>
  );
}
