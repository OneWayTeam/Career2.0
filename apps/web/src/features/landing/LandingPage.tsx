import {
  ArrowRight,
  Award,
  BarChart3,
  Check,
  ChevronDown,
  Compass,
  FlaskConical,
  GraduationCap,
  Layers,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeFor } from '@/router/roles';
import { useAuthStore } from '@/store/authStore';
import { LandingNav } from './LandingNav';
import {
  COLLEGE_PROGRAMS,
  DIAGNOSTIC_AXES,
  JOURNEY_STAGES,
  LANDING_ASSETS,
  OUTCOME_PERSPECTIVES,
  type OutcomePerspective,
} from './landingData';
import { useScrollChoreography } from './useScrollChoreography';
import './landing.css';

function formatAdmissionOutlook(gpa: number) {
  if (gpa >= 4.65) {
    return {
      status: 'Высокие шансы на бюджет',
      note: 'Балл покрывает ориентиры по информационным системам и БАС в Колледже ГУАП',
      tone: 'high',
    };
  }
  if (gpa >= 4.25) {
    return {
      status: 'Уверенный конкурс',
      note: 'Доступны инженерные профили СПО и договорные места на ИТ-направлениях',
      tone: 'mid',
    };
  }
  return {
    status: 'Фокус на рост среднего балла',
    note: 'Рекомендуем профильные пробы и повышение балла аттестата до 4.30+',
    tone: 'base',
  };
}

