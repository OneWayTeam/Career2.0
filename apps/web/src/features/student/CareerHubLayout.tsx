import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CareerHubTabs, type CareerHubTabKey } from './CareerHubTabs';
import './career-hub.css';

function resolveTab(pathname: string): CareerHubTabKey {
  if (pathname.startsWith('/student/calculator')) return 'calculator';
  if (pathname.startsWith('/student/matching')) return 'matching';
  if (pathname.startsWith('/student/admission-analytics')) return 'analytics';
  return 'specialties';
}

export function CareerHubLayout({
  activeTab,
  children,
}: {
  activeTab?: CareerHubTabKey;
  children?: ReactNode;
}) {
  const { pathname } = useLocation();
  const selectedTab = activeTab ?? resolveTab(pathname);

  return (
    <div className="student-workspace career-hub" data-testid="career-hub-layout">
      <header className="career-hub__header">
        <div>
          <p className="career-hub__eyebrow">Колледж (ФПТИ) СПО ГУАП</p>
          <h1>Поступление</h1>
          <p className="student-page-subtitle">
            Специальности, расчёт шансов по аттестату и аналитика приёмной кампании
          </p>
        </div>
        <CareerHubTabs activeTab={selectedTab} />
      </header>
      <div className="career-hub__panel">{children ?? <Outlet />}</div>
    </div>
  );
}
