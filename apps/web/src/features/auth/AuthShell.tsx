import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { env } from '@/config/env';
import { ThemeSelect } from '@/router/ThemeSelect';
import { BrandLogo } from '@/ui';
import { AuthRocketOrbitSvg, AuthSkyBackdropSvg } from './AuthAerospaceArt';
import './auth.css';

interface AuthShellProps {
  mode: 'login' | 'operator' | 'register' | 'forgot' | 'reset';
  children: ReactNode;
}

const LOGIN_LEDGER = [
  {
    title: 'Диагностика склонностей',
    detail: 'Адаптивные вопросы без шаблонных тестов и лишних анкет',
  },
  {
    title: 'Практические профпробы',
    detail: 'Задачи из лабораторий ИТ, беспилотных систем и приборостроения',
  },
  {
    title: 'Конкурс аттестатов СПО',
    detail: 'Реалистичный ориентир на бюджетные и договорные места Колледжа ГУАП',
  },
] as const;

const RECOVERY_STEPS = [
  {
    step: '01',
    title: 'Укажите почту аккаунта',
    detail: 'Ту же электронную почту, с которой вы регистрировались в навигаторе.',
  },
  {
    step: '02',
    title: 'Откройте письмо со ссылкой',
    detail: 'Ссылка придёт в течение нескольких минут — загляните во «Входящие» или «Спам».',
  },
  {
    step: '03',
    title: 'Задайте новый пароль и вернитесь',
    detail: 'Ваш прогресс, результаты профпроб и маршрутные цели останутся на месте.',
  },
] as const;

export function AuthShell({ mode, children }: AuthShellProps) {
  const showModeSwitch = mode === 'login' || mode === 'register';

  return (
    <div className="auth-shell" data-auth-mode={mode}>
      <AuthSkyBackdropSvg />

      <header className="auth-topbar">
        <div className="auth-topbar-inner">
          <Link to="/" className="auth-brand">
            <BrandLogo alt="" size={32} />
            <span className="auth-brand-copy">
              <strong>{env.appName}</strong>
              <small>Колледж СПО</small>
            </span>
          </Link>

          {showModeSwitch && (
            <nav className="auth-mode-switch" aria-label="Переключение входа и регистрации">
              <Link
                to="/login"
                className="auth-mode-tab"
                aria-current={mode === 'login' ? 'page' : undefined}
              >
                Вход
              </Link>
              <Link
                to="/register"
                className="auth-mode-tab"
                aria-current={mode === 'register' ? 'page' : undefined}
              >
                Регистрация
              </Link>
            </nav>
          )}

          <div className="auth-topbar-actions">
            <Link to="/" className="auth-home-pill">
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>На главную</span>
            </Link>
            <ThemeSelect />
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="auth-main">
        {mode === 'login' && (
          <div className="auth-login-layout">
            <aside className="auth-editorial" aria-label="О платформе">
              <div className="auth-editorial-copy">
                <p className="auth-editorial-kicker">Колледж ГУАП · Санкт-Петербург</p>
                <h2 className="auth-editorial-title">
                  Единый кабинет для выбора специальности и поступления
                </h2>
                <p className="auth-editorial-lead">
                  Результаты диагностики, выполненные профпробы и персональный маршрут
                  синхронизированы между веб-платформой и мобильным приложением.
                </p>
              </div>

              <div className="auth-editorial-art">
                <AuthRocketOrbitSvg />
              </div>

              <ul className="auth-editorial-ledger">
                {LOGIN_LEDGER.map(({ title, detail }) => (
                  <li key={title}>
                    <strong>{title}</strong>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </aside>

            <div className="auth-stage-slot">{children}</div>
          </div>
        )}

        {mode === 'operator' && <div className="auth-centered-layout">{children}</div>}

        {mode === 'register' && <div className="auth-register-layout">{children}</div>}

        {(mode === 'forgot' || mode === 'reset') && (
          <div className="auth-forgot-layout">
            <aside className="auth-recovery-guide" aria-label="Как проходит восстановление">
              <p className="auth-editorial-kicker">Поддержка доступа</p>
              <h2 className="auth-editorial-title">Вернём доступ за пару минут</h2>
              <p className="auth-editorial-lead">
                Восстановление не затрагивает ваш прогресс, портфолио профпроб и настройки профиля.
              </p>

              <ol className="auth-recovery-steps">
                {RECOVERY_STEPS.map(({ step, title, detail }) => (
                  <li key={step} className="auth-recovery-step">
                    <span className="auth-recovery-step-num" aria-hidden="true">
                      {step}
                    </span>
                    <div>
                      <strong>{title}</strong>
                      <p>{detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </aside>

            <div className="auth-stage-slot">{children}</div>
          </div>
        )}
      </main>
    </div>
  );
}
