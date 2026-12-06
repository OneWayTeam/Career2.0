import { ApiError } from '@career-nav/api-contracts';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  mapGradeToBackendStage,
  parseCertificateGpa,
  studentRepository,
} from '@/services/studentRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Input, ProgressBar, useToast } from '@/ui';
import { OnboardingPreviewCard } from './OnboardingPreviewCard';
import {
  INTEREST_OPTIONS,
  ONBOARDING_GRADE_OPTIONS,
  ONBOARDING_STEPS,
  type OnboardingFormFields,
  validateCertificateGpaField,
  validateFullOnboarding,
} from './onboardingConstants';
import './onboarding.css';

const EMPTY_ONBOARDING_VALUES: OnboardingFormFields = {
  birthDate: '',
  city: '',
  region: '',
  gradeOrCourse: '',
  gpaText: '',
  interests: [],
};

const CITY_PRESETS = [
  { city: 'Санкт-Петербург', region: 'Санкт-Петербург' },
  { city: 'Гатчина', region: 'Ленинградская область' },
  { city: 'Москва', region: 'Москва' },
  { city: 'Великий Новгород', region: 'Новгородская область' },
] as const;

const STEP_SHORT_TITLES = ['Данные', 'Аттестат', 'Направления'] as const;

export function OnboardingPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const session = useAuthStore((state) => state.session);
  const markOnboardingCompleted = useAuthStore((state) => state.markOnboardingCompleted);

  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState<OnboardingFormFields>(EMPTY_ONBOARDING_VALUES);
  const [errors, setErrors] = useState<
    Partial<Record<keyof OnboardingFormFields | 'root', string>>
  >({});
  const [isSaving, setIsSaving] = useState(false);

  if (session?.onboardingCompleted === true && !isSaving) {
    return <Navigate to="/student" replace />;
  }

  const currentStep = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0];
  if (!currentStep) return null;
  const isLastStep = stepIndex === ONBOARDING_STEPS.length - 1;
  const parsedGpa = parseCertificateGpa(values.gpaText);
  const sliderGpa = parsedGpa !== null && parsedGpa >= 3 && parsedGpa <= 5 ? parsedGpa : 4.5;

  function updateField<K extends keyof OnboardingFormFields>(
    key: K,
    next: OnboardingFormFields[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: next }));
    setErrors((prev) => ({ ...prev, [key]: undefined, root: undefined }));
  }

  function toggleInterest(value: string) {
    const exists = values.interests.includes(value);
    updateField(
      'interests',
      exists ? values.interests.filter((item) => item !== value) : [...values.interests, value],
    );
  }

  function validateStep(index: number): boolean {
    const check = validateFullOnboarding(values);
    if (index === 0) {
      const stepErrors = {
        birthDate: check.fieldErrors.birthDate,
        city: check.fieldErrors.city,
        region: check.fieldErrors.region,
      };
      if (stepErrors.birthDate || stepErrors.city || stepErrors.region) {
        setErrors((prev) => ({ ...prev, ...stepErrors }));
        return false;
      }
      return true;
    }

    if (index === 1) {
      const gpaError = validateCertificateGpaField(values.gpaText);
      const gradeError = check.fieldErrors.gradeOrCourse;
      if (gpaError || gradeError) {
        setErrors((prev) => ({
          ...prev,
          gpaText: gpaError ?? undefined,
          gradeOrCourse: gradeError,
        }));
        return false;
      }
      return true;
    }

    if (check.fieldErrors.interests) {
      setErrors((prev) => ({ ...prev, interests: check.fieldErrors.interests }));
      return false;
    }
    return check.valid;
  }

  function handleNext() {
    if (!validateStep(stepIndex)) return;
    setStepIndex((prev) => Math.min(prev + 1, ONBOARDING_STEPS.length - 1));
  }

  async function handleSubmit() {
    const validation = validateFullOnboarding(values);
    if (!validation.valid || !validation.payload) {
      setErrors(validation.fieldErrors);
      if (
        validation.fieldErrors.birthDate ||
        validation.fieldErrors.city ||
        validation.fieldErrors.region
      ) {
        setStepIndex(0);
      } else if (validation.fieldErrors.gradeOrCourse || validation.fieldErrors.gpaText) {
        setStepIndex(1);
      }
      return;
    }

    setIsSaving(true);
    setErrors({});
    try {
      await studentRepository.completeOnboarding({
        ...validation.payload,
        educationStage: mapGradeToBackendStage(values.gradeOrCourse),
      });
      markOnboardingCompleted();
      showToast({ tone: 'success', message: 'Анкета сохранена' });
      navigate('/student', { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Не удалось сохранить анкету школьника';
      setErrors({ root: message });
      showToast({ tone: 'error', message });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSkip() {
    if (isSaving) return;
    setIsSaving(true);
    setErrors({});
    try {
      await studentRepository.skipOnboarding();
      markOnboardingCompleted();
      showToast({
        tone: 'info',
        message: 'Настройку профиля можно завершить позже в разделе «Настройки»',
      });
      navigate('/student', { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Не удалось пропустить шаг онбординга';
      setErrors({ root: message });
      showToast({ tone: 'error', message });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="onboarding-shell onboarding-layout">
      <div className="onboarding-main-col">
        <section className="onboarding-panel">
          <div className="onboarding-section">
            <div className="onboarding-top">
              <span className="onboarding-step-label">
                Шаг {stepIndex + 1} из {ONBOARDING_STEPS.length}
              </span>

              <button
                type="button"
                className="onboarding-skip-btn"
                disabled={isSaving}
                onClick={() => void handleSkip()}
              >
                Пропустить
              </button>
            </div>

            <ol className="onboarding-rail" aria-label="Этапы настройки профиля">
              {ONBOARDING_STEPS.map((item, idx) => {
                const state = idx < stepIndex ? 'done' : idx === stepIndex ? 'active' : 'upcoming';
                const canJump = idx < stepIndex;
                return (
                  <li key={item.badge} className="onboarding-rail-item" data-state={state}>
                    <button
                      type="button"
                      className="onboarding-rail-btn"
                      disabled={!canJump}
                      onClick={() => {
                        if (canJump) setStepIndex(idx);
                      }}
                    >
                      <span className="onboarding-rail-dot" aria-hidden="true">
                        {state === 'done' ? <Check size={13} strokeWidth={2.4} /> : idx + 1}
                      </span>
                      <span>{STEP_SHORT_TITLES[idx] ?? item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <ProgressBar
              label="Прогресс заполнения анкеты"
              value={Math.round(((stepIndex + 1) / ONBOARDING_STEPS.length) * 100)}
            />

            <header className="onboarding-header">
              <h1>{currentStep.title}</h1>
              <p>{currentStep.subtitle}</p>
            </header>

            {stepIndex === 0 && (
              <div className="onboarding-stage-enter onboarding-section" key="step-0">
                <Input
                  label="Дата рождения"
                  type="date"
                  leadingIcon={<Calendar size={18} strokeWidth={1.75} />}
                  value={values.birthDate}
                  error={errors.birthDate}
                  onChange={(event) => updateField('birthDate', event.currentTarget.value)}
                />

                <div className="onboarding-grid-two">
                  <Input
                    label="Город"
                    placeholder="Санкт-Петербург"
                    leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
                    value={values.city}
                    error={errors.city}
                    onChange={(event) => updateField('city', event.currentTarget.value)}
                  />
                  <Input
                    label="Регион"
                    placeholder="Санкт-Петербург"
                    leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
                    value={values.region}
                    error={errors.region}
                    onChange={(event) => updateField('region', event.currentTarget.value)}
                  />
                </div>

                <div className="onboarding-presets">
                  <span className="onboarding-presets-label">Быстрый выбор города</span>
                  <div className="onboarding-preset-list">
                    {CITY_PRESETS.map((preset) => {
                      const active =
                        values.city.trim() === preset.city &&
                        values.region.trim() === preset.region;
                      return (
                        <button
                          key={preset.city}
                          type="button"
                          className="onboarding-preset-chip"
                          aria-pressed={active}
                          onClick={() => {
                            updateField('city', preset.city);
                            updateField('region', preset.region);
                          }}
                        >
                          {preset.city}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {stepIndex === 1 && (
              <div className="onboarding-stage-enter onboarding-section" key="step-1">
                <div className="onboarding-block">
                  <div className="onboarding-row-header">
                    <span>Класс</span>
                    <output>{values.gradeOrCourse || 'Не выбран'}</output>
                  </div>
                  <div role="group" aria-label="Выбор класса" className="onboarding-grade-grid">
                    {ONBOARDING_GRADE_OPTIONS.map((option) => {
                      const active = values.gradeOrCourse === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className="onboarding-grade-btn"
                          aria-pressed={active}
                          onClick={() => updateField('gradeOrCourse', option.value)}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                  {errors.gradeOrCourse && (
                    <p className="ui-field-error" role="alert">
                      {errors.gradeOrCourse}
                    </p>
                  )}
                </div>

                <div className="onboarding-gpa-panel">
                  <Input
                    label="Средний балл аттестата"
                    inputMode="decimal"
                    placeholder="4,75"
                    leadingIcon={<Calculator size={18} strokeWidth={1.75} />}
                    hint="Поддерживаются точка и запятая (например, 4.75 или 4,75)"
                    value={values.gpaText}
                    error={errors.gpaText}
                    onChange={(event) => updateField('gpaText', event.currentTarget.value)}
                  />

                  <div className="onboarding-slider-wrap">
                    <input
                      type="range"
                      aria-label="Шкала среднего балла аттестата"
                      min={3}
                      max={5}
                      step={0.05}
                      value={sliderGpa}
                      className="onboarding-gpa-slider"
                      onChange={(event) =>
                        updateField('gpaText', Number(event.currentTarget.value).toFixed(2))
                      }
                    />
                    <div className="onboarding-slider-ticks" aria-hidden="true">
                      <span>3</span>
                      <span>4</span>
                      <span>5</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {stepIndex === 2 && (
              <div className="onboarding-stage-enter onboarding-section" key="step-2">
                <div className="onboarding-block">
                  <div className="onboarding-row-header">
                    <span>Интересующие направления</span>
                    <div className="onboarding-row-tools">
                      <output>Выбрано: {values.interests.length}</output>
                      {values.interests.length > 0 && (
                        <button
                          type="button"
                          className="onboarding-clear-btn"
                          onClick={() => updateField('interests', [])}
                        >
                          Очистить
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label="Интересующие направления СПО"
                    className="onboarding-directions-grid"
                  >
                    {INTEREST_OPTIONS.map((option) => {
                      const selected = values.interests.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className="onboarding-direction-tile"
                          aria-pressed={selected}
                          onClick={() => toggleInterest(option.value)}
                        >
                          <span className="onboarding-direction-check" aria-hidden="true">
                            <Check size={13} strokeWidth={2.5} />
                          </span>
                          <span className="onboarding-direction-copy">
                            <strong>{option.label}</strong>
                            <span>{option.meta}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {errors.interests && (
                    <p className="ui-field-error" role="alert">
                      {errors.interests}
                    </p>
                  )}
                </div>
              </div>
            )}

            {errors.root && (
              <div className="onboarding-alert" role="alert">
                <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>{errors.root}</span>
              </div>
            )}

            <div className="onboarding-actions-bar">
              {stepIndex > 0 ? (
                <Button
                  variant="secondary"
                  className="onboarding-back-btn"
                  disabled={isSaving}
                  onClick={() => setStepIndex((prev) => Math.max(prev - 1, 0))}
                >
                  <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span>Назад</span>
                </Button>
              ) : (
                <span />
              )}

              {isLastStep ? (
                <Button
                  className="onboarding-primary-btn"
                  disabled={isSaving}
                  onClick={() => void handleSubmit()}
                >
                  {isSaving ? (
                    <Loader2
                      size={18}
                      strokeWidth={2}
                      className="onboarding-spinner"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>Сохранить и начать</span>
                  {!isSaving ? (
                    <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                  ) : null}
                </Button>
              ) : (
                <Button className="onboarding-primary-btn" onClick={handleNext}>
                  <span>Далее</span>
                  <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>

      <OnboardingPreviewCard values={values} mode="onboarding" />
    </div>
  );
}
