import { ApiError } from '@career-nav/api-contracts';
import { Compass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  mapGradeToBackendStage,
  parseCertificateGpa,
  studentRepository,
} from '@/services/studentRepository';
import { useAuthStore } from '@/store/authStore';
import { BrandLogo, Button, Card, ErrorState, FilterChips, Input, Skeleton, useToast } from '@/ui';
import { OnboardingPreviewCard } from './OnboardingPreviewCard';
import {
  INTEREST_OPTIONS,
  PROFILE_SETUP_GRADE_OPTIONS,
  type OnboardingFormFields,
  validateCertificateGpaField,
  validateFullOnboarding,
} from './onboardingConstants';
import './onboarding.css';

export function ProfileSetupPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const markOnboardingCompleted = useAuthStore((state) => state.markOnboardingCompleted);

  const [values, setValues] = useState<OnboardingFormFields>({
    birthDate: '2009-05-14',
    city: 'Санкт-Петербург',
    region: 'Санкт-Петербург',
    gradeOrCourse: '9 класс',
    gpaText: '4.55',
    interests: ['Программная инженерия', 'Беспилотные авиационные системы'],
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
      setValues({
        birthDate: profile.birthDate ? profile.birthDate.slice(0, 10) : '2009-05-14',
        city: profile.city ?? 'Санкт-Петербург',
        region: profile.region ?? 'Санкт-Петербург',
        gradeOrCourse: profile.gradeOrCourse ?? '9 класс',
        gpaText: (profile.gpaOrExamScore || 4.55).toFixed(2),
        interests:
          profile.interests.length > 0
            ? profile.interests
            : ['Программная инженерия', 'Беспилотные авиационные системы'],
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
        <Card>
          <div className="onboarding-section">
            <Skeleton />
            <Skeleton variant="block" />
          </div>
        </Card>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="onboarding-shell">
        <Card>
          <ErrorState
            title="Профиль недоступен"
            description={loadError}
            onRetry={() => void loadProfile()}
          />
        </Card>
      </div>
    );
  }

  const parsedGpa = parseCertificateGpa(values.gpaText);

  return (
    <div className="onboarding-shell onboarding-layout">
      <div className="onboarding-main-col">
        <Card>
          <div className="onboarding-section">
            <div className="onboarding-top">
              <BrandLogo size={32} />
              <span className="onboarding-counter">Аттестат 3.00–5.00</span>
            </div>

            <div className="onboarding-header">
              <h1>Настройка профиля</h1>
              <p>
                Укажите класс, средний балл аттестата и интересующие направления для подбора
                траектории ГУАП
              </p>
            </div>

            <Input
              label="Дата рождения"
              type="date"
              value={values.birthDate}
              error={errors.birthDate}
              onChange={(event) => updateField('birthDate', event.currentTarget.value)}
            />

            <div className="auth-select-field">
              <label htmlFor="profile-setup-grade">Текущий класс или курс</label>
              <select
                id="profile-setup-grade"
                value={values.gradeOrCourse}
                onChange={(event) => updateField('gradeOrCourse', event.currentTarget.value)}
              >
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

            <Input
              label="Средний балл аттестата (3.00–5.00)"
              inputMode="decimal"
              hint={`Текущее значение: ${parsedGpa !== null ? parsedGpa.toFixed(2) : '—'}`}
              value={values.gpaText}
              error={errors.gpaText}
              onChange={(event) => updateField('gpaText', event.currentTarget.value)}
            />

            <Input
              label="Город"
              value={values.city}
              error={errors.city}
              onChange={(event) => updateField('city', event.currentTarget.value)}
            />

            <Input
              label="Регион"
              value={values.region}
              error={errors.region}
              onChange={(event) => updateField('region', event.currentTarget.value)}
            />

            <div className="onboarding-section">
              <div className="onboarding-row-header">
                <span>Интересующие направления</span>
                <output>Выбрано: {values.interests.length}</output>
              </div>
              <FilterChips
                label="Интересующие направления"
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

            <Card variant="subtle">
              <div className="onboarding-note">
                <Compass size={18} strokeWidth={1.75} aria-hidden="true" />
                <p>
                  Выбранные интересы и балл аттестата влияют на ранжирование специальностей Колледжа
                  ГУАП
                </p>
              </div>
            </Card>

            {errors.root && (
              <p className="ui-field-error" role="alert">
                {errors.root}
              </p>
            )}

            <Button disabled={saving} onClick={() => void handleSave()}>
              Сохранить и перейти к маршруту
            </Button>
          </div>
        </Card>
      </div>
      <OnboardingPreviewCard values={values} mode="setup" />
    </div>
  );
}
