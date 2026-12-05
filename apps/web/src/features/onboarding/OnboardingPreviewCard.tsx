import { Award, MapPin, Sparkles } from 'lucide-react';
import { parseCertificateGpa } from '@/services/studentRepository';
import { BrandLogo } from '@/ui';
import type { OnboardingFormFields } from './onboardingConstants';

interface OnboardingPreviewCardProps {
  values: OnboardingFormFields;
  mode: 'onboarding' | 'setup';
}

function getGpaBand(gpa: number | null): { label: string; tone: 'high' | 'mid' | 'base' } {
  if (gpa === null) {
    return { label: 'Укажите балл 3.00–5.00', tone: 'base' };
  }
  if (gpa >= 4.65) {
    return { label: 'Высокий ориентир на бюджет СПО', tone: 'high' };
  }
  if (gpa >= 4.2) {
    return { label: 'Уверенный конкурсный диапазон', tone: 'mid' };
  }
  return { label: 'Точка роста к зачислению', tone: 'base' };
}

export function OnboardingPreviewCard({ values, mode }: OnboardingPreviewCardProps) {
  const parsed = parseCertificateGpa(values.gpaText);
  const validGpa = parsed !== null && parsed >= 3 && parsed <= 5 ? parsed : null;
  const gpaPercent = validGpa !== null ? Math.round(((validGpa - 3) / 2) * 100) : 0;
  const band = getGpaBand(validGpa);
  const locationText =
    [values.city, values.region]
      .map((part) => part.trim())
      .filter((part, idx, arr) => part.length > 0 && arr.indexOf(part) === idx)
      .join(', ') || 'Город не указан';

  return (
    <aside className="onboarding-aside" aria-label="Предпросмотр профиля школьника">
      <div className="onboarding-passport">
        <div className="onboarding-passport-hero">
          <div className="onboarding-passport-top">
            <div className="onboarding-passport-brand">
              <BrandLogo alt="" size={26} />
              <span>{mode === 'onboarding' ? 'Паспорт маршрута' : 'Профиль абитуриента'}</span>
            </div>
            <span className="onboarding-xp-badge">
              <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
              <span>{mode === 'onboarding' ? '+100 XP' : 'СПО ГУАП'}</span>
            </span>
          </div>

          <div className="onboarding-passport-identity">
            <strong>{values.gradeOrCourse || '9 класс'}</strong>
            <span className="onboarding-passport-location">
              <MapPin size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>{locationText}</span>
            </span>
          </div>
        </div>

        <div className="onboarding-passport-body">
          <div className="onboarding-preview-gpa">
            <div className="onboarding-row-header">
              <span>Аттестат (3.00–5.00)</span>
              <output className="onboarding-gpa-value">
                {validGpa !== null ? `${validGpa.toFixed(2)} / 5.00` : '—'}
              </output>
            </div>
            <div className="onboarding-gauge-track" aria-hidden="true">
              <div className="onboarding-gauge-fill" style={{ inlineSize: `${gpaPercent}%` }} />
            </div>
            <div className="onboarding-band-row" data-band={band.tone}>
              <Award size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>{band.label}</span>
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
      </div>
    </aside>
  );
}
