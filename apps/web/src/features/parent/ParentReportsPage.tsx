import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  Clock,
  Lock,
  Printer,
  ShieldCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatEducationStage,
  formatParentApiError,
  formatParentDate,
  formatPassingConditions,
  formatRublesPerYear,
  formatSpecialtyAffiliation,
  formatSpecialtyLevel,
  formatStudyForm,
  type ParentAdmissionChanceBand,
  type ParentChildReport,
  type ParentRecommendationPriority,
  type ParentReportQuotaSlot,
  type ParentRoadmapStep,
  type ParentTrialItem,
  parentDemoData,
  parentQueryKeys,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, EmptyState, ErrorState, Skeleton } from '@/ui';
import { ChildSwitcherBar } from './ChildSwitcherBar';
import { LinkChildModal } from './LinkChildModal';
import {
  ParentGpaScale,
  ParentProgressRing,
  ParentProgressTrack,
  ParentStatusText,
} from './ParentVisuals';
import './parent.css';

function getAdmissionBandMeta(band: ParentAdmissionChanceBand): {
  label: string;
  tone: 'success' | 'warning' | 'neutral';
} {
  switch (band) {
    case 'HIGH':
      return { label: 'Высокие шансы', tone: 'success' };
    case 'BORDERLINE':
      return { label: 'Погранично', tone: 'warning' };
    case 'BELOW':
      return { label: 'Нужно подтянуть балл', tone: 'neutral' };
  }
}

function getPriorityMeta(priority: ParentRecommendationPriority): {
  label: string;
  tone: 'warning' | 'brand' | 'neutral';
} {
  switch (priority) {
    case 'HIGH':
      return { label: 'Приоритет', tone: 'warning' };
    case 'MEDIUM':
      return { label: 'Планово', tone: 'brand' };
    case 'LOW':
      return { label: 'Дополнительно', tone: 'neutral' };
  }
}

function formatApplicationStatus(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'Новая заявка';
    case 'IN_REVIEW':
      return 'На рассмотрении';
    case 'RECOMMENDED':
      return 'Рекомендован к зачислению';
    case 'SUBMITTED':
      return 'Подана';
    case 'CONFIRMED':
    case 'APPROVED':
    case 'ENROLLED':
      return 'Одобрена';
    case 'DRAFT':
      return 'Черновик';
    default:
      return status;
  }
}

function formatTrialStatus(status: ParentTrialItem['status']): {
  label: string;
  tone: 'success' | 'brand' | 'neutral';
} {
  if (status === 'COMPLETED') {
    return { label: 'Завершена', tone: 'success' };
  }
  if (status === 'IN_PROGRESS') {
    return { label: 'В процессе', tone: 'brand' };
  }
  return { label: 'Записан', tone: 'neutral' };
}

function StepStatusIcon({ status }: { status: ParentRoadmapStep['status'] }) {
  if (status === 'COMPLETED') {
    return <Check size={12} strokeWidth={2.4} aria-hidden="true" />;
  }
  if (status === 'ACTIVE') {
    return <Clock size={12} strokeWidth={2} aria-hidden="true" />;
  }
  return <Lock size={11} strokeWidth={1.85} aria-hidden="true" />;
}

function ReportSkeleton() {
  return (
    <div aria-busy="true" className="parent-skeleton-stack">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <div className="parent-report-quota-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
      <Skeleton variant="block" />
    </div>
  );
}

