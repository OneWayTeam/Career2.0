import type { Specialty } from '@career-nav/shared-types';
import { Badge } from '@/ui';
import { getAvailability, getSpecialtyPresentation } from './careerSpecialtyData';

export function SpecialtyQuota({ specialty }: { specialty: Specialty }) {
  const { paidSeats } = getSpecialtyPresentation(specialty);
  const availability = getAvailability(specialty);
  return (
    <div className="specialty-quota" data-testid={`specialty-quota-${specialty.code}`}>
      {availability.label && <Badge tone={availability.tone}>{availability.label}</Badge>}
      <dl className="specialty-quota__grid">
        <div>
          <dt>Бюджет</dt>
          {specialty.budgetPlaces > 0 ? (
            <dd>
              <strong>{specialty.budgetPlaces} мест</strong>
              <span>Балл аттестата: {specialty.cutoffScoreLastYear.toFixed(2)}</span>
            </dd>
          ) : (
            <dd>
              <strong>нет мест</strong>
            </dd>
          )}
        </div>
        <div>
          <dt>Контракт</dt>
          {paidSeats > 0 ? (
            <dd>
              <strong>{paidSeats} мест</strong>
              <span>Балл аттестата: {(specialty.cutoffPaidGpa ?? 3).toFixed(2)}</span>
            </dd>
          ) : (
            <dd>
              <strong>нет мест</strong>
            </dd>
          )}
        </div>
      </dl>
    </div>
  );
}
