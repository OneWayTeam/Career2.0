import { ApiError } from '@career-nav/api-contracts';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  Compass,
  Loader2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  mapGradeToBackendStage,
  parseCertificateGpa,
  studentRepository,
} from '@/services/studentRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, FilterChips, Input, ProgressBar, useToast } from '@/ui';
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

const DEFAULT_VALUES: OnboardingFormFields = {
  birthDate: '2010-05-14',
  city: 'Санкт-Петербург',
  region: 'Санкт-Петербург',
  gradeOrCourse: '9 класс',
  gpaText: '4.65',
  interests: ['Программная инженерия', 'Беспилотные авиационные системы'],
};

const CITY_PRESETS = [
  { city: 'Санкт-Петербург', region: 'Санкт-Петербург' },
  { city: 'Гатчина', region: 'Ленинградская область' },
  { city: 'Москва', region: 'Москва' },
  { city: 'Великий Новгород', region: 'Новгородская область' },
] as const;

const STEP_SHORT_TITLES = ['Маршрут', 'Аттестат', 'Интересы'] as const;

export function OnboardingPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const markOnboardingCompleted = useAuthStore((state) => state.markOnboardingCompleted);

  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState<OnboardingFormFields>(DEFAULT_VALUES);
  const [errors, setErrors] = useState<
    Partial<Record<keyof OnboardingFormFields | 'root', string>>
  >({});
  const [isSaving, setIsSaving] = useState(false);

  const currentStep = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0];
  if (!currentStep) return null;
  const StepIcon = currentStep.Icon;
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
      showToast({ tone: 'success', message: 'Анкета сохранена. Начислено +100 XP' });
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

  return (
    <div className="onboarding-shell onboarding-layout">
      <div className="onboarding-main-col">
        <section className="onboarding-panel">
          <div className="onboarding-section">
            <div className="onboarding-top">
              <div className="onboarding-step-pill">
                <StepIcon size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>
                  Шаг {stepIndex + 1} из {ONBOARDING_STEPS.length}
                </span>
              </div>

              {!isLastStep && (
                <button
                  type="button"
                  className="onboarding-skip-btn"
                  disabled={isSaving}
                  onClick={() => void handleSubmit()}
                >
                  Пропустить
                </button>
              )}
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
                        {state === 'done' ? <Check size={13} strokeWidth={2.5} /> : idx + 1}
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
                    <output>{values.gradeOrCourse}</output>
                  </div>
                  <FilterChips
                    label="Выбор класса"
                    options={ONBOARDING_GRADE_OPTIONS}
                    value={[values.gradeOrCourse]}
                    onChange={(next) => {
                      const chosen = next.at(-1);
                      if (chosen) updateField('gradeOrCourse', chosen);
                    }}
                  />
                  {errors.gradeOrCourse && (
                    <p className="ui-field-error" role="alert">
                      {errors.gradeOrCourse}
                    </p>
                  )}
                </div>

                <div className="onboarding-gpa-panel">
                  <Input
                    label="Средний балл аттестата (3.00–5.00)"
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
                      <span>3.00</span>
                      <span>4.00</span>
                      <span>5.00</span>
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
                    <output>Выбрано: {values.interests.length}</output>
                  </div>
                  <FilterChips
                    label="Интересующие направления СПО"
                    options={INTEREST_OPTIONS}
                    value={values.interests}
                    onChange={(next) => updateField('interests', next)}
                  />
                  {errors.interests && (
                    <p className="ui-field-error" role="alert">
                      {errors.interests}
                    </p>
                  )}
                </div>

                <div className="onboarding-guidance">
                  <Compass size={18} strokeWidth={1.85} aria-hidden="true" />
                  <p>
                    Выбранные интересы влияют на ранжирование специальностей Колледжа ГУАП и подбор
                    первых профессиональных проб.
                  </p>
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
                <span className="onboarding-reward-hint">
                  <Sparkles size={15} strokeWidth={1.85} aria-hidden="true" />
                  <span>+100 XP за завершение</span>
                </span>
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