function QuotaCard({
  kind,
  slot,
  campaignYear,
}: {
  kind: 'BUDGET' | 'PAID';
  slot: ParentReportQuotaSlot | null;
  campaignYear: number | null;
}) {
  const isBudget = kind === 'BUDGET';
  const heading = isBudget ? 'Бюджет' : 'Платное';
  const emptyBadge = isBudget ? 'Нет бюджетных мест' : 'Нет платных мест';
  const isAvailable = Boolean(slot && slot.available && slot.placesCount > 0);
  const tuitionLabel = !isBudget && slot ? formatRublesPerYear(slot.tuitionPerYearRub) : null;
  const yearLabel = slot?.year ?? campaignYear;

  return (
    <div
      className="parent-report-quota-card"
      data-kind={kind}
      data-available={isAvailable ? 'true' : 'false'}
    >
      <div className="parent-report-quota-head">
        <div>
          <h3>{heading}</h3>
          {yearLabel !== null && (
            <span className="parent-report-quota-year">Кампания {yearLabel}</span>
          )}
        </div>
        {isAvailable ? (
          <ParentStatusText tone={isBudget ? 'success' : 'brand'}>Приём открыт</ParentStatusText>
        ) : (
          <span className="parent-report-quota-closed">{emptyBadge}</span>
        )}
      </div>

      {isAvailable && slot ? (
        <dl className="parent-report-quota-metrics">
          <div>
            <dt>Проходной балл</dt>
            <dd className="parent-mono">
              {slot.passingGpa !== null ? slot.passingGpa.toFixed(2) : 'Порог не задан'}
            </dd>
          </div>
          <div>
            <dt>Количество мест</dt>
            <dd className="parent-mono">{slot.placesCount}</dd>
          </div>
          <div>
            <dt>Форма обучения</dt>
            <dd>{formatStudyForm(slot.studyForm)}</dd>
          </div>
          {tuitionLabel && (
            <div>
              <dt>Стоимость</dt>
              <dd className="parent-mono">{tuitionLabel}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="parent-report-quota-empty">
          {slot
            ? `${emptyBadge} (${formatStudyForm(slot.studyForm)}, ${slot.year})`
            : `${emptyBadge} в текущей приёмной кампании`}
        </p>
      )}
    </div>
  );
}

function ReportBody({ report }: { report: ParentChildReport }) {
  const { student, visibilityScope, targetSpecialty } = report;
  const studentMeta = [
    formatEducationStage(student.educationStage, student.gradeOrCourse),
    student.city,
  ]
    .filter(Boolean)
    .join(' · ');

  const targetLevelLabel = formatSpecialtyLevel(targetSpecialty?.level);
  const targetAffiliation = targetSpecialty
    ? formatSpecialtyAffiliation(targetSpecialty.organizationName, targetSpecialty.instituteName)
    : null;
  const activeConditionsText = formatPassingConditions(targetSpecialty?.activePassingConditions);
  const admissionBand = targetSpecialty?.admissionChance
    ? getAdmissionBandMeta(targetSpecialty.admissionChance.band)
    : null;

  const hasScaleData =
    student.gpa !== null && targetSpecialty !== null && targetSpecialty.activePassingGpa !== null;

  return (
    <article className="parent-report-sheet" aria-label={`Сводный отчёт по ${student.fullName}`}>
      <header className="parent-report-masthead">
        <div className="parent-report-masthead-copy">
          <span className="parent-masthead-kicker">
            Сводный отчёт родителя · {studentMeta || 'Профиль школьника'}
          </span>
          <h2>{student.fullName}</h2>
          <div className="parent-step-meta">
            <span>
              <Calendar size={14} strokeWidth={1.65} aria-hidden="true" />
              <span>Сформирован {formatParentDate(report.generatedAt)}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>База: {student.baseGrade === 'GRADE_11' ? '11 классов' : '9 классов'}</span>
            {student.xp > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="parent-xp-text">
                  Уровень {student.level} · {student.xp} XP
                </span>
              </>
            )}
          </div>
        </div>

        <div className="parent-report-masthead-actions parent-no-print">
          <Button variant="primary" onClick={() => window.print()}>
            <Printer size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Распечатать отчёт</span>
          </Button>
        </div>
      </header>

      <section
        className="parent-report-section parent-report-admission"
        aria-labelledby="report-admission-heading"
      >
        <div className="parent-section-head">
          <h2 id="report-admission-heading">Целевая специальность и условия приёма</h2>
          {admissionBand && targetSpecialty?.admissionChance && (
            <ParentStatusText tone={admissionBand.tone}>{admissionBand.label}</ParentStatusText>
          )}
        </div>

        {targetSpecialty ? (
          <div className="parent-report-admission-body">
            <div className="parent-report-specialty-lead">
              <div className="parent-report-specialty-title-block">
                <div className="parent-report-specialty-kicker">
                  <span className="parent-specialty-code">{targetSpecialty.code}</span>
                  {targetLevelLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{targetLevelLabel}</span>
                    </>
                  )}
                  {targetSpecialty.campaignYear !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Приём {targetSpecialty.campaignYear}</span>
                    </>
                  )}
                </div>
                <h3>{targetSpecialty.title}</h3>
                {targetAffiliation && (
                  <p className="parent-report-specialty-org">{targetAffiliation}</p>
                )}
              </div>

              {report.activeApplication && report.activeApplication.matchesTargetSpecialty && (
                <div className="parent-report-application-note">
                  <span className="parent-instrument-label">Заявка на целевую специальность</span>
                  <strong>{formatApplicationStatus(report.activeApplication.status)}</strong>
                  <span className="parent-instrument-caption">
                    {report.activeApplication.fundingType === 'BUDGET' ? 'Бюджет' : 'Платное'} ·{' '}
                    {report.activeApplication.baseGrade === 'GRADE_11' ? '11 кл.' : '9 кл.'}
                    {report.activeApplication.submittedAt
                      ? ` · ${formatParentDate(report.activeApplication.submittedAt)}`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            {report.activeApplication && !report.activeApplication.matchesTargetSpecialty && (
              <div
                className="parent-report-application-note parent-report-application-other"
                role="note"
              >
                <span className="parent-instrument-label">
                  Активная заявка подана на другую специальность
                </span>
                <strong>
                  {[report.activeApplication.specialtyCode, report.activeApplication.specialtyTitle]
                    .filter(Boolean)
                    .join(' · ') || 'Другая специальность'}
                </strong>
                <span className="parent-instrument-caption">
                  Статус: {formatApplicationStatus(report.activeApplication.status)} ·{' '}
                  {report.activeApplication.fundingType === 'BUDGET' ? 'Бюджет' : 'Платное'} ·{' '}
                  {report.activeApplication.baseGrade === 'GRADE_11' ? '11 кл.' : '9 кл.'}
                  {report.activeApplication.organizationName
                    ? ` · ${report.activeApplication.organizationName}`
                    : ''}
                  {report.activeApplication.submittedAt
                    ? ` · ${formatParentDate(report.activeApplication.submittedAt)}`
                    : ''}
                </span>
              </div>
            )}

            <div className="parent-report-gpa-panel">
              <div className="parent-instrument-head">
                <span className="parent-instrument-label">Средний балл аттестата</span>
                {targetSpecialty.admissionChance ? (
                  <span className="parent-report-chance-detail">
                    Готовность {targetSpecialty.admissionChance.readinessPercent}% ·{' '}
                    {targetSpecialty.admissionChance.delta >= 0
                      ? `+${targetSpecialty.admissionChance.delta.toFixed(2)}`
                      : targetSpecialty.admissionChance.delta.toFixed(2)}{' '}
                    (
                    {targetSpecialty.admissionChance.comparedAgainst === 'BUDGET'
                      ? 'бюджет'
                      : 'платное'}
                    )
                  </span>
                ) : (
                  <ParentStatusText tone="neutral">
                    {student.gpa === null ? 'Балл не указан' : 'Порог не задан'}
                  </ParentStatusText>
                )}
              </div>

              <div className="parent-instrument-readout">
                <span className="parent-instrument-figure">
                  {student.gpa !== null ? student.gpa.toFixed(2) : 'Не указан'}
                </span>
                <span className="parent-instrument-caption">
                  {targetSpecialty.activePassingGpa !== null
                    ? activeConditionsText
                      ? `Проходной ориентир: ${targetSpecialty.activePassingGpa.toFixed(2)} · ${activeConditionsText}`
                      : `Проходной ориентир: ${targetSpecialty.activePassingGpa.toFixed(2)}`
                    : 'Порог не задан'}
                </span>
              </div>

              {hasScaleData ? (
                <ParentGpaScale gpa={student.gpa} passingGpa={targetSpecialty.activePassingGpa} />
              ) : (
                <p className="parent-empty-note">
                  {student.gpa === null
                    ? 'Средний балл аттестата пока не указан в профиле школьника.'
                    : 'Проходной порог для выбранной кампании не задан.'}
                </p>
              )}
            </div>

            <div className="parent-report-quota-grid">
              <QuotaCard
                kind="BUDGET"
                slot={targetSpecialty.budget}
                campaignYear={targetSpecialty.campaignYear}
              />
              <QuotaCard
                kind="PAID"
                slot={targetSpecialty.paid}
                campaignYear={targetSpecialty.campaignYear}
              />
            </div>
          </div>
        ) : (
          <div className="parent-report-empty-block">
            <p className="parent-empty-note">
              Целевая специальность ещё не выбрана. После выбора направления в профиле ребёнка здесь
              появятся квоты на бюджетные и платные места и оценка шансов поступления.
            </p>
            <div className="parent-report-gpa-inline">
              <span className="parent-instrument-label">Средний балл аттестата:</span>
              <strong className="parent-mono">
                {student.gpa !== null ? student.gpa.toFixed(2) : 'Не указан'}
              </strong>
            </div>
          </div>
        )}
      </section>

      <div className="parent-report-two-col">
        <section className="parent-report-section" aria-labelledby="report-roadmap-heading">
          <div className="parent-section-head">
            <h2 id="report-roadmap-heading">Маршрут подготовки</h2>
            <Link to="/parent/progress" className="parent-section-link parent-no-print">
              <span>Открыть маршрут</span>
              <ArrowRight size={14} strokeWidth={1.65} aria-hidden="true" />
            </Link>
          </div>

          {!visibilityScope.canViewRoadmap ? (
            <p className="parent-report-restricted">Доступ ограничен настройками ребёнка</p>
          ) : report.roadmapSummary ? (
            <div className="parent-report-roadmap-body">
              <div className="parent-roadmap-summary-top">
                <ParentProgressRing
                  value={report.roadmapSummary.completionPercent}
                  size={66}
                  strokeWidth={5}
                  label={`Выполнение маршрута: ${report.roadmapSummary.completionPercent}%`}
                  tone={report.roadmapSummary.completionPercent >= 100 ? 'success' : 'brand'}
                />
                <div className="parent-roadmap-summary-copy">
                  <h3>{report.roadmapSummary.currentGoalTitle}</h3>
                  <span>
                    Выполнено {report.roadmapSummary.completedSteps} из{' '}
                    {report.roadmapSummary.totalSteps} этапов
                  </span>
                  {report.roadmapSummary.activeStepTitle && (
                    <span className="parent-report-active-step">
                      Текущий этап: {report.roadmapSummary.activeStepTitle}
                    </span>
                  )}
                </div>
              </div>

              {report.roadmapSummary.steps.length > 0 && (
                <ol className="parent-report-steps-list">
                  {report.roadmapSummary.steps.map((step) => (
                    <li key={step.id} className="parent-report-step-item" data-status={step.status}>
                      <span className="parent-report-step-icon" data-status={step.status}>
                        <StepStatusIcon status={step.status} />
                      </span>
                      <div className="parent-report-step-copy">
                        <span>
                          {step.order}. {step.title}
                        </span>
                        {step.completedAt && (
                          <small>Завершено {formatParentDate(step.completedAt)}</small>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : (
            <p className="parent-empty-note">Маршрут подготовки ещё не сформирован.</p>
          )}
        </section>

        <section className="parent-report-section" aria-labelledby="report-trials-heading">
          <div className="parent-section-head">
            <h2 id="report-trials-heading">Профпробы</h2>
            <Link to="/parent/progress?tab=trials" className="parent-section-link parent-no-print">
              <span>Все профпробы</span>
              <ArrowRight size={14} strokeWidth={1.65} aria-hidden="true" />
            </Link>
          </div>

          {!visibilityScope.canViewTrials ? (
            <p className="parent-report-restricted">Доступ ограничен настройками ребёнка</p>
          ) : report.trialsSummary ? (
            <div className="parent-report-trials-body">
              <div className="parent-kpi-ledger parent-report-kpi-compact">
                <div className="parent-kpi-item">
                  <strong>{report.trialsSummary.completedCount}</strong>
                  <span>Завершено</span>
                </div>
                <div className="parent-kpi-item">
                  <strong>{report.trialsSummary.inProgressCount}</strong>
                  <span>В процессе</span>
                </div>
                <div className="parent-kpi-item">
                  <strong>{report.trialsSummary.certificatesCount}</strong>
                  <span>Сертификаты</span>
                </div>
                <div className="parent-kpi-item">
                  <strong>
                    {report.trialsSummary.onlineCount}/{report.trialsSummary.offlineCount}
                  </strong>
                  <span>Онлайн / Офлайн</span>
                </div>
              </div>

              {report.trialsSummary.items.length > 0 ? (
                <ul className="parent-trial-feed">
                  {report.trialsSummary.items.map((trial) => {
                    const statusMeta = formatTrialStatus(trial.status);
                    return (
                      <li key={trial.id} className="parent-trial-row">
                        <div className="parent-trial-row-top">
                          <h3>{trial.title}</h3>
                          <span className="parent-skill-score">{trial.progressPercent}%</span>
                        </div>
                        <div className="parent-trial-inline-meta">
                          <span>{trial.organizationName}</span>
                          <span aria-hidden="true">·</span>
                          <ParentStatusText tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                            {trial.format === 'ONLINE' ? 'Онлайн' : 'Офлайн'}
                          </ParentStatusText>
                          <span aria-hidden="true">·</span>
                          <ParentStatusText tone={statusMeta.tone}>
                            {statusMeta.label}
                          </ParentStatusText>
                        </div>
                        <ParentProgressTrack
                          label={`Прогресс профпробы «${trial.title}»`}
                          value={trial.progressPercent}
                          tone={trial.status === 'COMPLETED' ? 'success' : 'brand'}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="parent-empty-note">Ребёнок пока не записан на профпробы.</p>
              )}
            </div>
          ) : (
            <p className="parent-empty-note">Данные по профпробам пока отсутствуют.</p>
          )}
        </section>
      </div>

      <section className="parent-report-section" aria-labelledby="report-diagnostics-heading">
        <div className="parent-section-head">
          <h2 id="report-diagnostics-heading">Диагностика и профиль навыков</h2>
          <Link
            to="/parent/progress?tab=diagnostics"
            className="parent-section-link parent-no-print"
          >
            <span>Подробный профиль</span>
            <ArrowRight size={14} strokeWidth={1.65} aria-hidden="true" />
          </Link>
        </div>

        {!visibilityScope.canViewDiagnostics ? (
          <p className="parent-report-restricted">Доступ ограничен настройками ребёнка</p>
        ) : report.diagnosticsSummary ? (
          <div className="parent-diagnostics-stack">
            <div className="parent-diagnostics-lead">
              <div className="parent-step-meta">
                <Calendar size={14} strokeWidth={1.65} aria-hidden="true" />
                <span>Расчёт от {formatParentDate(report.diagnosticsSummary.calculatedAt)}</span>
              </div>
              <p className="parent-diagnostics-summary">{report.diagnosticsSummary.summary}</p>
              {report.diagnosticsSummary.dominantTracks.length > 0 && (
                <div className="parent-tracks-inline">
                  <span className="parent-instrument-label">Ведущие направления:</span>
                  <span className="parent-tracks-values">
                    {report.diagnosticsSummary.dominantTracks.map((track, idx) => (
                      <span key={track}>
                        {idx > 0 && <span aria-hidden="true"> · </span>}
                        <strong>{track}</strong>
                      </span>
                    ))}
                  </span>
                </div>
              )}
            </div>

            <div className="parent-diagnostics-split">
              <div className="parent-diagnostics-col">
                {report.diagnosticsSummary.topHardSkills.length > 0 && (
                  <div className="parent-ledger-block">
                    <h3>Профильные навыки</h3>
                    <div className="parent-skill-bars">
                      {report.diagnosticsSummary.topHardSkills.map((skill) => (
                        <div key={skill.id} className="parent-skill-row">
                          <div className="parent-skill-head">
                            <span>{skill.name}</span>
                            <span className="parent-skill-score">{skill.score}%</span>
                          </div>
                          <ParentProgressTrack
                            label={skill.name}
                            value={skill.score}
                            tone={skill.score >= 80 ? 'success' : 'brand'}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {report.diagnosticsSummary.topSoftSkills.length > 0 && (
                  <div className="parent-ledger-block">
                    <h3>Гибкие компетенции</h3>
                    <div className="parent-skill-bars">
                      {report.diagnosticsSummary.topSoftSkills.map((skill) => (
                        <div key={skill.id} className="parent-skill-row">
                          <div className="parent-skill-head">
                            <span>{skill.name}</span>
                            <span className="parent-skill-score">{skill.score}%</span>
                          </div>
                          <ParentProgressTrack
                            label={skill.name}
                            value={skill.score}
                            tone="brand"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {report.diagnosticsSummary.recommendedSpecialties.length > 0 && (
                <div className="parent-diagnostics-col">
                  <div className="parent-ledger-block">
                    <h3>Рекомендованные специальности</h3>
                    <ul className="parent-specialty-list">
                      {report.diagnosticsSummary.recommendedSpecialties.map((specialty) => {
                        const metaLine = [
                          formatSpecialtyLevel(specialty.level),
                          formatSpecialtyAffiliation(
                            specialty.organizationName,
                            specialty.instituteName,
                          ),
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        const placesMeta = [
                          specialty.budgetPlaces !== null
                            ? `Бюджет: ${specialty.budgetPlaces}`
                            : null,
                          specialty.paidPlaces !== null ? `Платное: ${specialty.paidPlaces}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        return (
                          <li key={specialty.id} className="parent-specialty-item">
                            <div className="parent-specialty-top">
                              <span className="parent-specialty-code">{specialty.code}</span>
                              <span className="parent-specialty-gpa">
                                {specialty.passingGpa !== null
                                  ? `Проходной ${specialty.passingGpa.toFixed(2)}`
                                  : 'Порог не задан'}
                              </span>
                            </div>
                            <strong className="parent-specialty-name">{specialty.title}</strong>
                            {metaLine && <span className="parent-specialty-inst">{metaLine}</span>}
                            {placesMeta && (
                              <span className="parent-specialty-inst parent-mono">
                                {placesMeta}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="parent-empty-note">Профориентационная диагностика ещё не пройдена.</p>
        )}
      </section>

      <section className="parent-report-section" aria-labelledby="report-recommendations-heading">
        <div className="parent-section-head">
          <h2 id="report-recommendations-heading">План поддержки для родителя</h2>
          {report.consentsSummary.pendingCount > 0 && (
            <Link to="/parent/consents" className="parent-section-link parent-no-print">
              <ShieldCheck size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Согласия ({report.consentsSummary.pendingCount})</span>
            </Link>
          )}
        </div>

        {report.consentsSummary.pendingCount > 0 && (
          <div className="parent-report-consents-callout">
            <div className="parent-report-consents-copy">
              <strong>Ожидают подписи согласия: {report.consentsSummary.pendingCount}</strong>
              {report.consentsSummary.pendingTitles.length > 0 && (
                <p>{report.consentsSummary.pendingTitles.join(' · ')}</p>
              )}
            </div>
            <Link to="/parent/consents" className="parent-section-link parent-no-print">
              <span>Перейти к согласиям</span>
              <ArrowRight size={14} strokeWidth={1.65} aria-hidden="true" />
            </Link>
          </div>
        )}

        {report.recommendations.length > 0 ? (
          <ol className="parent-report-rec-list">
            {report.recommendations.map((rec, index) => {
              const priority = getPriorityMeta(rec.priority);
              return (
                <li key={rec.id} className="parent-report-rec-item">
                  <div className="parent-report-rec-head">
                    <div className="parent-step-meta">
                      <span className="parent-ledger-index">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <ParentStatusText tone={priority.tone}>{priority.label}</ParentStatusText>
                    </div>
                    <span className="parent-report-rec-time">{rec.timeframe}</span>
                  </div>
                  <h3>{rec.title}</h3>
                  <p>{rec.description}</p>
                  {rec.actionRoute && (
                    <Link to={rec.actionRoute} className="parent-section-link parent-no-print">
                      <span>
                        {rec.actionRoute === '/parent/consents'
                          ? 'Открыть согласия'
                          : 'Перейти к разделу'}
                      </span>
                      <ArrowRight size={14} strokeWidth={1.65} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="parent-empty-note">
            <Award size={14} strokeWidth={1.65} aria-hidden="true" /> Все ключевые задачи текущего
            этапа выполнены.
          </p>
        )}
      </section>
    </article>
  );
}

export function ParentReportsPage() {
  const session = useAuthStore((state) => state.session);
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const setSelectedChild = useAppStore((state) => state.setSelectedChild);
  const isOffline = useAppStore((state) => state.isOffline);

  const isDemo = session?.source === 'mock';
  const [linkOpen, setLinkOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('parent-print-report-active');
    return () => {
      document.documentElement.classList.remove('parent-print-report-active');
    };
  }, []);

  const childrenQuery = useQuery({
    queryKey: parentQueryKeys.children,
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(parentDemoData.getChildren())
        : parentRepository.listChildren(signal),
    retry: false,
  });

  const childrenList = childrenQuery.data ?? [];
  const hasSelectedInList =
    selectedChildId !== null && childrenList.some((child) => child.studentId === selectedChildId);
  const activeStudentId = hasSelectedInList
    ? selectedChildId
    : selectedChildId !== null && (childrenQuery.isPending || childrenQuery.isFetching)
      ? selectedChildId
      : (childrenList[0]?.studentId ?? null);

  useEffect(() => {
    if (childrenQuery.isPending || childrenQuery.isFetching) return;
    if (activeStudentId !== selectedChildId) {
      setSelectedChild(activeStudentId);
    }
  }, [
    activeStudentId,
    childrenQuery.isFetching,
    childrenQuery.isPending,
    selectedChildId,
    setSelectedChild,
  ]);

  const reportQuery = useQuery({
    queryKey: parentQueryKeys.report(activeStudentId),
    enabled: Boolean(activeStudentId),
    retry: false,
    queryFn: ({ signal }) => {
      if (!activeStudentId) {
        throw new Error('Ребёнок не выбран');
      }
      return isDemo
        ? Promise.resolve(parentDemoData.getReport(activeStudentId))
        : parentRepository.getChildReport(activeStudentId, signal);
    },
  });

  function handleSelectChild(studentId: string) {
    if (studentId === activeStudentId) return;
    setSelectedChild(studentId);
    if (!isDemo) {
      void parentRepository.setActiveChild(studentId).catch(() => undefined);
    }
  }

  return (
    <div className="parent-workspace parent-reports-page">
      <header className="parent-page-head parent-no-print">
        <div>
          <span className="parent-masthead-kicker">Аналитика и печать · Кабинет родителя</span>
          <h1>Сводный отчёт</h1>
        </div>
      </header>

      {isOffline && (
        <div className="parent-offline-banner parent-no-print" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>Нет подключения к сети. Показаны последние загруженные данные</span>
        </div>
      )}

      {childrenQuery.isPending ? (
        <ReportSkeleton />
      ) : childrenQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить список детей"
            description={formatParentApiError(
              childrenQuery.error,
              'Проверьте подключение к сети и попробуйте обновить данные.',
            )}
            onRetry={() => void childrenQuery.refetch()}
          />
        </Card>
      ) : childrenList.length === 0 ? (
        <Card>
          <EmptyState
            title="Отчёты пока недоступны"
            description="Привяжите профиль ребёнка по одноразовому коду доступа, чтобы сформировать сводный отчёт по готовности к поступлению."
            action={
              <Button onClick={() => setLinkOpen(true)}>
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Привязать ребёнка</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="parent-no-print">
            <ChildSwitcherBar
              childrenList={childrenList}
              selectedStudentId={activeStudentId}
              onSelectChild={handleSelectChild}
              onOpenLinkModal={() => setLinkOpen(true)}
            />
          </div>

          {reportQuery.isPending ? (
            <ReportSkeleton />
          ) : reportQuery.isError ? (
            <Card>
              <ErrorState
                title="Не удалось сформировать сводный отчёт"
                description={formatParentApiError(
                  reportQuery.error,
                  'Попробуйте повторить запрос через несколько секунд.',
                )}
                onRetry={() => void reportQuery.refetch()}
              />
            </Card>
          ) : reportQuery.data ? (
            <ReportBody report={reportQuery.data} />
          ) : null}
        </>
      )}

      <LinkChildModal open={linkOpen} demo={isDemo} onClose={() => setLinkOpen(false)} />
    </div>
  );
}
