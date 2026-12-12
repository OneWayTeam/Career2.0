import { FileText, X } from 'lucide-react';
import { type ComponentPropsWithoutRef, useEffect, useRef } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';

interface LegalDocumentsDialogProps {
  open: boolean;
  onClose: () => void;
}

function SafeLink({ href, ...props }: ComponentPropsWithoutRef<'a'> & { href: string }) {
  const hasRouter = useInRouterContext();
  if (hasRouter && href.startsWith('/') && !/^[/\\]{2}/.test(href)) {
    return <Link to={href} {...props} />;
  }
  return <a href={href} {...props} />;
}

const LEGAL_DOCUMENTS = [
  {
    id: 'privacy-policy',
    title: 'Политика обработки персональных данных',
    summary:
      'Описывает состав данных ученика и законного представителя, цели расчёта образовательного маршрута, сроки хранения и порядок отзыва согласия в личном кабинете.',
  },
  {
    id: 'minor-consent',
    title: 'Согласие законного представителя',
    summary:
      'Для несовершеннолетних участников профориентации и онлайн-проб предусмотрено подтверждение родителя по безопасному коду доступа с возможностью управления согласиями.',
  },
  {
    id: 'ai-notice',
    title: 'Уведомление о рекомендательных подсказках',
    summary:
      'Подсказки навигатора по специальностям Колледжа СПО ГУАП носят справочный характер и не заменяют официальные правила приёмной кампании учебного заведения.',
  },
] as const;

export function LegalDocumentsDialog({ open, onClose }: LegalDocumentsDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="rj-legal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="rj-legal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rj-legal-dialog-title"
      >
        <div className="rj-legal-dialog-head">
          <div className="rj-legal-dialog-title-row">
            <FileText size={20} strokeWidth={1.75} aria-hidden="true" />
            <h2 id="rj-legal-dialog-title">Правовые документы и сведения о платформе</h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className="rj-legal-close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className="rj-legal-intro">
          Образовательная среда «Карьерный навигатор ГУАП» для школьников 8–11 классов, родителей и
          преподавателей Колледжа СПО ГУАП.
        </p>

        <div className="rj-legal-list">
          {LEGAL_DOCUMENTS.map((doc) => (
            <section key={doc.id} className="rj-legal-item" aria-labelledby={`rj-legal-${doc.id}`}>
              <h3 id={`rj-legal-${doc.id}`}>{doc.title}</h3>
              <p>{doc.summary}</p>
            </section>
          ))}
        </div>

        <div className="rj-legal-links">
          <span>Быстрый доступ</span>
          <div className="rj-legal-link-row">
            <SafeLink href="/login">Войти</SafeLink>
            <SafeLink href="/register">Создать аккаунт</SafeLink>
            <SafeLink href="/forgot-password">Восстановление пароля</SafeLink>
            <SafeLink href="/operator/login">Вход для оператора</SafeLink>
          </div>
        </div>
      </div>
    </div>
  );
}
