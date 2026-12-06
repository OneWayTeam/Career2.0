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
import { LandingSiteHeader } from './LandingSiteHeader';
import {
  INTEREST_WEIGHTS,
  OUTCOME_HIGHLIGHTS,
  PROBLEM_DILEMMAS,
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

function CheckpointVisual({ checkpoint }: { checkpoint: StoryCheckpoint }) {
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
              <div
                className="story-axis-fill"
                data-axis-fill={`${axis.value}%`}
                style={{ inlineSize: `${axis.value}%` }}
              />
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

  if (checkpoint.kind === 'programs' && checkpoint.image) {
    return (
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
    );
  }

  if (checkpoint.kind === 'gpa') {
    return (
      <div className="story-chance-threshold">
        <div className="story-chance-row">
          <span>Бюджетные профили СПО (база 9 кл., очно)</span>
          <strong>от 4.18 до 4.68</strong>
        </div>
        <div className="story-chance-row">
          <span>Договорная форма обучения</span>
          <strong>от 3.60 аттестата</strong>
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
  const [inProductZone, setInProductZone] = useState(false);
  const [previewGpa, setPreviewGpa] = useState(4.65);

  const handleCheckpointChange = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  const handleProductZoneChange = useCallback((active: boolean) => {
    setInProductZone(active);
  }, []);

  useStoryChoreography({
    rootRef,
    routeRef,
    svgRef,
    glowPathRef,
    activePathRef,
    ghostPathRef,
    onCheckpointChange: handleCheckpointChange,
    onProductZoneChange: handleProductZoneChange,
  });

  const chanceVerdict = describeChance(previewGpa);
  const gpaFillPercent = Math.round(((previewGpa - 3) / 2) * 100);

  return (
    <div ref={rootRef} className="story-root">
      <div className="story-atmosphere" aria-hidden="true">
        <div className="story-atmosphere-glow" />
      </div>

      <FloatingAuthButton suppressed={inProductZone} />
      <LandingSiteHeader visible={inProductZone} />

      <main id="main-content" tabIndex={-1} className="story-main">
        {/* STAGE 1: ASYMMETRIC CINEMATIC HERO */}
        <section id="opening" className="story-opening" aria-label="Начало пути">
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

          <div className="story-opening-shell">
            <div className="story-opening-brand story-opening-fade">
              <BrandLogo alt="" size={36} />
              <span>Карьерный навигатор ГУАП</span>
            </div>

            <div className="story-opening-asymmetry">
              <h1
                className="story-hero-display"
                aria-label="Твой путь в технологии начинается здесь"
              >
                <span className="story-line-mask">
                  <span className="story-line-inner">Твой путь</span>
                </span>
                <span className="story-line-mask">
                  <span className="story-line-inner">в технологии</span>
                </span>
                <span className="story-line-mask">
                  <span className="story-line-inner story-line-accent">начинается здесь</span>
                </span>
              </h1>

              <div className="story-hero-counterweight">
                <div className="story-hero-counterweight-inner story-opening-fade">
                  <svg
                    className="story-hero-orbit"
                    viewBox="0 0 120 120"
                    width={120}
                    height={120}
                    aria-hidden="true"
                  >
                    <circle cx="60" cy="60" r="46" className="story-orbit-ring" />
                    <circle cx="60" cy="60" r="28" className="story-orbit-ring story-orbit-inner" />
                    <circle cx="92" cy="28" r="4" className="story-orbit-dot" />
                  </svg>

                  <p className="story-hero-premise">
                    От первых вопросов в 8–11 классе — к реальной практике в лабораториях и честному
                    поступлению в Колледж ГУАП.
                  </p>

                  <a href="#problem" className="story-opening-cue">
                    <span>Листать историю</span>
                    <ChevronDown size={18} strokeWidth={1.85} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STAGE 2: THE STUDENT PROBLEM */}
        <section id="problem" tabIndex={-1} className="story-stage story-problem-stage">
          <div className="story-stage-inner story-problem-grid">
            <div className="story-problem-lead" data-scene-enter="left">
              <h2>Выбор после школы часто делается наугад</h2>
              <p>
                Перед приёмной кампанией абитуриент и родители сталкиваются с десятками кодов
                программ и противоречивых советов.
              </p>
            </div>

            <ul className="story-dilemma-stream" aria-label="Сложности выбора профессии">
              {PROBLEM_DILEMMAS.map((item) => (
                <li key={item.title} className="story-dilemma-item" data-scene-enter="right">
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="story-stage-inner story-problem-pivot" data-scene-enter="up">
            <p>Выбор специальности не должен быть догадкой в последний месяц лета.</p>
          </div>
        </section>

        {/* STAGE 3: PLATFORM CAPABILITIES (VARIED SCROLL COMPOSITIONS) */}
        <section id="capabilities" tabIndex={-1} className="story-capabilities-stage">
          {/* 3A: Adaptive Compass & Interests */}
          <div className="story-stage-inner story-cap-split" data-cap-scene>
            <div className="story-cap-orbit-wrap" aria-hidden="true">
              <svg className="story-cap-compass" viewBox="0 0 320 320">
                <circle cx="160" cy="160" r="132" className="story-compass-ring" />
                <circle cx="160" cy="160" r="92" className="story-compass-ring story-compass-mid" />
                <circle
                  cx="160"
                  cy="160"
                  r="52"
                  className="story-compass-ring story-compass-core"
                />
                <path d="M 160 28 A 132 132 0 0 1 286 196" className="story-compass-arc" />
              </svg>
            </div>

            <div className="story-cap-copy" data-scene-enter="right">
              <h2>Узнать свои сильные стороны без шаблонных тестов</h2>
              <p>
                Адаптивная диагностика подстраивает следующие вопросы под ваши ответы и показывает
                живой баланс склонностей к разработке, беспилотным технологиям и кибербезопасности.
              </p>
            </div>
          </div>

          {/* 3B: Hands-on Professional Trials */}
          <div className="story-cap-wide" data-cap-scene>
            <div className="story-stage-inner story-cap-trials-grid">
              <div className="story-cap-copy" data-scene-enter="left">
                <h2>Попробовать разные профессии руками</h2>
                <p>
                  Онлайн-профпробы и очные смены в лабораториях Колледжа ГУАП позволяют выполнить
                  настоящую техническую задачу и получить обратную связь от преподавателя ещё до
                  поступления.
                </p>
              </div>

              <figure className="story-masked-media story-cap-photo" data-story-mask="diagonal">
                <img
                  src={STORY_ASSETS.roboticsPractice}
                  alt="Настройка автономного беспилотного аппарата и датчиков телеметрии"
                  width={1376}
                  height={768}
                  decoding="async"
                  loading="eager"
                />
              </figure>
            </div>
          </div>

          {/* 3C: Specialties Directory + Honest Certificate GPA Estimation */}
          <div className="story-stage-inner story-cap-specialties" data-cap-scene>
            <figure className="story-masked-media story-tall-mask" data-story-mask="arch">
              <img
                src={STORY_ASSETS.aerospaceLab}
                alt="Аэрокосмическая и приборостроительная лаборатория ГУАП"
                width={1376}
                height={768}
                decoding="async"
                loading="eager"
              />
            </figure>

            <div className="story-cap-copy" data-scene-enter="right">
              <h2>Познакомиться со специальностями и оценить свои шансы</h2>
              <p>
                Открытый справочник СПО Колледжа ГУАП и расчёт конкурса по среднему баллу аттестата
                на бюджет и договорную форму.
              </p>

              <div className="story-programs-ledger" aria-label="Направления Колледжа ГУАП">
                {SPO_PROGRAMS.map((program) => (
                  <div key={program.code} className="story-program-row">
                    <span className="story-program-code">{program.code}</span>
                    <span className="story-program-title">{program.title}</span>
                    <span className="story-program-gpa">от {program.gpa}</span>
                  </div>
                ))}
              </div>

              <div className="story-gpa-inline">
                <div className="story-gpa-head">
                  <label htmlFor="story-gpa-slider">Средний балл аттестата</label>
                  <output htmlFor="story-gpa-slider">{previewGpa.toFixed(2)}</output>
                </div>
                <input
                  id="story-gpa-slider"
                  type="range"
                  min={3}
                  max={5}
                  step={0.05}
                  value={previewGpa}
                  onChange={(event) => setPreviewGpa(Number(event.currentTarget.value))}
                  className="story-gpa-slider"
                />
                <div className="story-gpa-bar" aria-hidden="true">
                  <div
                    className="story-gpa-bar-fill"
                    style={{ inlineSize: `${gpaFillPercent}%` }}
                  />
                </div>
                <div className="story-gpa-verdict">
                  <strong>{chanceVerdict.label}</strong>
                  <span>{chanceVerdict.detail}</span>
                </div>
                <p className="story-gpa-note">
                  Демонстрационный пример на основе ориентиров очного приёма СПО ГУАП на базе 9
                  классов (конкурс предыдущей приёмной кампании).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* STAGE 4: PERSONALIZED OUTCOME BRIDGE */}
        <section id="outcome-bridge" tabIndex={-1} className="story-stage story-outcome-stage">
          <div className="story-stage-inner story-outcome-layout">
            <figure className="story-masked-media story-outcome-panoramic" data-story-mask="soft">
              <img
                src={STORY_ASSETS.campusHall}
                alt="Атриум технологического университета"
                width={1376}
                height={768}
                decoding="async"
                loading="eager"
              />
            </figure>

            <div className="story-outcome-copy" data-scene-enter="up">
              <h2>Вместо тревоги — понятное направление развития</h2>
              <div className="story-outcome-threads">
                {OUTCOME_HIGHLIGHTS.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* STAGE 5: CONTINUOUS 10-CHECKPOINT EDUCATIONAL ROUTE */}
        <section
          id="route-story"
          tabIndex={-1}
          className="story-route-section"
          aria-label="Персональный образовательный маршрут"
        >
          <div className="story-route-intro" data-scene-enter="up">
            <h2>Персональный маршрут школьника к колледжу ГУАП</h2>
            <p>
              Все шаги складываются в единую линию пути: от первого знакомства с платформой и
              профпроб до спокойного зачисления.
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
                        data-checkpoint-node={checkpoint.key}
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
                    </div>

                    <div className="story-checkpoint-body">
                      <h3>{checkpoint.title}</h3>
                      <p className="story-checkpoint-narrative">{checkpoint.narrative}</p>
                      <p className="story-checkpoint-emphasis">{checkpoint.emphasis}</p>

                      <CheckpointVisual checkpoint={checkpoint} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* STAGE 6: ADMISSION TRANSITION TO REAL PRODUCT SITE */}
        <section id="product-cta" className="story-product-zone" aria-label="Переход к платформе">
          <div className="story-daylight-bridge" aria-hidden="true" />

          <div className="story-finale">
            <div className="story-finale-inner">
              <BrandLogo alt="" size={52} />

              <h2 className="story-finale-title">Карьерный навигатор ГУАП</h2>

              <p className="story-finale-slogan">Твоё будущее начинается с правильного выбора</p>

              <p className="story-finale-sub">
                Единая образовательная среда для школьников 8–11 классов, родителей и преподавателей
                Колледжа СПО ГУАП.
              </p>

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
            </div>
          </div>

          <footer className="story-site-footer">
            <div className="story-site-footer-inner">
              <div className="story-footer-brand">
                <div className="story-footer-brand-row">
                  <BrandLogo alt="" size={30} />
                  <strong>Карьерный навигатор ГУАП</strong>
                </div>
                <p>
                  Платформа профориентации, онлайн-профпроб и расчёта шансов поступления в Колледж
                  СПО ГУАП по среднему баллу аттестата.
                </p>
              </div>

              <div className="story-footer-cols">
                <div className="story-footer-col">
                  <strong>Разделы</strong>
                  <a href="#opening">Начало</a>
                  <a href="#problem">Проблема и решение</a>
                  <a href="#capabilities">Возможности</a>
                  <a href="#route-story">Персональный маршрут</a>
                </div>

                <div className="story-footer-col">
                  <strong>Доступ</strong>
                  <Link to="/login">Войти</Link>
                  <Link to="/register">Создать аккаунт</Link>
                  <Link to="/forgot-password">Восстановление пароля</Link>
                  <Link to="/operator/login">Вход для оператора</Link>
                </div>
              </div>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
