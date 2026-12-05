import { Menu } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { BrandLogo } from './brand';
import { Button } from './controls';
import { Drawer } from './Dialog';

interface NavItem {
  href: string;
  label: string;
  icon?: ReactNode;
  current?: 'page' | 'location';
}

interface AppLayoutProps {
  appName: string;
  navItems: readonly NavItem[];
  actions?: ReactNode;
  children: ReactNode;
}

export function AppLayout({ appName, navItems, actions, children }: AppLayoutProps) {
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (!navOpen) return;
    const desktop = window.matchMedia('(min-width: 56rem)');
    const onResize = () => {
      if (desktop.matches) setNavOpen(false);
    };
    desktop.addEventListener('change', onResize);
    return () => desktop.removeEventListener('change', onResize);
  }, [navOpen]);

  const navigation = (
    <nav aria-label="Основная навигация" className="ui-nav">
      {navItems.map(({ href, label, icon, current }) => (
        <a key={href} href={href} aria-current={current} onClick={() => setNavOpen(false)}>
          {icon && <span aria-hidden="true">{icon}</span>}
          {label}
        </a>
      ))}
    </nav>
  );

  return (
    <div className="ui-layout">
      <a className="ui-skip-link" href="#main-content">
        К содержанию
      </a>
      <header className="ui-topbar">
        <Button
          className="ui-menu-trigger"
          variant="quiet"
          iconOnly
          aria-label="Открыть меню"
          aria-haspopup="dialog"
          aria-expanded={navOpen}
          onClick={() => setNavOpen(true)}
        >
          <Menu size={24} strokeWidth={1.75} aria-hidden="true" />
        </Button>
        <a href="/" className="ui-app-brand">
          <BrandLogo alt="" />
          <span>{appName}</span>
        </a>
        {actions && <div className="ui-topbar-actions">{actions}</div>}
      </header>
      <aside className="ui-sidebar">{navigation}</aside>
      <Drawer title="Разделы" open={navOpen} onClose={() => setNavOpen(false)} side="start">
        {navigation}
      </Drawer>
      <main className="ui-main" id="main-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
