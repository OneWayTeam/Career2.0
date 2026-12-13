import { useNavigate } from 'react-router-dom';
import { SegmentedTabs } from '@/ui';

export type CareerHubTabKey = 'specialties' | 'calculator' | 'matching' | 'analytics';

export const CAREER_HUB_TABS: ReadonlyArray<{
  value: CareerHubTabKey;
  label: string;
  href: string;
}> = [
  { value: 'specialties', label: 'Специальности', href: '/student/specialties' },
  { value: 'calculator', label: 'Калькулятор', href: '/student/calculator' },
  { value: 'matching', label: 'Подбор', href: '/student/matching' },
  { value: 'analytics', label: 'Аналитика', href: '/student/admission-analytics' },
] as const;

export function CareerHubTabs({ activeTab }: { activeTab: CareerHubTabKey }) {
  const navigate = useNavigate();

  return (
    <div className="career-hub-tabs" data-testid="career-hub-tabs">
      <SegmentedTabs
        label="Разделы хаба «Поступление»"
        tabs={CAREER_HUB_TABS.map(({ value, label }) => ({ value, label }))}
        value={activeTab}
        onChange={(value) => {
          const target = CAREER_HUB_TABS.find((tab) => tab.value === value);
          if (target && target.value !== activeTab) navigate(target.href);
        }}
      />
    </div>
  );
}
