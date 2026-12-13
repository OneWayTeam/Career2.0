import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { env } from '@/config/env';
import { homeFor } from '@/router/roles';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme/ThemeProvider';
import { BrandLogo } from '@/ui';

interface LandingSiteHeaderProps {
  visible: boolean;
  onNavigateSection?: (id: string) => void;
  onOpenLegal?: () => void;
}

function SafeLink({ href, ...props }: React.ComponentPropsWithoutRef<'a'> & { href: string }) {
  const hasRouter = useInRouterContext();
  if (hasRouter && href.startsWith('/') && !/^[/\\]{2}/.test(href)) {
    return <Link to={href} {...props} />;
  }
  return <a href={href} {...props} />;
}

export function LandingSiteHeader({
  visible,
  onNavigateSection,
  onOpenLegal,
}: LandingSiteHeaderProps) {
  const user = useAuthStore((state) => state.user);
  const { resolvedMode, setMode } = useTheme();
  const nextMode = resolvedMode === 'dark' ? 'light' : 'dark';
  const themeLabel =
    resolvedMode === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему';

  const handleAnchor = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigateSection) return;
    event.preventDefault();
    onNavigateSection(id);
  };

  return (
    <header
      className="story-site-header"
      data-header-visible={visible ? 'true' : 'false'}
      aria-hidden={visible ? undefined : true}
    >
      <div className="story-site-header-inner">
        <a
          href="#opening"
          className="story-site-brand"
          tabIndex={visible ? 0 : -1}
          onClick={handleAnchor('opening')}
        >
          <BrandLogo alt="" size={32} />
          <span>{env.appName}</span>
        </a>

        <nav aria-label="Навигация по разделам" className="story-site-nav">
          <a href="#opening" tabIndex={visible ? 0 : -1} onClick={handleAnchor('opening')}>
            Начало
          </a>
          <a href="#problem" tabIndex={visible ? 0 : -1} onClick={handleAnchor('problem')}>
            Препятствия
          </a>
          <a
            href="#capabilities"
            tabIndex={visible ? 0 : -1}
            onClick={handleAnchor('capabilities')}
          >
            Возможности
          </a>
          <a href="#route-story" tabIndex={visible ? 0 : -1} onClick={handleAnchor('route-story')}>
            Маршрут
          </a>
          <a href="#product-cta" tabIndex={visible ? 0 : -1} onClick={handleAnchor('product-cta')}>
            Поступление
          </a>
        </nav>

        <button
          type="button"
          className="story-site-legal-link"
          tabIndex={visible ? 0 : -1}
          onClick={onOpenLegal}
        >
          Правовые документы
        </button>

        <div className="story-site-actions">
          <button
            type="button"
            className="rj-theme-toggle"
            aria-label={themeLabel}
            title={themeLabel}
            tabIndex={visible ? 0 : -1}
            onClick={() => setMode(nextMode)}
          >
            {resolvedMode === 'dark' ? (
              <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {user ? (
            <SafeLink
              href={homeFor(user.role)}
              className="story-site-btn story-site-btn-primary"
              tabIndex={visible ? 0 : -1}
            >
              Войти в кабинет
            </SafeLink>
          ) : (
            <>
              <SafeLink
                href="/login"
                className="story-site-btn story-site-btn-ghost"
                tabIndex={visible ? 0 : -1}
              >
                Войти
              </SafeLink>
              <SafeLink
                href="/register"
                className="story-site-btn story-site-btn-primary"
                tabIndex={visible ? 0 : -1}
              >
                Создать аккаунт
              </SafeLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
