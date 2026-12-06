import { ApiError } from '@career-nav/api-contracts';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  mapGradeToBackendStage,
  parseCertificateGpa,
  studentRepository,
} from '@/services/studentRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, ErrorState, Input, Skeleton, useToast } from '@/ui';
import { OnboardingPreviewCard } from './OnboardingPreviewCard';
import {
  INTEREST_OPTIONS,
  type OnboardingFormFields,
  PROFILE_SETUP_GRADE_OPTIONS,
  validateCertificateGpaField,
  validateFullOnboarding,
} from './onboardingConstants';
import './onboarding.css';

export function ProfileSetupPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const markOnboardingCompleted = useAuthStore((state) => state.markOnboardingCompleted);

  const [values, setValues] = useState<OnboardingFormFields>({
    birthDate: '',
    city: '',
    region: '',
    gradeOrCourse: '',
    gpaText: '',
    interests: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof OnboardingFormFields | 'root', string>>
  >({});

  async function loadProfile() {
    setLoading(true);
    setLoadError(null);
    try {
      const profile = await studentRepository.getProfile();
      const hasValidGpa =
        Number.isFinite(profile.gpaOrExamScore) &&
        profile.gpaOrExamScore >= 3 &&
        profile.gpaOrExamScore <= 5;
      setValues({
        birthDate: profile.birthDate ? profile.birthDate.slice(0, 10) : '',
        city: profile.city ?? '',
        region: profile.region ?? '',
        gradeOrCourse: profile.gradeOrCourse ?? '',
        gpaText: hasValidGpa ? profile.gpaOrExamScore.toFixed(2) : '',
        interests: profile.interests,
      });
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Не удалось загрузить профиль');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProfile();
  }, []);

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

  async function handleSave() {
    const gpaError = validateCertificateGpaField(values.gpaText);
    const check = validateFullOnboarding(values);
    if (!check.valid || !check.payload || gpaError) {
      setErrors({
        ...check.fieldErrors,
        ...(gpaError ? { gpaText: gpaError } : {}),
      });
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await studentRepository.completeOnboarding({
        ...check.payload,
        educationStage: mapGradeToBackendStage(values.gradeOrCourse),
      });
      markOnboardingCompleted();
      showToast({ tone: 'success', message: 'Профиль настроен' });
      navigate('/student', { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Не удалось сохранить настройки профиля';
      setErrors({ root: message });
      showToast({ tone: 'error', message });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="onboarding-shell">
        <section className="onboarding-panel">
          <div className="onboarding-section">
            <Skeleton />
            <Skeleton variant="block" />
          </div>
        </section>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="onboarding-shell">
        <section className="onboarding-panel">
          <ErrorState
            title="Профиль недоступен"
            description={loadError}
            onRetry={() => void loadProfile()}
          />
        </section>
      </div>
    );
  }

  const parsedGpa = parseCertificateGpa(values.gpaText);
  const sliderGpa = parsedGpa !== null && parsedGpa >= 3 && parsedGpa <= 5 ? parsedGpa : 4.5;

  return (
    <div className="onboarding-shell onboarding-layout">
      <div className="onboarding-main-col">
        <section className="onboarding-panel">
          <div className="onboarding-section">
            <header className="onboarding-header">
              <h1>Настройка профиля</h1>
              <p>
                Укажите класс, средний балл аттестата и интересующие направления для точного подбора
                траектории Колледжа ГУАП.
              </p>
            </header>

            <div className="onboarding-group-block">
              <h2 className="onboarding-group-title">Учебный статус и аттестат</h2>

              <div className="onboarding-grid-two">
                <Input
                  label="Дата рождения"
                  type="date"
                  leadingIcon={<Calendar size={18} strokeWidth={1.75} />}
                  value={values.birthDate}
                  error={errors.birthDate}
                  onChange={(event) => updateField('birthDate', event.currentTarget.value)}
                />

                <div className="onboarding-select-field">
                  <label htmlFor="profile-setup-grade">Текущий класс или курс</label>
                  <select
                    id="profile-setup-grade"
                    className="onboarding-select-control"
                    value={values.gradeOrCourse}
                    onChange={(event) => updateField('gradeOrCourse', event.currentTarget.value)}
                  >
                    <option value="" disabled>
                      Выберите класс или курс
                    </option>
                    {PROFILE_SETUP_GRADE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {errors.gradeOrCourse && (
                    <p className="ui-field-error" role="alert">
                      {errors.gradeOrCourse}
                    </p>
                  )}
                </div>
              </div>

              <div className="onboarding-gpa-panel">
                <Input
                  label="Средний балл аттестата"
                  inputMode="decimal"
                  leadingIcon={<Calculator size={18} strokeWidth={1.75} />}
                  hint={`Текущее значение: ${parsedGpa !== null ? parsedGpa.toFixed(2) : '—'}`}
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

            <div className="onboarding-group-block">
              <h2 className="onboarding-group-title">География и направления интересов</h2>

              <div className="onboarding-grid-two">
                <Input
                  label="Город"
                  leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
                  value={values.city}
                  error={errors.city}
                  onChange={(event) => updateField('city', event.currentTarget.value)}
                />

                <Input
                  label="Регион"
                  leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
                  value={values.region}
                  error={errors.region}
                  onChange={(event) => updateField('region', event.currentTarget.value)}
                />
              </div>

              <div className="onboarding-block">
                <div className="onboarding-row-header">
                  <span>Интересующие направления</span>
                  <output>Выбрано: {values.interests.length}</output>
                </div>

                <div
                  role="group"
                  aria-label="Интересующие направления"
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

            {errors.root && (
              <div className="onboarding-alert" role="alert">
                <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>{errors.root}</span>
              </div>
            )}

            <Button
              className="onboarding-primary-btn onboarding-save-full"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? (
                <Loader2
                  size={18}
                  strokeWidth={2}
                  className="onboarding-spinner"
                  aria-hidden="true"
                />
              ) : null}
              <span>Сохранить и перейти к маршруту</span>
              {!saving ? <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" /> : null}
            </Button>
          </div>
        </section>
      </div>

      <OnboardingPreviewCard values={values} mode="setup" />
    </div>
  );
}
