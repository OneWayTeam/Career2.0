import { getNextActiveRoadmapStep } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bot,
  Calculator,
  ChevronRight,
  Compass,
  Cpu,
  GraduationCap,
  Map,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { notificationsRepository } from '@/services/notificationsRepository';
import {
  calculateReadiness,
  mapRoadmapTargetToWebRoute,
  normalizeCertificateGpa,
  studentQueryKeys,
  studentRepository,
} from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { Badge, Card, ErrorState, Skeleton } from '@/ui';
import campusHero from '../../../../mobile/assets/images/hero-campus.jpg';
import './student.css';

export interface AdmissionDeadline {
  id: string;
  title: string;
  dateLabel: string;
  hint: string;
  href: string;
}

/** Reference dates of the GUAP College (СПО) 2026 admission campaign. */
export const ADMISSION_DEADLINES: readonly AdmissionDeadline[] = [
  {
    id: 'docs',
    title: 'Приём аттестатов в Колледж ГУАП (бюджет)',
    dateLabel: '15.08.2026',
    hint: 'Проверьте средний балл аттестата в калькуляторе',
    href: '/student/calculator',
  },
  {
    id: 'consent',
    title: 'Подача оригинала аттестата на зачисление',
    dateLabel: '18.08.2026',
    hint: 'Сравните специальности СПО и проходные баллы',
    href: '/student/specialties',
  },
  {
    id: 'enrollment_order',
    title: 'Приказ о зачислении в Колледж ГУАП',
    dateLabel: '22.08.2026',
    hint: 'Проверьте итоговые списки и специальности СПО',
    href: '/student/specialties',
  },
];

const QUICK_ACTIONS = [
  {
    id: 'trials',
    label: 'Профпробы',
    description: 'Практические кейсы Колледжа ГУАП',
    href: '/student/trials',
    Icon: Cpu,
  },
  {
    id: 'diagnostics',
    label: 'Диагностика',
    description: 'Адаптивный тест склонностей',
    href: '/student/diagnostics',
    Icon: Compass,
  },
  {
    id: 'roadmap',
    label: 'Карта маршрута',
    description: 'Пошаговый план поступления в СПО',
    href: '/student/roadmap',
    Icon: Map,
  },
  {
    id: 'calculator',
    label: 'Калькулятор аттестата',
    description: 'Шансы на бюджет и контракт',
    href: '/student/calculator',
    Icon: Calculator,
  },
  {
    id: 'specialties',
    label: 'Специальности СПО',
    description: 'Проходные баллы и бюджетные места',
    href: '/student/specialties',
    Icon: GraduationCap,
  },
  {
    id: 'navi',
    label: 'ИИ Нави',
    description: 'Консультант по поступлению в ГУАП',
    href: '/student/navi',
    Icon: Bot,
  },
] as const;

function DashboardSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="block" />
      <div className="student-skeleton-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
      <Skeleton variant="block" />
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="student-ring" role="img" aria-label={`Прогресс маршрута: ${clamped}%`}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle
          className="student-ring-track"
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          strokeWidth="6"
        />
        <circle
          className="student-ring-fill"
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="student-ring-value">{clamped}%</span>
    </div>
  );
}