function readInitialHashSection() {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace(/^#/, '');
  if (
    raw === 'overview' ||
    raw === 'idea' ||
    raw === 'college' ||
    raw === 'journey' ||
    raw === 'outcome'
  ) {
    return raw;
  }
  return 'overview';
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const user = useAuthStore((state) => state.user);
  const [activeSection, setActiveSection] = useState<string>(readInitialHashSection);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [journeyProgress, setJourneyProgress] = useState(0.2);
  const [previewGpa, setPreviewGpa] = useState(4.65);
  const [perspective, setPerspective] = useState<OutcomePerspective>('STUDENT');

  useEffect(() => {
    const syncFromHash = () => {
      const next = readInitialHashSection();
      setActiveSection(next);
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const handleStageProgress = useCallback((index: number, progress: number) => {
    setActiveStageIndex(index);
    setJourneyProgress(Math.max(0.08, Math.min(1, progress)));
  }, []);

  const handleSectionChange = useCallback((sectionId: string) => {
    setActiveSection(sectionId);
  }, []);

  useScrollChoreography({
    rootRef,
    onStageProgress: handleStageProgress,
    onSectionChange: handleSectionChange,
  });

  const activeStage = JOURNEY_STAGES[activeStageIndex] ?? JOURNEY_STAGES[0];
  const activeOutcome =
    OUTCOME_PERSPECTIVES.find((item) => item.id === perspective) ?? OUTCOME_PERSPECTIVES[0];
  if (!activeStage || !activeOutcome) return null;
  const gpaOutlook = formatAdmissionOutlook(previewGpa);
  const gpaGaugePercent = Math.round(((previewGpa - 3) / 2) * 100);

  return (
    <div ref={rootRef} className="landing-root">
      <LandingNav activeSection={activeSection} />

      <main id="main-content" tabIndex={-1} className="landing-main">
        {/* SCENE 1: HERO */}
        <section id="overview" tabIndex={-1} className="landing-hero-section">
          <div className="landing-hero ui-hero" data-image="campus">
            <img
              className="landing-hero-bg"
              src={LANDING_ASSETS.campus}
              alt=""
              width={1372}
              height={764}
              decoding="async"
              loading="eager"
            />
            <div className="landing-hero-scrim" aria-hidden="true" />
            <div className="landing-hero-inner">
              <div className="landing-hero-eyebrow landing-hero-stagger">
                <span>Колледж СПО ГУАП</span>
                <span aria-hidden="true">·</span>
                <span>Навигатор 2.0</span>
              </div>

              <h1 className="landing-hero-title landing-hero-stagger">Карьерный навигатор ГУАП</h1>

              <p className="landing-hero-lead landing-hero-stagger">
                Осознанный выбор технической профессии для школьников 8–11 классов: адаптивная
                диагностика, онлайн-профпробы, реальный расчёт шансов по среднему баллу аттестата и
                персональный маршрут в Колледж ГУАП.
              </p>

              <div className="landing-hero-actions landing-hero-stagger">
                {user ? (
                  <Link to={homeFor(user.role)} className="landing-btn landing-btn-primary">
                    <span>Открыть рабочий кабинет</span>
                    <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="landing-btn landing-btn-primary">
                      <span>Начать</span>
                      <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                    </Link>
                    <Link to="/login" className="landing-btn landing-btn-ghost">
                      Быстрый вход
                    </Link>
                  </>
                )}
              </div>

              <div className="landing-hero-strip landing-hero-stagger">
                <div className="landing-hero-metrics">
                  <div>
                    <span>Средний балл СПО</span>
                    <strong>3.00–5.00</strong>
                  </div>
                  <div>
                    <span>Этапы пути</span>
                    <strong>5 шагов к зачислению</strong>
                  </div>
                  <div>
                    <span>Для всех участников</span>
                    <strong>Ученик · Родитель · Колледж</strong>
                  </div>
                </div>
                <a href="#idea" className="landing-scroll-cue">
                  <span>Листайте историю вниз</span>
                  <ChevronDown size={18} strokeWidth={1.85} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* SCENE 2: PROBLEM & IDEA */}
        <section id="idea" tabIndex={-1} className="landing-band landing-idea-band">
          <div className="landing-container landing-idea-grid">
            <div className="landing-idea-copy">
              <p className="landing-eyebrow" data-stagger-reveal>
                02 / Проблема и идея проекта
              </p>
              <h2 className="landing-display-h2" data-stagger-reveal>
                Выбор специальности не должен быть догадкой за месяц до приёмной кампании
              </h2>
              <p className="landing-lead-muted" data-stagger-reveal>
                Абитуриенты видят десятки кодов специальностей и рекламных обещаний, но не понимают,
                как устроена реальная работа инженера или разработчика — и хватит ли среднего балла
                аттестата.
              </p>

              <div className="landing-thesis-pair" data-stagger-reveal>
                <div className="landing-thesis">
                  <span className="landing-thesis-tag">Без догадок</span>
                  <p>
                    Интересы проверяются не анкетой из 100 формальных вопросов, а живыми профпробами
                    под руководством методистов ГУАП.
                  </p>
                </div>
                <div className="landing-thesis">
                  <span className="landing-thesis-tag">Прозрачный конкурс</span>
                  <p>
                    Ориентир строится на среднем балле аттестата (3.00–5.00) с разделением бюджетных
                    и договорных мест по каждой программе СПО.
                  </p>
                </div>
              </div>
            </div>

            <div className="landing-idea-visual">
              <div className="landing-clip-reveal landing-photo-frame">
                <img
                  src={LANDING_ASSETS.editorialStudents}
                  alt="Студенты работают над инженерным прототипом беспилотной системы в лаборатории"
                  width={1376}
                  height={768}
                  loading="lazy"
                />
              </div>
              <div className="landing-floating-tag" data-parallax="28">
                <strong>9–11 классы · СПО</strong>
                <span>От интереса к практике в лабораториях Санкт-Петербурга</span>
              </div>
            </div>
          </div>
        </section>

        {/* SCENE 3: PLATFORM CAPABILITIES (5 DISTINCT CHAPTERS) */}
        <div className="landing-capabilities" aria-label="Возможности платформы">
          <div className="landing-container landing-chapters-intro">
            <p className="landing-eyebrow">03 / Возможности платформы</p>
            <h2 className="landing-display-h2">Пять инструментов, связанных в единую логику</h2>
          </div>

          {/* 3.1 DIAGNOSTICS — Split Left Photo / Right Telemetry */}
          <section id="diagnostics" tabIndex={-1} className="landing-band">
            <div className="landing-container landing-split-chapter">
              <div className="landing-chapter-media">
                <div className="ui-hero landing-chapter-hero" data-image="diagnostics">
                  <img
                    data-scroll-zoom
                    src={LANDING_ASSETS.diagnostics}
                    alt=""
                    width={1372}
                    height={764}
                    loading="lazy"
                  />
                </div>
                <div className="landing-media-badge" data-parallax="22">
                  <Compass size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>Адаптивная ветвящаяся модель</span>
                </div>
              </div>

              <div className="landing-chapter-body" data-slide-x="36">
                <span className="landing-chapter-num">01 · Диагностика</span>
                <h3>Адаптивная профориентационная диагностика</h3>
                <p>
                  Система подстраивает следующие вопросы под ваши ответы и быстро находит баланс
                  между разработкой ПО, инженерией беспилотных систем и информационной
                  безопасностью.
                </p>

                <div className="landing-bars-panel">
                  {DIAGNOSTIC_AXES.map((axis) => (
                    <div key={axis.label} className="landing-bar-row">
                      <div className="landing-bar-meta">
                        <span>{axis.label}</span>
                        <strong>{axis.percent}%</strong>
                      </div>
                      <div className="landing-bar-track">
                        <div
                          className="landing-bar-fill"
                          data-scrub-bar={`${axis.percent}%`}
                          style={{ inlineSize: `${axis.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 3.2 PROFESSIONAL TRIALS — Full-Bleed Architectural Widescreen Band */}
          <section id="trials" tabIndex={-1} className="landing-band landing-fullbleed-band">
            <div className="landing-container">
              <div className="ui-hero landing-widescreen-hero" data-image="trials">
                <img
                  data-scroll-zoom
                  src={LANDING_ASSETS.trials}
                  alt=""
                  width={1372}
                  height={764}
                  loading="lazy"
                />
                <div className="landing-hero-scrim" aria-hidden="true" />
                <div className="landing-widescreen-copy">
                  <div className="landing-widescreen-pill">
                    <FlaskConical size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>02 · Онлайн и очные профпробы</span>
                  </div>
                  <h3>Почувствуйте профессию до подачи документов</h3>
                  <p>
                    Пошаговые практические модули: видеоразбор от преподавателя, техническое
                    задание, проверка по понятной рубрике оценивания и цифровой сертификат в
                    портфолио.
                  </p>
                  <div className="landing-widescreen-specs">
                    <span>Онлайн-тренажёры 24/7</span>
                    <span>Очные смены в Колледже ГУАП</span>
                    <span>Комментарий рецензента</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3.3 COLLEGE PROGRAMS — Editorial Ledger + Architectural Entrance */}
          <section id="college" tabIndex={-1} className="landing-band">
            <div className="landing-container landing-split-chapter landing-split-reverse">
              <div className="landing-chapter-body" data-slide-x="-36">
                <span className="landing-chapter-num">03 · Колледж (ФПТИ) СПО ГУАП</span>
                <h2>Колледж ГУАП</h2>
                <p>
                  Актуальные специальности среднего профессионального образования после 9-го и 11-го
                  классов с указанием сроков обучения, бюджета и проходного балла аттестата.
                </p>

                <div
                  className="landing-ledger"
                  role="region"
                  aria-label="Примеры программ СПО ГУАП"
                >
                  {COLLEGE_PROGRAMS.map((row) => (
                    <div key={row.code} className="landing-ledger-row">
                      <span className="landing-ledger-code">{row.code}</span>
                      <div className="landing-ledger-info">
                        <strong>{row.title}</strong>
                        <span>
                          {row.duration} · {row.seats}
                        </span>
                      </div>
                      <span className="landing-ledger-gpa">от {row.budgetGpa}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="landing-chapter-media">
                <div className="ui-hero landing-chapter-hero" data-image="college">
                  <img
                    data-scroll-zoom
                    src={LANDING_ASSETS.college}
                    alt=""
                    width={1372}
                    height={764}
                    loading="lazy"
                  />
                </div>
                <div className="landing-media-badge" data-parallax="-24">
                  <GraduationCap size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>Приём по конкурсу аттестатов</span>
                </div>
              </div>
            </div>
          </section>

          {/* 3.4 ADMISSION CHANCES — Dark Lab Band + Live GPA Meter */}
          <section id="admission" tabIndex={-1} className="landing-band landing-admission-band">
            <div className="landing-container landing-admission-grid">
              <div className="landing-admission-media">
                <div className="landing-photo-frame">
                  <img
                    data-scroll-zoom
                    src={LANDING_ASSETS.editorialAerospaceLab}
                    alt="Инженерная лаборатория аэрокосмического и робототехнического профиля"
                    width={1376}
                    height={768}
                    loading="lazy"
                  />
                </div>
              </div>

              <div className="landing-admission-copy" data-slide-x="32">
                <span className="landing-chapter-num">04 · Оценка шансов поступления</span>
                <h3>Реалистичный расчёт по среднему баллу аттестата (3.00–5.00)</h3>
                <p>
                  Переместите ползунок и посмотрите, как платформа оценивает ваши шансы поступления
                  в Колледж ГУАП на бюджет и договорную форму.
                </p>

                <div className="landing-gpa-widget">
                  <div className="landing-gpa-top">
                    <label htmlFor="landing-gpa-range">Ваш средний балл аттестата</label>
                    <output htmlFor="landing-gpa-range">{previewGpa.toFixed(2)}</output>
                  </div>

                  <input
                    id="landing-gpa-range"
                    type="range"
                    min={3}
                    max={5}
                    step={0.05}
                    value={previewGpa}
                    onChange={(event) => setPreviewGpa(Number(event.currentTarget.value))}
                    className="landing-gpa-range"
                  />

                  <div className="landing-gpa-scale" aria-hidden="true">
                    <span>3.00</span>
                    <span>4.00</span>
                    <span>4.50</span>
                    <span>5.00</span>
                  </div>

                  <div className="landing-gpa-meter" aria-hidden="true">
                    <div
                      className="landing-gpa-meter-fill"
                      style={{ inlineSize: `${gpaGaugePercent}%` }}
                    />
                  </div>

                  <div className="landing-gpa-verdict" data-tone={gpaOutlook.tone}>
                    <BarChart3 size={18} strokeWidth={1.75} aria-hidden="true" />
                    <div>
                      <strong>{gpaOutlook.status}</strong>
                      <p>{gpaOutlook.note}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3.5 PERSONAL ROADMAP — Atrium + Floating Route Nodes */}
          <section id="roadmap" tabIndex={-1} className="landing-band">
            <div className="landing-container landing-roadmap-grid">
              <div className="landing-chapter-body" data-slide-x="-32">
                <span className="landing-chapter-num">05 · Персональный маршрут</span>
                <h3>От первого интереса к приказу о зачислении</h3>
                <p>
                  Вместо разрозненных заметок школьник и родитель видят цельную дорожную карту:
                  какие пробы закрыты, какой балл аттестата нужен сейчас и что делать на следующем
                  шаге.
                </p>
                <div className="landing-roadmap-pills">
                  <span>
                    <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                    Контроль среднего балла 8–11 классов
                  </span>
                  <span>
                    <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                    Согласия и прогресс для родителей
                  </span>
                  <span>
                    <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                    Синхронизация с ИИ-ассистентом «Нави»
                  </span>
                </div>
              </div>

              <div className="landing-roadmap-visual">
                <div className="landing-clip-reveal landing-photo-frame">
                  <img
                    src={LANDING_ASSETS.editorialCampusHall}
                    alt="Современный атриум университетского кампуса с тёплым деревом и стеклом"
                    width={1376}
                    height={768}
                    loading="lazy"
                  />
                </div>
                <div className="landing-roadmap-nodes" data-parallax="24">
                  <div className="landing-node-item" data-state="done">
                    <RouteIcon size={16} strokeWidth={1.85} aria-hidden="true" />
                    <span>Диагностика пройдена</span>
                  </div>
                  <div className="landing-node-item" data-state="active">
                    <Sparkles size={16} strokeWidth={1.85} aria-hidden="true" />
                    <span>Профпроба · Колледж ГУАП</span>
                  </div>
                  <div className="landing-node-item">
                    <Award size={16} strokeWidth={1.85} aria-hidden="true" />
                    <span>Готовность аттестата · 4.65</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* SCENE 4: HOW IT WORKS — STICKY SCROLL JOURNEY */}
        <section id="journey" tabIndex={-1} className="landing-band landing-journey-band">
          <div className="landing-container landing-journey-track">
            <div className="landing-journey-sticky">
              <div className="landing-journey-head">
                <p className="landing-eyebrow">04 / Как работает навигатор</p>
                <h2 className="landing-display-h2">Последовательный маршрут без лишнего шума</h2>
              </div>

              <div className="landing-journey-layout">
                <div className="landing-journey-rail" role="tablist" aria-label="Этапы навигатора">
                  <div className="landing-rail-track" aria-hidden="true">
                    <div
                      className="landing-rail-fill"
                      style={{ blockSize: `${Math.round(journeyProgress * 100)}%` }}
                    />
                  </div>
                  {JOURNEY_STAGES.map((stage, index) => {
                    const active = index === activeStageIndex;
                    return (
                      <button
                        key={stage.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className="landing-rail-step"
                        data-active={active ? 'true' : undefined}
                        onClick={() => {
                          setActiveStageIndex(index);
                          setJourneyProgress((index + 1) / JOURNEY_STAGES.length);
                        }}
                      >
                        <span className="landing-rail-num">{stage.step}</span>
                        <span className="landing-rail-copy">
                          <strong>{stage.title}</strong>
                          <span>{stage.outcome}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="landing-journey-stage" role="tabpanel">
                  <div className="landing-stage-top">
                    <span className="landing-stage-badge">
                      Шаг {activeStage.step} из 0{JOURNEY_STAGES.length}
                    </span>
                    <span className="landing-stage-metric">
                      {activeStage.metricLabel}: <strong>{activeStage.metricValue}</strong>
                    </span>
                  </div>

                  <h3>{activeStage.title}</h3>
                  <p className="landing-stage-summary">{activeStage.summary}</p>

                  <div className="landing-stage-outcome">
                    <span>Что получает пользователь на этом этапе</span>
                    <strong>{activeStage.outcome}</strong>
                  </div>

                  <div className="landing-stage-tags">
                    {activeStage.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SCENE 5: OUTCOME — PRODUCT INTERFACE SHOWCASE */}
        <section id="outcome" tabIndex={-1} className="landing-band landing-outcome-band">
          <div className="landing-container">
            <div className="landing-outcome-head">
              <div>
                <p className="landing-eyebrow">05 / Результат работы на платформе</p>
                <h2 className="landing-display-h2">Реальная картина вместо разрозненных догадок</h2>
              </div>

              <div className="landing-perspective-tabs" role="tablist" aria-label="Вид по роли">
                {OUTCOME_PERSPECTIVES.map((item) => {
                  const selected = item.id === perspective;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className="landing-perspective-btn"
                      onClick={() => setPerspective(item.id)}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="landing-outcome-frame">
              <div className="landing-mockup-bar">
                <div className="landing-mockup-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="landing-mockup-title">
                  Карьерный навигатор ГУАП · {activeOutcome.label}
                </span>
                <span className="landing-mockup-status">
                  <ShieldCheck size={14} strokeWidth={1.85} aria-hidden="true" />
                  <span>Данные синхронизированы</span>
                </span>
              </div>

              <div className="landing-mockup-body">
                <div className="landing-mockup-header">
                  <div>
                    <h3>{activeOutcome.headerTitle}</h3>
                    <p>{activeOutcome.headerMeta}</p>
                  </div>
                  <div className="landing-mockup-kpi">
                    <span>{activeOutcome.kpiLabel}</span>
                    <strong>{activeOutcome.kpiValue}</strong>
                  </div>
                </div>

                <div className="landing-mockup-grid">
                  {activeOutcome.pillars.map((pillar) => (
                    <div key={pillar.title} className="landing-mockup-pillar">
                      <div className="landing-mockup-pillar-top">
                        <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{pillar.status}</span>
                      </div>
                      <strong>{pillar.title}</strong>
                      <p>{pillar.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="landing-mockup-footer">
                  {activeOutcome.highlights.map((metric) => (
                    <div key={metric.label} className="landing-mockup-metric">
                      <span>{metric.label}</span>
                      <strong>{metric.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SCENE 6: FINAL CTA + FOOTER */}
        <section id="start" tabIndex={-1} className="landing-final-band">
          <div className="landing-container landing-final-inner">
            <p className="landing-eyebrow">06 / Начните путь в ГУАП</p>
            <h2 className="landing-final-title">
              Сформируйте персональный образовательный маршрут уже сегодня
            </h2>
            <p className="landing-final-lead">
              Регистрация занимает две минуты. Доступны сценарии ученика, родителя и организации
              Колледжа ГУАП.
            </p>
            <div className="landing-final-actions">
              {user ? (
                <Link to={homeFor(user.role)} className="landing-btn landing-btn-primary">
                  <span>Перейти в личный кабинет</span>
                  <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="landing-btn landing-btn-primary">
                    <span>Создать аккаунт</span>
                    <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="landing-btn landing-btn-outline">
                    Войти
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-brand">
            <strong>Карьерный навигатор ГУАП</strong>
            <span>Платформа профориентации и поступления в Колледж СПО ГУАП</span>
          </div>
          <div className="landing-footer-links">
            <Link to="/login">Вход</Link>
            <Link to="/register">Создать аккаунт</Link>
            <Link to="/operator/login">Вход для оператора</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
