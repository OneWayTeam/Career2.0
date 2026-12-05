import { Compass } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '@career-nav/api-contracts';
import {
  mapGradeToBackendStage,
  parseCertificateGpa,
  studentRepository,
} from '@/services/studentRepository';
import { useAuthStore } from '@/store/authStore';
import { Badge, BrandLogo, Button, Card, FilterChips, Input, ProgressBar, useToast } from '@/ui';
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

  async function handleSubmit(skipToEnd = false) {
    const targetValues = skipToEnd ? values : values;
    const validation = validateFullOnboarding(targetValues);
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
        educationStage: mapGradeToBackendStage(targetValues.gradeOrCourse),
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
        <Card>
          <div className="onboarding-section">
            <div className="onboarding-top">
              <div className="onboarding-brand">
                <BrandLogo size={32} />
                <span className="onboarding-counter">
                  {stepIndex + 1} из {ONBOARDING_STEPS.length}
                </span>
              </div>
              {!isLastStep && (
                <Button variant="quiet" disabled={isSaving} onClick={() => void handleSubmit(true)}>
                  Пропустить
                </Button>
              )}
            </div>

            <ProgressBar
              label="Прогресс заполнения анкеты"
              value={Math.round(((stepIndex + 1) / ONBOARDING_STEPS.length) * 100)}
            />

            <div className="onboarding-meta">
              <StepIcon size={20} strokeWidth={1.75} className="onboarding-step-icon" />
              <Badge tone="brand">{currentStep.badge}</Badge>
            </div>

            <div className="onboarding-header">
              <h1>{currentStep.title}</h1>
              <p>{currentStep.subtitle}</p>
            </div>

            {stepIndex === 0 && (
              <div className="onboarding-section">
                <Input
                  label="Дата рождения"
                  type="date"
                  value={values.birthDate}
                  error={errors.birthDate}
                  onChange={(event) => updateField('birthDate', event.currentTarget.value)}
                />
                <Input
                  label="Город"
                  placeholder="Санкт-Петербург"
                  value={values.city}
                  error={errors.city}
                  onChange={(event) => updateField('city', event.currentTarget.value)}
                />
                <Input
                  label="Регион"
                  placeholder="Санкт-Петербург"
                  value={values.region}
                  error={errors.region}
                  onChange={(event) => updateField('region', event.currentTarget.value)}
                />
              </div>
            )}

            {stepIndex === 1 && (
              <div className="onboarding-section">
                <div className="onboarding-section">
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

                <Input
                  label="Средний балл аттестата (3.00–5.00)"
                  inputMode="decimal"
                  placeholder="4,75"
                  hint="Поддерживаются точка и запятая (например, 4.75 или 4,75)"
                  value={values.gpaText}
                  error={errors.gpaText}
                  onChange={(event) => updateField('gpaText', event.currentTarget.value)}
                />

                <Card variant="goal">
                  <div className="onboarding-gpa-preview">
                    <span>Текущий балл аттестата</span>
                    <strong>
                      {parsedGpa !== null && parsedGpa >= 3 && parsedGpa <= 5
                        ? parsedGpa.toFixed(2)
                        : '—'}
                    </strong>
                  </div>
                </Card>
              </div>
            )}

            {stepIndex === 2 && (
              <div className="onboarding-section">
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
                <Card variant="subtle">
                  <div className="onboarding-note">
                    <Compass size={18} strokeWidth={1.75} aria-hidden="true" />
                    <p>
                      Выбранные интересы влияют на ранжирование специальностей Колледжа ГУАП и
                      подбор первых профессиональных проб
                    </p>
                  </div>
                </Card>
              </div>
            )}

            {errors.root && (
              <p className="ui-field-error" role="alert">
                {errors.root}
              </p>
            )}

            <div className="onboarding-dots" aria-hidden="true">
              {ONBOARDING_STEPS.map((item, idx) => (
                <span
                  key={item.badge}
                  className="onboarding-dot"
                  data-active={idx === stepIndex ? 'true' : undefined}
                />
              ))}
            </div>

            <div className="onboarding-actions">
              {isLastStep ? (
                <Button disabled={isSaving} onClick={() => void handleSubmit(false)}>
                  Сохранить и начать
                </Button>
              ) : (
                <Button onClick={handleNext}>Далее</Button>
              )}
              {stepIndex > 0 && (
                <Button
                  variant="quiet"
                  disabled={isSaving}
                  onClick={() => setStepIndex((prev) => Math.max(prev - 1, 0))}
                >
                  Назад
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
      <OnboardingPreviewCard values={values} mode="onboarding" />
    </div>
  );
}
