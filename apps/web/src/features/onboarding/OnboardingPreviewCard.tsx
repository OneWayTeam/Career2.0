import { Sparkles } from 'lucide-react';
import { parseCertificateGpa } from '@/services/studentRepository';
import { Badge, Card } from '@/ui';
import type { OnboardingFormFields } from './onboardingConstants';

interface OnboardingPreviewCardProps {
  values: OnboardingFormFields;
  mode: 'onboarding' | 'setup';
}

export function OnboardingPreviewCard({ values, mode }: OnboardingPreviewCardProps) {
  const parsed = parseCertificateGpa(values.gpaText);
  const validGpa = parsed !== null && parsed >= 3 && parsed <= 5 ? parsed : null;
  const gpaPercent = validGpa !== null ? Math.round(((validGpa - 3) / 2) * 100) : 0;

  return (
    <aside className="onboarding-aside" aria-label="Предпросмотр профиля школьника">
      <Card variant="goal">
        <div className="onboarding-section">
          <div className="onboarding-preview-top">
            <Badge tone="brand">
              {mode === 'onboarding' ? 'Предпросмотр анкеты' : 'Профиль абитуриента'}
            </Badge>
            <span className="onboarding-xp-pill">
              <Sparkles size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>{mode === 'onboarding' ? '+100 XP при сохранении' : 'СПО ГУАП'}</span>
            </span>
          </div>

          <div className="onboarding-preview-summary">
            <strong>{values.gradeOrCourse || '9 класс'}</strong>
            <span>
              {[values.city, values.region].filter(Boolean).join(' · ') || 'Город не указан'}
            </span>
          </div>

          <div className="onboarding-preview-gpa">
            <div className="onboarding-row-header">
              <span>Шкала аттестата (3.00–5.00)</span>
              <output>{validGpa !== null ? `${validGpa.toFixed(2)} / 5.00` : '—'}</output>
            </div>
            <div className="onboarding-gauge-track" aria-hidden="true">
              <div className="onboarding-gauge-fill" style={{ inlineSize: `${gpaPercent}%` }} />
            </div>
          </div>

          <div className="onboarding-preview-interests">
            <span className="onboarding-preview-label">Выбранные направления</span>
            {values.interests.length > 0 ? (
              <div className="onboarding-preview-tags">
                {values.interests.map((item) => (
                  <span key={item} className="onboarding-preview-chip">
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="onboarding-preview-empty">Выберите хотя бы одно направление</p>
            )}
          </div>
        </div>
      </Card>
    </aside>
  );
}
