import {
  ArrowLeft,
  Compass,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { env } from '@/config/env';
import { STORY_ASSETS } from '@/features/landing/storyData';
import { ThemeSelect } from '@/router/ThemeSelect';
import { BrandLogo } from '@/ui';
import './auth.css';

interface AuthShellProps {
  mode: 'login' | 'operator' | 'register' | 'forgot';
  children: ReactNode;
}

const LOGIN_STAGES = [
  {
    Icon: Compass,
    title: 'Диагностика интересов',
    detail: 'Живой профиль склонностей без шаблонных анкет',
  },
  {
    Icon: Sparkles,
    title: 'Профпробы в лабораториях',
    detail: 'Практика по ИТ, беспилотным системам и кибербезопасности',
  },
  {
    Icon: GraduationCap,
    title: 'Поступление в Колледж ГУАП',
    detail: 'Честный расчёт шансов по среднему баллу аттестата 3.00–5.00',
  },
] as const;

const RECOVERY_STEPS = [
  {
    Icon: Mail,
    title: 'Укажите почту аккаунта',
    detail: 'Ту же электронную почту, с которой вы регистрировались в навигаторе.',
  },
  {
    Icon: KeyRound,
    title: 'Откройте письмо со ссылкой',
    detail: 'Ссылка придёт в течение нескольких минут — загляните во «Входящие» или «Спам».',
  },
  {
    Icon: ShieldCheck,
    title: 'Задайте новый пароль и вернитесь',
    detail: 'Ваш прогресс, результаты профпроб и маршрутные цели останутся на месте.',
  },
] as const;

export function AuthShell({ mode, children }: AuthShellProps) {
  const showModeSwitch = mode === 'login' || mode === 'register';

  return (
    <div className="auth-shell" data-auth-mode={mode}>
      <div className="auth-ambient" aria-hidden="true">
        <div className="auth-ambient-glow auth-ambient-cobalt" />
        <div className="auth-ambient-glow auth-ambient-raspberry" />
        <svg className="auth-ambient-arc" viewBox="0 0 1200 600" preserveAspectRatio="none">
          <path d="M -40 480 C 260 440, 420 120, 760 220 C 980 280, 1080 120, 1260 60" />
        </svg>
      </div>

      <header className="auth-topbar">
        <div className="auth-topbar-inner">
          <Link to="/" className="auth-brand">
            <BrandLogo alt="" size={34} />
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
              <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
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
                  Продолжайте свой маршрут к инженерной и ИТ-профессии
                </h2>
                <p className="auth-editorial-lead">
                  Все пройденные пробы, рекомендации по специальностям и прогноз поступления по
                  среднему баллу аттестата сохраняются в вашем личном пространстве.
                </p>
              </div>

              <figure className="auth-editorial-visual">
                <img
                  src={STORY_ASSETS.campusHall}
                  alt="Атриум технологического университета ГУАП"
                  width={1376}
                  height={768}
                  decoding="async"
                />
                <div className="auth-editorial-scrim" aria-hidden="true" />
                <figcaption className="auth-editorial-track">
                  {LOGIN_STAGES.map(({ Icon, title, detail }) => (
                    <div key={title} className="auth-track-item">
                      <span className="auth-track-node" aria-hidden="true">
                        <Icon size={16} strokeWidth={1.85} />
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <span>{detail}</span>
                      </div>
                    </div>
                  ))}
                </figcaption>
              </figure>
            </aside>

            <div className="auth-stage-slot">{children}</div>
          </div>
        )}

        {mode === 'operator' && <div className="auth-centered-layout">{children}</div>}

        {mode === 'register' && <div className="auth-register-layout">{children}</div>}

        {mode === 'forgot' && (
          <div className="auth-forgot-layout">
            <aside className="auth-recovery-guide" aria-label="Как проходит восстановление">
              <p className="auth-editorial-kicker">Поддержка доступа</p>
              <h2 className="auth-editorial-title">Вернём доступ за пару минут</h2>
              <p className="auth-editorial-lead">
                Восстановление не затрагивает ваш прогресс, портфолио профпроб и настройки профиля.
              </p>

              <ol className="auth-recovery-steps">
                {RECOVERY_STEPS.map(({ Icon, title, detail }) => (
                  <li key={title} className="auth-recovery-step">
                    <span className="auth-recovery-step-icon" aria-hidden="true">
                      <Icon size={18} strokeWidth={1.85} />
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
