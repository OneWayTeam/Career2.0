import { matchLocalNavigationScript, normalizeNaviQuery } from '@career-nav/domain';
import type { AiChatMessage } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Send, Sparkles, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { naviRepository } from '@/services/naviRepository';
import { BrandLogo, Button, Modal } from '@/ui';
import './navi.css';

export const NAVI_QUICK_COMMANDS = [
  { label: 'Калькулятор аттестата', prompt: 'Где открыть калькулятор аттестата?' },
  { label: 'Профпробы', prompt: 'Как открыть профпробы?' },
  { label: 'Подбор СПО', prompt: 'Помоги подобрать специальность СПО' },
] as const;
export const NAVI_POPULAR_QUESTIONS = [
  'Как повысить шансы на бюджет?',
  'Какие документы нужны для поступления?',
  'Как сравнить специальности?',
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
      <p>{message.content}</p>
      {message.structuredPlan && message.structuredPlan.length > 0 && (
        <ol className="navi-plan">
          {message.structuredPlan.map((step) => (
            <li key={`${step.order}-${step.title}`}>
              <span>{step.order}</span>
              <div>
                <strong>{step.title}</strong>
                <small>{step.timeframe}</small>
              </div>
              {step.actionRoute && (
                <Link to={step.actionRoute} aria-label={`Перейти: ${step.title}`}>
                  <ArrowRight size={17} />
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

export function AiAssistantPage() {
  const initial = useQuery({
    queryKey: ['student', 'navi', 'latest'],
    queryFn: ({ signal }) => naviRepository.loadLatest(signal),
  });
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string>();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const repeatCountsRef = useRef(new Map<string, number>());
  useEffect(() => {
    if (initial.data) {
      setMessages(initial.data.messages);
      setThreadId(initial.data.thread?.id);
    }
  }, [initial.data]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  async function send(prompt = input) {
    const value = prompt.trim();
    if (value.length < 2 || sending) return;
    inputRef.current?.blur();
    setInput('');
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
    setSending(true);
    try {
      const response = await naviRepository.sendMessage(value, threadId);
      setThreadId(response.threadId);
      setMessages((current) => [...current, response.userMessage, response.assistantMessage]);
    } finally {
      setSending(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void send();
  }
  async function clearConversation() {
    await naviRepository.clear(threadId);
    setMessages([]);
    setThreadId(undefined);
    repeatCountsRef.current.clear();
    setClearOpen(false);
  }

  return (
    <div className="navi-page" data-testid="ai-assistant-page">
      <header className="navi-header" data-testid="navi-header">
        <div className="navi-header__identity">
          <BrandLogo size={34} alt="" />
          <div>
            <h1>
              Нави <span>· Консультант Колледжа ГУАП</span>
            </h1>
            <p>
              <i /> На связи
            </p>
          </div>
        </div>
        <Button
          variant="quiet"
          iconOnly
          aria-label="Очистить диалог"
          onClick={() => setClearOpen(true)}
        >
          <Trash2 size={19} />
        </Button>
      </header>
      <div className="navi-feed" aria-live="polite">
        {initial.isLoading && <p>Загружаем диалог…</p>}
        {messages.length === 0 && !initial.isLoading && (
          <div className="navi-welcome">
            <Sparkles size={28} />
            <h2>С чего начнём?</h2>
            <p>Спросите о специальностях, аттестате или следующем шаге маршрута.</p>
          </div>
        )}
        {messages.map((message) => (
          <MessageCard key={message.id} message={message} />
        ))}
        {sending && (
          <div className="navi-generating" role="status">
            <span />
            <span />
            <span /> Нави готовит ответ
          </div>
        )}
        <div ref={endRef} />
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
        <form onSubmit={submit}>
          <label htmlFor="navi-input">Сообщение Нави</label>
          <textarea
            ref={inputRef}
            id="navi-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Например: как оценить шансы на бюджет?"
            rows={2}
          />
          <Button
            type="submit"
            iconOnly
            aria-label="Отправить сообщение"
            disabled={sending || input.trim().length < 2}
          >
            <Send size={19} />
          </Button>
        </form>
      </div>
      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Очистить диалог?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setClearOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" onClick={() => void clearConversation()}>
              Очистить
            </Button>
          </>
        }
      >
        <p>Сообщения текущего диалога будут удалены. Это действие нельзя отменить.</p>
      </Modal>
    </div>
  );
}
