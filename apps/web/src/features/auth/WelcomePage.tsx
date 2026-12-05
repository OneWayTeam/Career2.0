import type { OrgSubRole } from '@career-nav/shared-types';
import { BookOpen, Check, ClipboardList, GraduationCap, House } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { homeFor } from '@/router/roles';
import { ThemeSelect } from '@/router/ThemeSelect';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { AppLayout, Card, FilterChips, HeroBanner, useToast } from '@/ui';
import {
  DEMO_ROLE_CARDS,
  type DemoRoleCard,
  ORG_SUB_ROLES,
  formatAuthError,
} from './demoAccounts';
import './auth.css';

const SECTIONS = [
  {
    image: 'college',
    title: 'Колледж ГУАП',
    description: 'Специальности СПО и условия поступления после 9-го и 11-го классов',
    icon: GraduationCap,
  },
  {
    image: 'trials',
    title: 'Онлайн-профпробы',
    description: 'Практические задания для знакомства с профессиями',
    icon: BookOpen,
  },
  {
    image: 'diagnostics',
    title: 'Профориентационная диагностика',
    description: 'Интересы и сильные стороны для выбора направления обучения',
    icon: ClipboardList,
  },
] as const;

const PREVIEW_STEPS = [
  { key: 'diagnostics', label: 'Диагностика', state: 'done' },
  { key: 'trials', label: 'Профпробы', state: 'active' },
  { key: 'admission', label: 'Колледж ГУАП', state: 'upcoming' },
] as const;

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function getHash() {
  return window.location.hash;
}

export function WelcomePage() {
  const hash = useSyncExternalStore(subscribeToHash, getHash);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const activeOrgSubRole = useAuthStore((state) => state.activeOrgSubRole);

  function enterDemo(card: DemoRoleCard, subRole?: OrgSubRole) {
    if (isDemoMode) {
      try {
        switchDemoRole(card.role, subRole ?? card.defaultSubRole);
        navigate(homeFor(card.role));
      } catch (error) {
        showToast({ tone: 'error', message: formatAuthError(error) });
      }
      return;
    }

    const target = card.role === 'PLATFORM_ADMIN' ? '/operator/login' : '/login';
    navigate(target, { state: { prefillEmail: card.email } });
  }

  function enterOrgSubRole(subRole: OrgSubRole) {
    const orgCard = DEMO_ROLE_CARDS.find((item) => item.role === 'ORGANIZATION');
    if (orgCard) enterDemo(orgCard, subRole);
  }

  return (
    <AppLayout
      appName={env.appName}
      navItems={[
        {
          href: '#overview',
          label: 'Обзор',
          icon: <House size={20} strokeWidth={1.75} />,
          current: !hash || hash === '#overview' ? 'location' : undefined,
        },
        ...SECTIONS.map(({ image, title, icon: Icon }) => ({
          href: `#${image}`,
          label: title,
          icon: <Icon size={20} strokeWidth={1.75} />,
          current: hash === `#${image}` ? ('location' as const) : undefined,
        })),
      ]}
      actions={<ThemeSelect />}
    >
      <div className="auth-welcome">
        <section id="overview" tabIndex={-1}>
          <HeroBanner
            image="campus"
            heading="h1"
            title="Карьерный навигатор ГУАП"
            description="Адаптивная диагностика, профпробы и расчёт шансов поступления в Колледж СПО ГУАП по среднему баллу аттестата (3.00–5.00)"
          >
            <div className="auth-hero-badges">
              <span className="auth-hero-pill">Колледж ГУАП · Навигатор 2.0</span>
              <span className="auth-hero-pill">Приём СПО 2026</span>
            </div>

            <div className="auth-telemetry">
              <div className="auth-telemetry-header">
                <span className="auth-telemetry-code">09.02.07</span>
                <span>09.02.07 · 99% готовность · аттестат 4.65 / 4.68</span>
              </div>
              <div className="auth-telemetry-track" aria-hidden="true">
                <div className="auth-telemetry-fill" />
              </div>
              <div className="auth-route-strip" aria-hidden="true">
                {PREVIEW_STEPS.map((step, index) => (
                  <div key={step.key} style={{ display: 'contents' }}>
                    <span className="auth-route-node" data-state={step.state}>
                      <span className="auth-route-dot">
                        {step.state === 'done' && <Check size={10} strokeWidth={2.5} />}
                      </span>
                      <span>{step.label}</span>
                    </span>
                    {index < PREVIEW_STEPS.length - 1 && (
                      <span
                        className="auth-route-connector"
                        data-done={step.state === 'done' ? 'true' : undefined}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="auth-hero-actions">
              <Link to="/login" className="auth-hero-cta web-home-login">
                Войти в кабинет
              </Link>
              <Link to="/register" className="auth-hero-cta" data-variant="ghost">
                Создать аккаунт
              </Link>
            </div>
          </HeroBanner>
        </section>

        <Card>
          <div className="auth-demo-panel">
            <div className="auth-demo-header">
              <h2>Быстрый демо-вход</h2>
              <p>
                {isDemoMode
                  ? 'Мгновенный вход в любую из 4 ролей и 5 подролей организации'
                  : 'Переход на форму входа с подстановкой роли'}
              </p>
            </div>

            <div className="auth-demo-grid">
              {DEMO_ROLE_CARDS.map((card) => {
                const { Icon } = card;
                return (
                  <button
                    key={card.key}
                    type="button"
                    className="auth-demo-tile"
                    data-tone={card.tone}
                    onClick={() => enterDemo(card)}
                  >
                    <span className="auth-demo-icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={1.75} />
                    </span>
                    <span className="auth-demo-copy">
                      <strong>{card.label}</strong>
                      <span>{card.subtitle}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="auth-subroles">
              <p className="auth-subroles-label">Подроли кабинета организации</p>
              <FilterChips
                label="Подроли организации"
                options={ORG_SUB_ROLES}
                value={activeOrgSubRole ? [activeOrgSubRole] : []}
                onChange={(next) => {
                  const selected = next.at(-1);
                  if (selected) enterOrgSubRole(selected as OrgSubRole);
                }}
              />
            </div>
          </div>
        </Card>

        <div className="web-home-sections">
          {SECTIONS.map(({ image, title, description }) => (
            <section key={image} id={image} tabIndex={-1}>
              <HeroBanner image={image} title={title} description={description} />
            </section>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
