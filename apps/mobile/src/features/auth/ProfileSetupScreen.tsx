import React, { useState } from 'react';
import { View } from 'react-native';
import { Compass } from 'lucide-react-native';
import type { EducationStage } from '@career-nav/shared-types';
import { Button, Card, FilterChips, Select, Text } from '@/components/ui';
import { normalizeError } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { AuthScaffold } from './AuthScaffold';
import { useAuthNavigation } from './authNavigation';

const INTEREST_OPTIONS = [
  { value: 'Программная инженерия', label: 'Программная инженерия' },
  { value: 'Искусственный интеллект', label: 'Искусственный интеллект' },
  { value: 'Кибербезопасность', label: 'Кибербезопасность' },
  { value: 'Беспилотные авиационные системы', label: 'Беспилотные системы' },
  { value: 'Аэрокосмическое приборостроение', label: 'Приборостроение' },
  { value: 'Сетевые технологии', label: 'Сетевые технологии' },
  { value: 'Робототехника и мехатроника', label: 'Робототехника' },
  { value: 'Интернет вещей и телеметрия', label: 'Интернет вещей' },
] as const;

const TARGET_GRADE_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
  stage: EducationStage;
}> = [
  { value: '9 класс', label: '9 класс (поступление в Колледж ГУАП)', stage: 'SCHOOL' },
  { value: '10 класс', label: '10 класс', stage: 'SCHOOL' },
  { value: '11 класс', label: '11 класс (поступление в Колледж ГУАП)', stage: 'SCHOOL' },
  { value: '1 курс СПО', label: '1 курс Колледжа ГУАП (СПО)', stage: 'SPO' },
  { value: '2 курс СПО', label: '2 курс Колледжа ГУАП (СПО)', stage: 'SPO' },
  { value: '3 курс СПО', label: '3 курс Колледжа ГУАП (СПО)', stage: 'SPO' },
];

export function ProfileSetupScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const user = useAuthStore((state) => state.user);
  const completeOnboarding = useAuthStore((state) => state.completeOnboarding);
  const updateUserProfile = useAuthStore((state) => state.updateUserProfile);

  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'Программная инженерия',
    'Беспилотные авиационные системы',
  ]);
  const [targetGrade, setTargetGrade] = useState<string>('9 класс');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleInterest = (interest: string): void => {
    setErrorMessage(null);
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((item) => item !== interest) : [...prev, interest],
    );
  };

  const handleSave = async (): Promise<void> => {
    if (selectedInterests.length === 0) {
      setErrorMessage('Выберите хотя бы одно направление интересов');
      return;
    }
    if (!targetGrade) {
      setErrorMessage('Укажите текущий класс или курс');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const stage =
        TARGET_GRADE_OPTIONS.find((item) => item.value === targetGrade)?.stage ?? 'SCHOOL';

      if (user?.role === 'STUDENT') {
        await completeOnboarding({
          birthDate: '2009-05-14',
          educationStage: stage,
          gradeOrCourse: targetGrade,
          city: 'Санкт-Петербург',
          region: 'Санкт-Петербург',
          gpaOrExamScore: 4.55,
          interests: selectedInterests,
        });
      } else {
        await updateUserProfile({
          gradeOrCourse: targetGrade,
          interests: selectedInterests,
        });
        await completeOnboarding();
      }

      if (!user) {
        navigation.navigate('Welcome');
      }
    } catch (caught) {
      setErrorMessage(normalizeError(caught).message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AuthScaffold
      testID="profile-setup-screen"
      title="Настройка профиля"
      subtitle="Укажите класс и интересующие инженерные направления для подбора траектории ГУАП"
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
    >
      <View style={{ gap: theme.spacing[24] }}>
        <Select
          testID="profile-setup-grade"
          label="Текущий класс или курс"
          placeholder="Выберите класс"
          options={TARGET_GRADE_OPTIONS}
          value={targetGrade}
          onChange={(next) => {
            setErrorMessage(null);
            setTargetGrade(next);
          }}
        />

        <View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: theme.spacing[8],
            }}
          >
            <Text variant="label" color="textPrimary">
              Интересующие направления
            </Text>
            <Text variant="caption" color="textSecondary" tabular>
              Выбрано: {selectedInterests.length}
            </Text>
          </View>
          <FilterChips
            testID="profile-setup-interests"
            options={INTEREST_OPTIONS}
            selected={selectedInterests}
            onToggle={toggleInterest}
            scrollable={false}
          />
        </View>

        <Card variant="subtle" padding={16}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing[12] }}>
            <Compass size={18} color={theme.colors.primary} strokeWidth={1.5} />
            <Text variant="caption" color="textSecondary" style={{ flex: 1 }}>
              Выбранные интересы влияют на ранжирование специальностей ГУАП и подбор первых
              профессиональных проб
            </Text>
          </View>
        </Card>

        {errorMessage ? (
          <Text
            testID="profile-setup-error"
            variant="bodySmall"
            color="error"
            accessibilityRole="alert"
          >
            {errorMessage}
          </Text>
        ) : null}

        <Button
          testID="profile-setup-save"
          label="Сохранить и перейти к маршруту"
          fullWidth
          loading={isSaving}
          onPress={() => void handleSave()}
        />
      </View>
    </AuthScaffold>
  );
}
