import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { EducationHubTabs, type EducationHubTabKey } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';

interface EducationHubLayoutProps {
  activeTab?: EducationHubTabKey;
  children?: ReactNode;
}

function resolveEducationHubTab(pathname: string): EducationHubTabKey {
  const normalized = pathname.replace(/\/$/, '');
  if (normalized === '/student/skills' || normalized.startsWith('/student/skills/')) {
    return 'skills';
  }
  if (normalized === '/student/diagnostics' || normalized.startsWith('/student/diagnostics/')) {
    return 'diagnostics';
  }
  return 'trials';
}

export function EducationHubLayout({ activeTab, children }: EducationHubLayoutProps) {
  const { pathname } = useLocation();
  const resolvedTab = activeTab ?? resolveEducationHubTab(pathname);

  return (
    <div
      className="student-workspace diagnostics-page edu-hub-layout"
      data-testid="education-hub-layout"
    >
      <header className="student-page-head">
        <div>
          <h1>Обучение и профориентация</h1>
          <p className="student-page-subtitle">
            Единый хаб профпроб, адаптивной диагностики и карты компетенций Колледжа ГУАП
          </p>
        </div>
      </header>

      <EducationHubTabs activeTab={resolvedTab} />

      <div key={resolvedTab} className="edu-hub-panel">
        {children ?? <Outlet />}
      </div>
    </div>
  );
}
