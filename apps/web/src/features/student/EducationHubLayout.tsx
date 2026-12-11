import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { EducationHubTabs, type EducationHubTabKey } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';
import './education-hub.css';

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
      <header className="edu-hub-header">
        <div className="edu-hub-header-copy">
          <h1>Обучение и профориентация</h1>
          <p className="student-page-subtitle">
            Профпробы, адаптивная диагностика и карта компетенций Колледжа ГУАП
          </p>
        </div>

        <EducationHubTabs activeTab={resolvedTab} />
      </header>

      <div key={resolvedTab} className="edu-hub-panel">
        {children ?? <Outlet />}
      </div>
    </div>
  );
}
