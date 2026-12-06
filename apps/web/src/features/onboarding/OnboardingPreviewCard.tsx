import { parseCertificateGpa } from '@/services/studentRepository';
import type { OnboardingFormFields } from './onboardingConstants';

interface OnboardingPreviewCardProps {
  values: OnboardingFormFields;
  mode: 'onboarding' | 'setup';
}

function getGpaBand(gpa: number | null): { label: string; tone: 'high' | 'mid' | 'base' } {
  if (gpa === null) {
    return { label: 'Балл не указан', tone: 'base' };
  }
  if (gpa >= 4.65) {
    return { label: 'Высокий ориентир на бюджет', tone: 'high' };
  }
  if (gpa >= 4.2) {
    return { label: 'Уверенный конкурсный уровень', tone: 'mid' };
  }
  return { label: 'Базовый ориентир к поступлению', tone: 'base' };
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
      .join(', ') || 'Не указан';

  return (
    <aside className="onboarding-aside" aria-label="Предпросмотр профиля школьника">
      <div className="onboarding-summary-card">
        <div className="onboarding-summary-head">
          <h2>Сводка профиля</h2>
          <span className="onboarding-summary-status">
            {mode === 'onboarding' ? 'Первичная настройка' : 'Колледж СПО'}
          </span>
        </div>

        <dl className="onboarding-summary-list">
          <div>
            <dt>Класс или курс</dt>
            <dd>{values.gradeOrCourse || 'Не выбран'}</dd>
          </div>
          <div>
            <dt>Город и регион</dt>
            <dd>{locationText}</dd>
          </div>
        </dl>

        <div className="onboarding-preview-gpa">
          <div className="onboarding-row-header">
            <span>Средний балл аттестата</span>
            <output className="onboarding-gpa-value">
              {validGpa !== null ? validGpa.toFixed(2) : '—'}
            </output>
          </div>
          <div className="onboarding-gauge-track" aria-hidden="true">
            <div className="onboarding-gauge-fill" style={{ inlineSize: `${gpaPercent}%` }} />
          </div>
          <p className="onboarding-band-note" data-band={band.tone}>
            {band.label}
          </p>
        </div>

        <div className="onboarding-preview-interests">
          <span className="onboarding-preview-label">Направления ({values.interests.length})</span>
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
    </aside>
  );
}
