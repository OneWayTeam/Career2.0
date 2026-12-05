import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  Compass,
  Cpu,
  GraduationCap,
  Route as RouteIcon,
  Sparkles,
  Target,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeFor } from '@/router/roles';
import { useAuthStore } from '@/store/authStore';
import { BrandLogo } from '@/ui';
import { FloatingAuthButton } from './FloatingAuthButton';
import {
  INTEREST_WEIGHTS,
  SPO_PROGRAMS,
  STORY_ASSETS,
  STORY_CHECKPOINTS,
  type StoryCheckpoint,
} from './storyData';
import { useStoryChoreography } from './useStoryChoreography';
import './landing.css';

const CHECKPOINT_ICONS = [
  Compass,
  Target,
  Sparkles,
  Cpu,
  BookOpen,
  RouteIcon,
  Calculator,
  Award,
  Check,
  GraduationCap,
] as const;

function describeChance(gpa: number): { label: string; detail: string } {
  if (gpa >= 4.65) {
    return {
      label: 'Высокий шанс на бюджет СПО',
      detail: 'Средний балл покрывает проходной ориентир по ИТ и беспилотным системам ГУАП',
    };
  }
  if (gpa >= 4.25) {
    return {
      label: 'Уверенный конкурс',
      detail: 'Доступны инженерные профили колледжа и резерв по договорным местам',
    };
  }
  return {
    label: 'Точка роста к зачислению',
    detail: 'Маршрут подскажет предметы и профпробы для укрепления балла аттестата',
  };
}

