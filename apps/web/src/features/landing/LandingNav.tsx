import { ArrowRight, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { env } from '@/config/env';
import { homeFor } from '@/router/roles';
import { ThemeSelect } from '@/router/ThemeSelect';
import { useAuthStore } from '@/store/authStore';
import { BrandLogo, Button, Drawer } from '@/ui';
import { LANDING_NAV_LINKS } from './landingData';

interface LandingNavProps {
  activeSection: string;
}

function SafeLink({ href, ...props }: React.ComponentPropsWithoutRef<'a'> & { href: string }) {
  const hasRouter = useInRouterContext();
  if (hasRouter && href.startsWith('/') && !/^[/\\]{2}/.test(href)) {
    return <Link to={href} {...props} />;
  }
  return <a href={href} {...props} />;
}

export function LandingNav({ activeSection }: LandingNavProps) {
  const [navOpen, setNavOpen] = useState(false);
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    if (!navOpen || typeof window.matchMedia !== 'function') return;
    const desktop = window.matchMedia('(min-width: 56rem)');
    const onResize = () => {
      if (desktop.matches) setNavOpen(false);
    };
    desktop.addEventListener('change', onResize);
    return () => desktop.removeEventListener('change', onResize);
  }, [navOpen]);

  const navItems = LANDING_NAV_LINKS.map((item) => {
    const isCurrent = activeSection === item.id;
    return (
      <a
        key={item.id}
        href={item.href}
        className="landing-nav-link"
        aria-current={isCurrent ? 'location' : undefined}
        onClick={() => setNavOpen(false)}
      >
        {item.label}
      </a>
    );
  });

  return (
    <header className="landing-header ui-topbar">
      <div className="landing-header-inner">
        <div className="landing-header-left">
          <Button
            className="ui-menu-trigger"
            variant="quiet"
            iconOnly
            aria-label="Открыть меню"
            aria-haspopup="dialog"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
          >
            <Menu size={22} strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <SafeLink href="/" className="ui-app-brand landing-brand-link">
            <BrandLogo alt="" size={36} />
            <span>{env.appName}</span>
          </SafeLink>
        </div>

        <nav aria-label="Разделы лендинга" className="landing-desktop-nav">
          {navItems}
        </nav>

        <div className="landing-header-actions">
          <ThemeSelect />
          {user ? (
            <SafeLink href={homeFor(user.role)} className="landing-header-btn" data-variant="solid">
              <span>Войти в кабинет</span>
              <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
            </SafeLink>
          ) : (
            <>
              <SafeLink href="/login" className="landing-header-btn" data-variant="ghost">
                Быстрый вход
              </SafeLink>
              <SafeLink href="/register" className="landing-header-btn" data-variant="solid">
                <span>Начать</span>
              </SafeLink>
            </>
          )}
        </div>
      </div>

      <div className="landing-scroll-progress" aria-hidden="true" />

      <Drawer title="Разделы" open={navOpen} onClose={() => setNavOpen(false)} side="start">
        <nav aria-label="Мобильная навигация" className="ui-nav landing-drawer-nav">
          {navItems}
          <div className="landing-drawer-cta">
            {user ? (
              <SafeLink
                href={homeFor(user.role)}
                className="landing-header-btn"
                data-variant="solid"
                onClick={() => setNavOpen(false)}
              >
                Войти в кабинет
              </SafeLink>
            ) : (
              <>
                <SafeLink
                  href="/login"
                  className="landing-header-btn"
                  data-variant="ghost"
                  onClick={() => setNavOpen(false)}
                >
                  Быстрый вход
                </SafeLink>
                <SafeLink
                  href="/register"
                  className="landing-header-btn"
                  data-variant="solid"
                  onClick={() => setNavOpen(false)}
                >
                  Начать
                </SafeLink>
              </>
            )}
          </div>
        </nav>
      </Drawer>
    </header>
  );
}