export function StudentDashboardPage() {
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const hasSyncedUnreadCount = useAppStore((state) => state.hasSyncedUnreadCount);

  const dashboardQuery = useQuery({
    queryKey: studentQueryKeys.dashboard,
    queryFn: async ({ signal }) => {
      const [profile, roadmap, achievementsData, notifications] = await Promise.all([
        studentRepository.getProfile(signal),
        studentRepository.getRoadmap(signal),
        studentRepository.getAchievements(signal),
        notificationsRepository.listNotifications({ page: 1, limit: 50 }),
      ]);
      const specialtyKey = roadmap.currentGoalSpecialtyCode ?? roadmap.currentGoalSpecialtyId;
      const goalSpecialty = specialtyKey
        ? await studentRepository.getGoalSpecialty(specialtyKey, signal)
        : null;

      return {
        profile,
        roadmap,
        achievements: achievementsData.achievements,
        unreadCount: notifications.unreadCount,
        goalSpecialty,
      };
    },
    retry: false,
  });

  useEffect(() => {
    if (!dashboardQuery.data || hasSyncedUnreadCount) return;
    setUnreadCount(dashboardQuery.data.unreadCount);
  }, [dashboardQuery.data, hasSyncedUnreadCount, setUnreadCount]);

  if (dashboardQuery.isPending) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="student-workspace">
        <Card>
          <ErrorState
            title="Не удалось загрузить главную страницу"
            description="Проверьте подключение и попробуйте обновить данные кабинета школьника"
            onRetry={() => void dashboardQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const { profile, roadmap, achievements, goalSpecialty } = dashboardQuery.data;
  const studentGpa = normalizeCertificateGpa(profile.gpaOrExamScore);
  const targetCutoff = goalSpecialty
    ? normalizeCertificateGpa(goalSpecialty.cutoffScoreLastYear)
    : 4.68;
  const readinessPercent = calculateReadiness(studentGpa, targetCutoff);
  const nextStep = getNextActiveRoadmapStep(roadmap.steps);
  const completedStepsCount = roadmap.steps.filter((step) => step.status === 'COMPLETED').length;
  const unlockedAchievementsCount = achievements.filter(
    (item) => item.progressPercent >= 100,
  ).length;

  return (
    <div className="student-workspace">
      <section className="student-hero" aria-label="Целевая траектория поступления в Колледж ГУАП">
        <img src={campusHero} alt="" className="student-hero-bg" aria-hidden="true" />

        <div className="student-hero-top">
          <div className="student-hero-copy">
            <div className="student-hero-eyebrow">
              <span>Целевая траектория СПО</span>
              <span className="student-hero-code">
                {goalSpecialty ? goalSpecialty.code : 'Колледж ГУАП'}
              </span>
            </div>
            <h1>{goalSpecialty ? goalSpecialty.title : roadmap.currentGoalTitle}</h1>
            <p className="student-hero-institute">
              {goalSpecialty ? goalSpecialty.instituteName : 'Колледж (ФПТИ) СПО ГУАП · приём 2026'}
            </p>
          </div>

          <div className="student-hero-readiness">
            <span className="student-hero-readiness-value">{readinessPercent}%</span>
            <span className="student-hero-readiness-label">готовность по аттестату</span>
          </div>
        </div>

        <div className="student-hero-progress">
          <div className="student-hero-progress-row">
            <span>Средний балл аттестата к проходному ориентиру</span>
            <span className="student-hero-progress-score">
              {studentGpa.toFixed(2)} / {targetCutoff.toFixed(2)}
            </span>
          </div>
          <div className="student-hero-track" aria-hidden="true">
            <div
              className="student-hero-track-fill"
              style={{ width: `${Math.min(100, Math.max(6, readinessPercent))}%` }}
            />
          </div>
        </div>

        <div className="student-hero-actions">
          <Link to="/student/calculator" className="student-hero-cta student-hero-cta--primary">
            <Calculator size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Калькулятор аттестата</span>
          </Link>
          <Link to="/student/roadmap" className="student-hero-cta student-hero-cta--secondary">
            <Map size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Маршрут</span>
          </Link>
        </div>
      </section>

      <section className="student-section" aria-labelledby="student-quick-actions-heading">
        <div className="student-section-head">
          <h2 id="student-quick-actions-heading">Быстрые действия</h2>
          <Link to="/student/more" className="student-section-link">
            Все сервисы
          </Link>
        </div>
        <div className="student-quick-grid">
          {QUICK_ACTIONS.map(({ id, label, description, href, Icon }) => (
            <Link key={id} to={href} className="student-quick-tile">
              <span className="student-quick-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={1.75} />
              </span>
              <span className="student-quick-copy">
                <strong>{label}</strong>
                <span>{description}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="student-dashboard-grid">
        <Card className="student-next-card">
          <div className="student-next-body">
            <ProgressRing value={roadmap.completionPercent} />
            <div className="student-next-copy">
              <span className="student-next-kicker">Следующий шаг</span>
              <h3>{nextStep ? nextStep.title : 'Все этапы маршрута выполнены'}</h3>
              <p>
                {nextStep
                  ? nextStep.description
                  : 'Вы завершили основные этапы подготовки к поступлению в Колледж ГУАП'}
              </p>
            </div>
          </div>

          <div className="student-next-actions">
            {nextStep && (
              <Link
                to={mapRoadmapTargetToWebRoute(nextStep.targetRoute)}
                className="student-link-btn student-link-btn--primary"
              >
                <span>Перейти к шагу</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}
            <Link to="/student/roadmap" className="student-link-btn student-link-btn--secondary">
              Весь маршрут
            </Link>
          </div>
        </Card>

        <div className="student-stats-grid" aria-label="Показатели прогресса школьника">
          <div className="student-stat-card">
            <span className="student-stat-label">Опыт траектории</span>
            <span className="student-stat-value">{profile.xp} XP</span>
            <span className="student-stat-detail">Уровень {profile.level}</span>
          </div>

          <div className="student-stat-card">
            <span className="student-stat-label">Выполнено этапов</span>
            <span className="student-stat-value">
              {completedStepsCount} из {roadmap.steps.length}
            </span>
            <span className="student-stat-detail">Маршрут Колледжа ГУАП</span>
          </div>

          <Link to="/student/achievements" className="student-stat-card">
            <span className="student-stat-label">Достижения</span>
            <span className="student-stat-value">
              {unlockedAchievementsCount}/{achievements.length}
            </span>
            <span className="student-stat-detail">Открыть награды</span>
          </Link>

          <Link to="/student/profile" className="student-stat-card">
            <span className="student-stat-label">Балл аттестата</span>
            <span className="student-stat-value">{studentGpa.toFixed(2)}</span>
            <span className="student-stat-detail">{profile.gradeOrCourse ?? '9 класс'}</span>
          </Link>
        </div>
      </div>

      <section className="student-section" aria-labelledby="student-deadlines-heading">
        <div className="student-section-head">
          <h2 id="student-deadlines-heading">Сроки приёма в Колледж ГУАП 2026</h2>
        </div>

        <ul className="student-deadline-list">
          {ADMISSION_DEADLINES.map((deadline) => (
            <li key={deadline.id} className="student-deadline-item">
              <Link to={deadline.href} className="student-deadline-link">
                <span className="student-deadline-copy">
                  <strong>{deadline.title}</strong>
                  <span>{deadline.hint}</span>
                </span>
                <span className="student-deadline-meta">
                  <Badge tone="warning">
                    <span className="student-tabular">{deadline.dateLabel}</span>
                  </Badge>
                  <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
