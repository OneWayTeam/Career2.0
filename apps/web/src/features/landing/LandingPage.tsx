import { Check, Moon, Sun } from 'lucide-react';
import { type CSSProperties, type MouseEvent, useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeFor } from '@/router/roles';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme/ThemeProvider';
import { BrandLogo } from '@/ui';
import { FloatingAuthButton } from './FloatingAuthButton';
import {
  JourneySkyDecor,
  KarmanLineSvg,
  LaunchHorizonSvg,
  ProblemSkyDecor,
} from './illustrations/CosmicBackdropObjects';
import { LaunchPadSceneSvg } from './illustrations/LaunchPadSceneSvg';
import { ObstacleArt } from './illustrations/ObstacleArt';
import { RocketVehicleSvg } from './illustrations/RocketVehicleSvg';
import { SkyDepthLayer } from './illustrations/SkyDepthLayer';
import { GpaArcGaugeSvg, StageArt } from './illustrations/StageArt';
import { UniversityStationSvg } from './illustrations/UniversityStationSvg';
import { LandingSiteHeader } from './LandingSiteHeader';
import {
  ALTITUDE_WAYPOINTS,
  INTEREST_WEIGHTS,
  OUTCOME_HIGHLIGHTS,
  PROBLEM_DILEMMAS,
  SPO_PROGRAMS,
  STORY_CHECKPOINTS,
  type StoryCheckpoint,
} from './storyData';
import { useStoryChoreography } from './useStoryChoreography';
import './landing.css';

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

