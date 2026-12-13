import { memo, type MutableRefObject, useEffect, useRef, useState } from 'react';
import { GpaArcGaugeSvg } from './illustrations/StageArt';
import { SPO_PROGRAMS } from './storyData';

function describeChance(gpa: number): { label: string; detail: string } {
  const coveredBudget = SPO_PROGRAMS.filter((program) => gpa >= Number(program.gpa));
  if (coveredBudget.length === SPO_PROGRAMS.length) {
    return {
      label: 'Высокий шанс на бюджет СПО',
      detail:
        'Пример расчёта: балл покрывает ориентир всех 4 программ таблицы, включая 09.02.07 (от 4.68).',
    };
  }
  if (coveredBudget.length > 0) {
    const codes = coveredBudget.map((program) => program.code).join(', ');
    return {
      label: 'Уверенный конкурс',
      detail: `Пример расчёта: покрывает ориентир ${coveredBudget.length} из ${SPO_PROGRAMS.length} бюджетных программ (${codes}); для 09.02.07 ориентир — от 4.68.`,
    };
  }
  if (gpa >= 3.6) {
    return {
      label: 'Точка роста к зачислению',
      detail:
        'Пример расчёта: ориентир договорных мест — от 3.60; маршрут подскажет предметы и профпробы для усиления балла на бюджет.',
    };
  }
  return {
    label: 'Точка роста к зачислению',
    detail:
      'Пример расчёта: маршрут подскажет предметы и профпробы для укрепления среднего балла аттестата.',
  };
}

interface CapabilitiesGpaDeckProps {
  /** Imperative scroll hook registers its callback here so GPA updates never re-render LandingPage. */
  autoGpaHandlerRef: MutableRefObject<((nextGpa: number) => void) | null>;
}

export const CapabilitiesGpaDeck = memo(function CapabilitiesGpaDeck({
  autoGpaHandlerRef,
}: CapabilitiesGpaDeckProps) {
  const [previewGpa, setPreviewGpa] = useState(4.65);
  const manualGpaLockScrollRef = useRef<number | null>(null);

  useEffect(() => {
    autoGpaHandlerRef.current = (nextGpa: number) => {
      if (manualGpaLockScrollRef.current !== null && typeof window !== 'undefined') {
        if (Math.abs(window.scrollY - manualGpaLockScrollRef.current) < 48) {
          return;
        }
        manualGpaLockScrollRef.current = null;
      }
      setPreviewGpa(nextGpa);
    };
    return () => {
      autoGpaHandlerRef.current = null;
    };
  }, [autoGpaHandlerRef]);

  const chanceVerdict = describeChance(previewGpa);

  return (
    <div className="rj-capabilities-split">
      <div className="rj-programs-panel">
        <div className="rj-programs-ledger" aria-label="Направления Колледжа ГУАП">
          {SPO_PROGRAMS.map((program) => {
            const covered = previewGpa >= Number(program.gpa);
            return (
              <div
                key={program.code}
                className="rj-program-row"
                data-covered={covered ? 'true' : 'false'}
              >
                <span className="rj-program-code">{program.code}</span>
                <span className="rj-program-title">{program.title}</span>
                <span className="rj-program-gpa">от {program.gpa}</span>
              </div>
            );
          })}
        </div>

        <p className="rj-gpa-note">
          Демонстрационный пример на основе ориентиров очного приёма СПО ГУАП на базе 9 классов
          (конкурс предыдущей приёмной кампании).
        </p>
      </div>

      <div className="rj-cap-lane-spacer rj-cap-lane-mid" aria-hidden="true">
        <span className="rj-anchor" data-flight-anchor="cap-mid" />
      </div>

      <div className="rj-gpa-panel">
        <div className="rj-gpa-visual">
          <GpaArcGaugeSvg gpa={previewGpa} />
          <output className="rj-gpa-readout" htmlFor="story-gpa-slider">
            {previewGpa.toFixed(2)}
          </output>
        </div>

        <div className="rj-gpa-control">
          <div className="rj-gpa-label-row">
            <label htmlFor="story-gpa-slider">Средний балл аттестата</label>
            <span className="rj-gpa-range-hint">3.00 — 5.00</span>
          </div>
          <input
            id="story-gpa-slider"
            type="range"
            min={3}
            max={5}
            step={0.05}
            value={previewGpa}
            onChange={(event) => {
              if (typeof window !== 'undefined') {
                manualGpaLockScrollRef.current = window.scrollY;
              }
              setPreviewGpa(Number(event.currentTarget.value));
            }}
            className="rj-gpa-slider"
          />
        </div>

        <div className="rj-gpa-verdict">
          <strong>{chanceVerdict.label}</strong>
          <span>{chanceVerdict.detail}</span>
        </div>
      </div>
    </div>
  );
});
