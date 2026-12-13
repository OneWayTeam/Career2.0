import { useNavigate } from 'react-router-dom';
import { SegmentedTabs } from '@/ui';

export type EducationHubTabKey = 'trials' | 'diagnostics' | 'skills';

export const EDUCATION_HUB_TABS: ReadonlyArray<{
  value: EducationHubTabKey;
  label: string;
  href: string;
}> = [
  { value: 'trials', label: 'Профпробы', href: '/student/trials' },
  { value: 'diagnostics', label: 'Диагностика', href: '/student/diagnostics' },
  { value: 'skills', label: 'Навыки', href: '/student/skills' },
] as const;

interface EducationHubTabsProps {
  activeTab: EducationHubTabKey;
}

export function EducationHubTabs({ activeTab }: EducationHubTabsProps) {
  const navigate = useNavigate();

  return (
    <div className="edu-hub-tabs-wrap" data-testid="education-hub-tabs">
      <SegmentedTabs
        label="Разделы хаба «Обучение»"
        tabs={EDUCATION_HUB_TABS.map((tab) => ({ value: tab.value, label: tab.label }))}
        value={activeTab}
        onChange={(nextValue) => {
          const target = EDUCATION_HUB_TABS.find((tab) => tab.value === nextValue);
          if (target && target.value !== activeTab) {
            navigate(target.href);
          }
        }}
      />
    </div>
  );
}