function CheckpointVisual({
  checkpoint,
  previewGpa,
  onPreviewGpa,
}: {
  checkpoint: StoryCheckpoint;
  previewGpa: number;
  onPreviewGpa: (next: number) => void;
}) {
  if (checkpoint.kind === 'photo-arch' && checkpoint.image) {
    return (
      <figure className="story-masked-media" data-story-mask="arch">
        <img
          src={checkpoint.image}
          alt={checkpoint.imageAlt ?? ''}
          width={1376}
          height={768}
          decoding="async"
          loading="eager"
        />
      </figure>
    );
  }

  if (checkpoint.kind === 'axes') {
    return (
      <div className="story-axes-inline" aria-label="Распределение склонностей">
        {INTEREST_WEIGHTS.map((axis) => (
          <div key={axis.label} className="story-axis-item">
            <div className="story-axis-head">
              <span>{axis.label}</span>
              <strong>{axis.value}%</strong>
            </div>
            <div className="story-axis-line" aria-hidden="true">
              <div className="story-axis-fill" style={{ inlineSize: `${axis.value}%` }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (checkpoint.kind === 'photo-diagonal' && checkpoint.image) {
    return (
      <figure className="story-masked-media" data-story-mask="diagonal">
        <img
          src={checkpoint.image}
          alt={checkpoint.imageAlt ?? ''}
          width={1376}
          height={768}
          decoding="async"
          loading="eager"
        />
      </figure>
    );
  }

  if (checkpoint.kind === 'programs') {
    return (
      <div className="story-programs-wrap">
        {checkpoint.image && (
          <figure className="story-masked-media story-masked-compact" data-story-mask="soft">
            <img
              src={checkpoint.image}
              alt={checkpoint.imageAlt ?? ''}
              width={1376}
              height={768}
              decoding="async"
              loading="eager"
            />
          </figure>
        )}
        <div className="story-programs-ledger" aria-label="Направления Колледжа ГУАП">
          {SPO_PROGRAMS.map((program) => (
            <div key={program.code} className="story-program-row">
              <span className="story-program-code">{program.code}</span>
              <span className="story-program-title">{program.title}</span>
              <span className="story-program-gpa">от {program.gpa}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (checkpoint.kind === 'statement') {
    return (
      <blockquote className="story-pullquote">
        Два-три точных профиля, подтверждённых практикой в лаборатории, вместо случайного списка
        летом.
      </blockquote>
    );
  }

  if (checkpoint.kind === 'gpa') {
    const verdict = describeChance(previewGpa);
    const fillPercent = Math.round(((previewGpa - 3) / 2) * 100);
    return (
      <div className="story-gpa-inline">
        <div className="story-gpa-head">
          <label htmlFor="story-gpa-slider">Средний балл аттестата (3.00–5.00)</label>
          <output htmlFor="story-gpa-slider">{previewGpa.toFixed(2)}</output>
        </div>
        <input
          id="story-gpa-slider"
          type="range"
          min={3}
          max={5}
          step={0.05}
          value={previewGpa}
          onChange={(event) => onPreviewGpa(Number(event.currentTarget.value))}
          className="story-gpa-slider"
        />
        <div className="story-gpa-bar" aria-hidden="true">
          <div className="story-gpa-bar-fill" style={{ inlineSize: `${fillPercent}%` }} />
        </div>
        <div className="story-gpa-verdict">
          <strong>{verdict.label}</strong>
          <span>{verdict.detail}</span>
        </div>
      </div>
    );
  }

  if (checkpoint.kind === 'photo-window' && checkpoint.image) {
    return (
      <figure className="story-masked-media" data-story-mask="soft">
        <img
          src={checkpoint.image}
          alt={checkpoint.imageAlt ?? ''}
          width={1376}
          height={768}
          decoding="async"
          loading="eager"
        />
      </figure>
    );
  }

  if (checkpoint.kind === 'readiness') {
    return (
      <div className="story-readiness-lines">
        <p>Портфолио профпроб собрано и проверено преподавателем</p>
        <p>Родитель видит динамику подготовки по безопасному коду доступа</p>
        <p>Целевой балл аттестата и сроки приёмной кампании перед глазами</p>
      </div>
    );
  }

  return null;
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const routeRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const glowPathRef = useRef<SVGPathElement>(null);
  const activePathRef = useRef<SVGPathElement>(null);
  const ghostPathRef = useRef<SVGPathElement>(null);

  const user = useAuthStore((state) => state.user);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previewGpa, setPreviewGpa] = useState(4.65);

  const handleCheckpointChange = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  useStoryChoreography({
    rootRef,
    routeRef,
    svgRef,
    glowPathRef,
    activePathRef,
    ghostPathRef,
    onCheckpointChange: handleCheckpointChange,
  });

  return (
    <div ref={rootRef} className="story-root">
      <div className="story-atmosphere" aria-hidden="true">
        <div className="story-atmosphere-glow" />
      </div>

      <FloatingAuthButton />

      <main id="main-content" tabIndex={-1} className="story-main">
        {/* ACT I: ATMOSPHERIC OPENING */}
        <section className="story-opening" aria-label="Начало пути">
          <div className="story-opening-backdrop" aria-hidden="true">
            <img
              className="story-opening-photo"
              src={STORY_ASSETS.openingCampus}
              alt=""
              width={1376}
              height={768}
              decoding="async"
              loading="eager"
            />
            <div className="story-opening-vignette" />
          </div>

          <div className="story-opening-copy">
            <div className="story-opening-mark story-opening-rise">
              <BrandLogo alt="" size={40} />
              <span>Санкт-Петербург · Колледж ГУАП</span>
            </div>

            <h1 className="story-opening-title story-opening-rise">
              История одного осознанного поступления
            </h1>

            <p className="story-opening-lead story-opening-rise">
              От первых вопросов в 8–11 классе до уверенного зачисления в Колледж ГУАП по
              персональному образовательному маршруту.
            </p>

            <a href="#route-story" className="story-opening-cue story-opening-rise">
              <span>Пройти маршрут школьника</span>
              <ChevronDown size={18} strokeWidth={1.85} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* ACT II: CONTINUOUS 10-CHECKPOINT EDUCATIONAL ROUTE */}
        <section
          id="route-story"
          tabIndex={-1}
          className="story-route-section"
          aria-label="Персональный образовательный маршрут"
        >
          <div className="story-route-intro">
            <h2>Как складывается путь абитуриента</h2>
            <p>
              Десять последовательных шагов раскрываются по мере прокрутки: диагностика, живые
              профпробы, специальности колледжа и расчёт шансов по баллу аттестата.
            </p>
          </div>

          <div ref={routeRef} className="story-route-canvas">
            <svg ref={svgRef} className="story-route-svg" aria-hidden="true">
              <path ref={ghostPathRef} className="story-route-ghost" />
              <path ref={glowPathRef} className="story-route-glow" />
              <path ref={activePathRef} className="story-route-active" />
            </svg>

            <ol className="story-checkpoints">
              {STORY_CHECKPOINTS.map((checkpoint, idx) => {
                const state =
                  idx < activeIndex ? 'done' : idx === activeIndex ? 'active' : 'upcoming';
                const Icon = CHECKPOINT_ICONS[idx] ?? Compass;
                const isCulmination = checkpoint.kind === 'culmination';

                return (
                  <li
                    key={checkpoint.key}
                    className="story-checkpoint"
                    data-align={checkpoint.align}
                    data-kind={checkpoint.kind}
                    data-state={state}
                  >
                    <div className="story-node-anchor">
                      <div
                        className="story-node-disc"
                        data-checkpoint-node={checkpoint.code}
                        data-state={state}
                      >
                        <span className="story-node-lip" aria-hidden="true" />
                        <span className="story-node-face">
                          {state === 'done' ? (
                            <Check size={20} strokeWidth={2.4} aria-hidden="true" />
                          ) : (
                            <Icon size={20} strokeWidth={2} aria-hidden="true" />
                          )}
                        </span>
                      </div>
                      <span className="story-node-index">{checkpoint.code}</span>
                    </div>

                    <div className="story-checkpoint-body">
                      <h3>{checkpoint.title}</h3>
                      <p className="story-checkpoint-narrative">{checkpoint.narrative}</p>
                      <p className="story-checkpoint-emphasis">{checkpoint.emphasis}</p>

                      {isCulmination && checkpoint.image ? (
                        <figure className="story-culmination-portal">
                          <img
                            src={checkpoint.image}
                            alt={checkpoint.imageAlt ?? ''}
                            width={1376}
                            height={768}
                            decoding="async"
                            loading="eager"
                          />
                          <figcaption className="story-culmination-caption">
                            Двери Колледжа ГУАП открыты для тех, кто проверил интерес делом
                          </figcaption>
                        </figure>
                      ) : (
                        <CheckpointVisual
                          checkpoint={checkpoint}
                          previewGpa={previewGpa}
                          onPreviewGpa={setPreviewGpa}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* ACT III: MONUMENTAL FINALE */}
        <section className="story-finale" aria-label="Начало собственного пути">
          <div className="story-finale-inner">
            <BrandLogo alt="" size={52} />

            <h2 className="story-finale-title">Карьерный навигатор ГУАП</h2>

            <p className="story-finale-slogan">Твоё будущее начинается с правильного выбора</p>

            <div className="story-finale-actions">
              {user ? (
                <Link to={homeFor(user.role)} className="story-cta story-cta-primary">
                  <span>Перейти в личный кабинет</span>
                  <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="story-cta story-cta-primary">
                    <span>Создать аккаунт</span>
                    <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="story-cta story-cta-secondary">
                    Войти
                  </Link>
                </>
              )}
            </div>

            <div className="story-finale-footnote">
              <Link to="/operator/login">Вход для сотрудника и оператора</Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