function CheckpointDetail({ checkpoint }: { checkpoint: StoryCheckpoint }) {
  if (checkpoint.kind === 'art' && checkpoint.art) {
    return (
      <div className="rj-stage-figure">
        <StageArt kind={checkpoint.art} />
      </div>
    );
  }

  if (checkpoint.kind === 'axes') {
    return (
      <div className="rj-axes" aria-label="Распределение склонностей">
        {INTEREST_WEIGHTS.map((axis) => (
          <div key={axis.label} className="rj-axis-row">
            <div className="rj-axis-head">
              <span>{axis.label}</span>
              <strong>{axis.value}%</strong>
            </div>
            <div className="rj-axis-track" aria-hidden="true">
              <div
                className="rj-axis-fill"
                data-axis-fill={`${axis.value}%`}
                style={{ inlineSize: `${axis.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (checkpoint.kind === 'statement') {
    return (
      <blockquote className="rj-pullquote">
        Два-три точных профиля, подтверждённых практикой в лаборатории, вместо случайного списка
        летом.
      </blockquote>
    );
  }

  if (checkpoint.kind === 'gpa') {
    return (
      <div className="rj-threshold-list">
        <div className="rj-threshold-row">
          <span>Бюджетные профили СПО (база 9 кл., очно)</span>
          <strong>от 4.18 до 4.68</strong>
        </div>
        <div className="rj-threshold-row">
          <span>Договорная форма обучения</span>
          <strong>от 3.60 аттестата</strong>
        </div>
      </div>
    );
  }

  if (checkpoint.kind === 'readiness') {
    return (
      <ul className="rj-readiness-list">
        <li>Портфолио профпроб собрано и проверено преподавателем</li>
        <li>Родитель видит динамику подготовки по безопасному коду доступа</li>
        <li>Целевой балл аттестата и сроки приёмной кампании перед глазами</li>
      </ul>
    );
  }

  return null;
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const glowPathRef = useRef<SVGPathElement>(null);
  const activePathRef = useRef<SVGPathElement>(null);
  const corePathRef = useRef<SVGPathElement>(null);
  const ghostPathRef = useRef<SVGPathElement>(null);
  const rocketRef = useRef<HTMLDivElement>(null);
  const exhaustRef = useRef<SVGGElement>(null);
  const machConeRef = useRef<SVGGElement>(null);
  const admissionCopyRef = useRef<HTMLDivElement>(null);
  const altitudeValueRef = useRef<HTMLOutputElement>(null);
  const altitudeFillRef = useRef<HTMLSpanElement>(null);

  const user = useAuthStore((state) => state.user);
  const { resolvedMode, setMode } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeStage, setActiveStage] = useState('opening');
  const [inProductZone, setInProductZone] = useState(false);
  const [previewGpa, setPreviewGpa] = useState(4.65);

  const handleCheckpointChange = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  const handleProductZoneChange = useCallback((active: boolean) => {
    setInProductZone(active);
  }, []);

  const handleStageChange = useCallback((id: string) => {
    setActiveStage(id);
  }, []);

  const { scrollToSection } = useStoryChoreography({
    rootRef,
    shellRef,
    worldRef,
    svgRef,
    glowPathRef,
    activePathRef,
    corePathRef,
    ghostPathRef,
    rocketRef,
    exhaustRef,
    machConeRef,
    admissionCopyRef,
    altitudeValueRef,
    altitudeFillRef,
    onCheckpointChange: handleCheckpointChange,
    onProductZoneChange: handleProductZoneChange,
    onStageChange: handleStageChange,
  });

  const handleAnchor = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    scrollToSection(id);
  };

  const chanceVerdict = describeChance(previewGpa);
  const nextMode = resolvedMode === 'dark' ? 'light' : 'dark';
  const themeLabel =
    resolvedMode === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему';

  return (
    <div ref={rootRef} className="story-root rj-root">
      <a className="ui-skip-link" href="#main-content">
        К содержанию
      </a>

      <FloatingAuthButton suppressed={inProductZone} />
      <LandingSiteHeader visible={inProductZone} onNavigateSection={scrollToSection} />

      <main id="main-content" tabIndex={-1} className="rj-main">
        {/*
          Native downward scroll track paired with a sticky 100svh upward-ascent camera.
          Semantic DOM order remains START -> PROBLEMS -> CAPABILITIES -> JOURNEY -> ADMISSION,
          while CSS column-reverse stacks the visual sky world from Earth (bottom) to Orbit (top).
        */}
        <div ref={shellRef} className="rj-ascent-shell" data-ascent-mode="static">
          <div className="rj-camera">
            <SkyDepthLayer />

            {/* Quiet vertical altitude rail (0 -> 400 km) reinforcing upward scroll progression */}
            <nav className="rj-altitude-hud" aria-label="Шкала высоты маршрута">
              <output
                ref={altitudeValueRef}
                className="rj-altitude-readout"
                data-testid="altitude-readout"
              >
                0 км
              </output>
              <div className="rj-altitude-rail">
                <span className="rj-altitude-track" aria-hidden="true" />
                <span ref={altitudeFillRef} className="rj-altitude-fill" aria-hidden="true" />
                <div className="rj-altitude-stops">
                  {[...ALTITUDE_WAYPOINTS].reverse().map((stop) => (
                    <button
                      key={stop.id}
                      type="button"
                      className="rj-altitude-stop"
                      data-active={activeStage === stop.id ? 'true' : 'false'}
                      aria-current={activeStage === stop.id ? 'location' : undefined}
                      onClick={() => scrollToSection(stop.id)}
                    >
                      <span className="rj-altitude-label">{stop.label}</span>
                      <span className="rj-altitude-dot" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </nav>

            <div ref={worldRef} className="rj-world">
              {/* Trajectory spline drawn strictly behind cards & waypoint markers */}
              <div className="rj-flight-path-layer" aria-hidden="true">
                <svg ref={svgRef} className="rj-flight-svg" preserveAspectRatio="none">
                  <path ref={ghostPathRef} className="rj-path-ghost" />
                  <path ref={glowPathRef} className="rj-path-glow" />
                  <path ref={activePathRef} className="rj-path-active" />
                  <path ref={corePathRef} className="rj-path-core" />
                </svg>
              </div>

              {/* Single continuous 2D rocket ascending nose-up throughout the entire journey */}
              <div className="rj-rocket-layer" aria-hidden="true">
                <div ref={rocketRef} className="rj-rocket-actor" data-testid="journey-rocket">
                  <RocketVehicleSvg
                    className="rj-rocket-svg"
                    exhaustRef={exhaustRef}
                    machConeRef={machConeRef}
                    showExhaust
                  />
                </div>
              </div>

              {/* SCENE 1 — START (Earth horizon launchpad — bottom of inverted sky world) */}
              <section id="opening" className="rj-scene rj-scene-start" aria-label="Старт маршрута">
                <LaunchHorizonSvg />

                <div className="rj-container rj-start-shell">
                  <div className="rj-topbar-minimal">
                    <div className="rj-brand">
                      <BrandLogo alt="" size={36} />
                      <span>Карьерный навигатор ГУАП</span>
                    </div>
                    <button
                      type="button"
                      className="rj-theme-toggle"
                      aria-label={themeLabel}
                      title={themeLabel}
                      onClick={() => setMode(nextMode)}
                    >
                      {resolvedMode === 'dark' ? (
                        <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="rj-start-grid">
                    <div className="rj-start-copy">
                      <h1 className="rj-hero-title">Твой путь к поступлению начинается здесь</h1>
                      <p className="rj-hero-lead">
                        Построй персональный маршрут, раскрой свой потенциал и поступи в вуз мечты
                      </p>
                      <div className="rj-start-actions">
                        <a
                          href="#problem"
                          className="rj-btn rj-btn-primary"
                          onClick={handleAnchor('problem')}
                        >
                          Начать свой путь
                        </a>
                        <a
                          href="#route-story"
                          className="rj-btn rj-btn-quiet"
                          onClick={handleAnchor('route-story')}
                        >
                          Смотреть маршрут
                        </a>
                      </div>
                      <p className="rj-scroll-hint">Листайте вниз — ракета набирает высоту</p>
                    </div>

                    <div className="rj-launchpad-stage">
                      <LaunchPadSceneSvg />
                      <span
                        className="rj-anchor rj-anchor-launch"
                        data-flight-anchor="launch"
                        aria-hidden="true"
                      />
                      <div className="rj-rocket-noscript" aria-hidden="true">
                        <RocketVehicleSvg className="rj-rocket-svg" showExhaust={false} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* SCENE 2 — PROBLEMS (Troposphere & stratosphere ascending barrier corridor) */}
              <section
                id="problem"
                tabIndex={-1}
                className="rj-scene rj-scene-problems"
                aria-labelledby="rj-problems-heading"
              >
                <ProblemSkyDecor />

                <div className="rj-container rj-scene-stack">
                  <header className="rj-split-head">
                    <h2 id="rj-problems-heading">Что мешает выйти на курс</h2>
                    <div className="rj-split-lane" aria-hidden="true" />
                    <p>
                      Перед приёмной кампанией абитуриент и родители сталкиваются с десятками кодов
                      программ и противоречивых советов.
                    </p>
                  </header>

                  <ol className="rj-obstacle-corridor" aria-label="Сложности выбора профессии">
                    {PROBLEM_DILEMMAS.map((item, idx) => (
                      <li
                        key={item.key}
                        className="rj-obstacle-item"
                        data-obstacle-item
                        data-side={item.side}
                        data-obstacle-state="upcoming"
                      >
                        <div className="rj-obstacle-content">
                          <div className="rj-obstacle-art" data-obstacle-art>
                            <span className="rj-obstacle-wave" aria-hidden="true" />
                            <ObstacleArt kind={item.key} />
                          </div>
                          <div className="rj-obstacle-copy">
                            <span className="rj-obstacle-index" aria-hidden="true">
                              0{idx + 1}
                            </span>
                            <h3>{item.title}</h3>
                            <p>{item.detail}</p>
                          </div>
                        </div>

                        <div className="rj-corridor-gate" aria-hidden="true">
                          <span
                            className="rj-anchor"
                            data-flight-anchor={`problem-${idx}`}
                            style={
                              {
                                '--rj-gate-offset': item.side === 'left' ? '18px' : '-18px',
                              } as CSSProperties
                            }
                          />
                        </div>
                      </li>
                    ))}
                  </ol>

                  <p className="rj-pivot-statement rj-head-plate">
                    Выбор специальности не должен быть догадкой в последний месяц лета.
                  </p>
                </div>
              </section>

              {/* STRATOSPHERE DECK — Real GUAP specialties & GPA calculator flanking central lane */}
              <section
                id="capabilities"
                tabIndex={-1}
                className="rj-scene rj-scene-capabilities"
                aria-labelledby="rj-capabilities-heading"
              >
                <div className="rj-container rj-capabilities-wrap">
                  <header className="rj-capabilities-head">
                    <h2 id="rj-capabilities-heading">
                      Познакомиться со специальностями и оценить свои шансы
                    </h2>
                    <div className="rj-cap-lane-spacer" aria-hidden="true">
                      <span className="rj-anchor" data-flight-anchor="cap-entry" />
                    </div>
                    <p>
                      Открытый справочник СПО Колледжа ГУАП и расчёт конкурса по среднему баллу
                      аттестата на бюджет и договорную форму.
                    </p>
                  </header>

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
                        Демонстрационный пример на основе ориентиров очного приёма СПО ГУАП на базе
                        9 классов (конкурс предыдущей приёмной кампании).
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
                          onChange={(event) => setPreviewGpa(Number(event.currentTarget.value))}
                          className="rj-gpa-slider"
                        />
                      </div>

                      <div className="rj-gpa-verdict">
                        <strong>{chanceVerdict.label}</strong>
                        <span>{chanceVerdict.detail}</span>
                      </div>
                    </div>
                  </div>

                  <div id="outcome-bridge" tabIndex={-1} className="rj-outcome-strip">
                    <h3 className="rj-outcome-title">
                      Вместо тревоги — понятное направление развития
                    </h3>
                    <ul className="rj-outcome-threads">
                      {OUTCOME_HIGHLIGHTS.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <span
                      className="rj-anchor rj-anchor-cap-exit"
                      data-flight-anchor="cap-exit"
                      aria-hidden="true"
                    />
                  </div>

                  <KarmanLineSvg />
                </div>
              </section>

              {/* SCENE 3 — PERSONAL JOURNEY (10 numbered stages along gentle ascending orbital arc) */}
              <section
                id="route-story"
                tabIndex={-1}
                className="rj-scene rj-scene-journey"
                aria-labelledby="rj-journey-heading"
              >
                <JourneySkyDecor />

                <div className="rj-container rj-scene-stack">
                  <header className="rj-split-head">
                    <h2 id="rj-journey-heading">Персональный маршрут школьника к колледжу ГУАП</h2>
                    <div className="rj-split-lane" aria-hidden="true" />
                    <p>
                      Все шаги складываются в единую траекторию: от диагностики склонностей и
                      практических профпроб до спокойного зачисления.
                    </p>
                  </header>

                  <ol className="rj-route-list">
                    {STORY_CHECKPOINTS.map((checkpoint, idx) => {
                      const state =
                        idx < activeIndex ? 'done' : idx === activeIndex ? 'active' : 'upcoming';

                      return (
                        <li
                          key={checkpoint.key}
                          className="rj-checkpoint"
                          data-side={checkpoint.side}
                          data-panel-style={checkpoint.panelStyle}
                          data-state={state}
                          style={{ '--rj-lane-x': `${checkpoint.trackX}%` } as CSSProperties}
                        >
                          <div
                            className="rj-node"
                            data-checkpoint-node={checkpoint.key}
                            data-state={state}
                            aria-hidden="true"
                          >
                            <span className="rj-node-burst" />
                            <span className="rj-node-ring" />
                            <span className="rj-node-core">
                              {state === 'done' ? (
                                <Check size={16} strokeWidth={2.4} />
                              ) : (
                                checkpoint.stepNumber
                              )}
                            </span>
                          </div>

                          <article className="rj-checkpoint-panel">
                            <span className="rj-step-number">Этап {checkpoint.stepNumber}</span>
                            <h3>{checkpoint.title}</h3>
                            <p className="rj-checkpoint-narrative">{checkpoint.narrative}</p>
                            <p className="rj-checkpoint-emphasis">{checkpoint.emphasis}</p>
                            <CheckpointDetail checkpoint={checkpoint} />
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>

              {/* SCENE 4 VISUAL ZENITH — Orbital University Station crowning the top of the sky world */}
              <div className="rj-station-zenith">
                <div className="rj-container rj-station-zenith-inner">
                  <div className="rj-station-stage">
                    <UniversityStationSvg />
                    <span
                      className="rj-anchor rj-anchor-dock"
                      data-flight-anchor="dock"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/*
            SCENE 4 INTERACTIVE CTA — Anchored at the native bottom of the ascent track so
            scrollIntoViewIfNeeded() lands accurately while its inner block tracks the descending station 1:1.
          */}
          <section
            id="product-cta"
            tabIndex={-1}
            className="rj-scene-admission story-product-zone"
            aria-labelledby="rj-admission-heading"
          >
            <div ref={admissionCopyRef} className="rj-admission-copy-wrap">
              <div className="rj-admission-copy">
                <h2 id="rj-admission-heading" className="rj-admission-title">
                  Твоя цель ближе, чем кажется
                </h2>

                <div className="rj-admission-brand">
                  <BrandLogo alt="" size={36} />
                  <span>Карьерный навигатор ГУАП</span>
                </div>

                <p className="rj-admission-slogan">Твоё будущее начинается с правильного выбора</p>
                <p className="rj-admission-sub">
                  Единая образовательная среда для школьников 8–11 классов, родителей и
                  преподавателей Колледжа СПО ГУАП.
                </p>

                <div className="rj-admission-actions">
                  {user ? (
                    <Link to={homeFor(user.role)} className="rj-btn rj-btn-primary">
                      Перейти в личный кабинет
                    </Link>
                  ) : (
                    <>
                      <Link to="/register" className="rj-btn rj-btn-primary">
                        Создать аккаунт
                      </Link>
                      <Link to="/login" className="rj-btn rj-btn-secondary">
                        Войти
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        <footer className="story-site-footer">
          <div className="story-site-footer-inner">
            <div className="story-footer-brand">
              <div className="story-footer-brand-row">
                <BrandLogo alt="" size={30} />
                <strong>Карьерный навигатор ГУАП</strong>
              </div>
              <p>
                Платформа профориентации, онлайн-профпроб и расчёта шансов поступления в Колледж СПО
                ГУАП по среднему баллу аттестата.
              </p>
            </div>

            <div className="story-footer-cols">
              <div className="story-footer-col">
                <strong>Разделы</strong>
                <a href="#opening" onClick={handleAnchor('opening')}>
                  Начало
                </a>
                <a href="#problem" onClick={handleAnchor('problem')}>
                  Препятствия
                </a>
                <a href="#capabilities" onClick={handleAnchor('capabilities')}>
                  Возможности
                </a>
                <a href="#route-story" onClick={handleAnchor('route-story')}>
                  Персональный маршрут
                </a>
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
      </main>
    </div>
  );
}
