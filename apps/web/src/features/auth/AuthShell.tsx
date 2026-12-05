import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { env } from '@/config/env';
import { LANDING_ASSETS } from '@/features/landing/landingData';
import { ThemeSelect } from '@/router/ThemeSelect';
import { BrandLogo } from '@/ui';

interface AuthShellProps {
  mode: 'login' | 'operator' | 'register' | 'forgot';
  children: ReactNode;
}

const SHELL_COPY = {
  login: {
    eyebrow: 'Единый вход · Навигатор 2.0',
    title: 'Возвращайтесь к своей траектории в ГУАП',
    lead: 'Личный прогресс, результаты профпроб и расчёт шансов поступления в Колледж СПО доступны с любого устройства.',
    image: LANDING_ASSETS.campus,
    highlights: [
      'Ученик, родитель, 5 подролей организации и оператор',
      'Безопасная сессия с автоматическим обновлением токена',
      'Синхронизация уведомлений и настроек темы',
    ],
  },
  operator: {
    eyebrow: 'Защищённый контур · 2FA',
    title: 'Операторский доступ к платформе ГУАП',
    lead: 'Верификация образовательных организаций, контроль каталога диагностики и журнал безопасности.',
    image: LANDING_ASSETS.editorialAerospaceLab,
    highlights: [
      'Двухфакторная проверка по 6-значному TOTP-коду',
      'Аудит действий и мониторинг AI-провайдеров',
      'Изолированный маршрут без смешения с публичным входом',
    ],
  },
  register: {
    eyebrow: 'Старт пути · 2 минуты',
    title: 'Выберите свою роль и настройте доступ',
    lead: 'Платформа объединяет абитуриентов 8–11 классов, родителей и преподавателей Колледжа СПО ГУАП.',
    image: LANDING_ASSETS.editorialCampusHall,
    highlights: [
      'Персональная настройка профиля по баллу аттестата (3.00–5.00)',
      'Связка родителя с учеником по безопасному коду доступа',
      'Заявки партнёрских организаций и 5 ролей RBAC',
    ],
  },
  forgot: {
    eyebrow: 'Восстановление доступа',
    title: 'Быстрый возврат в учётную запись',
    lead: 'Укажите электронную почту, использованную при регистрации, и получите ссылку для обновления пароля.',
    image: LANDING_ASSETS.diagnostics,
    highlights: [
      'Письмо со ссылкой приходит в течение нескольких минут',
      'Контроль повторной отправки на том же экране',
      'Сохранение введённой почты при возврате ко входу',
    ],
  },
} as const;

export function AuthShell({ mode, children }: AuthShellProps) {
  const copy = SHELL_COPY[mode];

  return (
    <div className="auth-shell">
      <header className="auth-shell-topbar">
        <div className="auth-shell-topbar-inner">
          <Link to="/" className="ui-app-brand">
            <BrandLogo alt="" size={34} />
            <span>{env.appName}</span>
          </Link>

          <div className="auth-shell-topbar-actions">
            <Link to="/" className="auth-top-home">
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>На главную</span>
            </Link>
            <ThemeSelect />
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="auth-shell-main">
        <div className="auth-shell-grid">
          <aside className="auth-showcase" aria-label="О платформе">
            <div className="auth-showcase-media">
              <img src={copy.image} alt="" decoding="async" />
              <div className="auth-showcase-scrim" aria-hidden="true" />
            </div>

            <div className="auth-showcase-content">
              <span className="auth-showcase-eyebrow">{copy.eyebrow}</span>
              <h2 className="auth-showcase-title">{copy.title}</h2>
              <p className="auth-showcase-lead">{copy.lead}</p>

              <ul className="auth-showcase-list">
                {copy.highlights.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={16} strokeWidth={1.85} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="auth-shell-form-col">{children}</div>
        </div>
      </main>
    </div>
  );
}
