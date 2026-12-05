import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calculator, Route, Target, type LucideIcon } from 'lucide-react-native';
import { AnimatedScreen, Badge, BrandLogo, Button, Card, Screen, Text } from '@/components/ui';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { useAuthNavigation } from './authNavigation';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  bullets: readonly string[];
  Icon: LucideIcon;
}

const STEPS: readonly [OnboardingStep, ...OnboardingStep[]] = [
  {
    id: 'roadmap',
    title: 'Карьерный маршрут',
    description:
      'Шесть этапов от диагностики до поступления: система показывает текущий шаг и открывает следующий',
    bullets: [
      'Личная цель — специальность Колледжа ГУАП (СПО)',
      'Опыт за каждый завершённый этап',
      'Готовность к поступлению по среднему баллу аттестата',
    ],
    Icon: Route,
  },
  {
    id: 'diagnostics',
    title: 'Диагностика и профпробы',
    description:
      'Адаптивный тест определяет сильные стороны без лишних вопросов, а профпробы кафедр проверяют выбор на практике',
    bullets: [
      'Динамический подбор уточняющих вопросов',
      'Практические задания с проверкой',
      'Сертификаты партнёров ГУАП',
    ],
    Icon: Target,
  },
  {
    id: 'admission',
    title: 'Калькулятор аттестата и Нави',
    description:
      'Оцените шансы поступления в Колледж ГУАП по среднему баллу аттестата (3.00–5.00), а Нави подскажет следующий шаг',
    bullets: [
      'Проходные баллы на бюджет и контракт (после 9 и 11 класса)',
      'Быстрый расчёт среднего балла по оценкам 5, 4 и 3',
      'Персональные планы подготовки от Нави',
    ],
    Icon: Calculator,
  },
];

export function OnboardingScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const completeOnboarding = useAuthStore((state) => state.completeOnboarding);
  const [index, setIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const step = STEPS[index] ?? STEPS[0];
  const isLast = index === STEPS.length - 1;
  const StepIcon = step.Icon;

  const finish = async (): Promise<void> => {
    setIsSaving(true);
    try {
      await completeOnboarding();
      navigation.replace('Welcome');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Screen padded testID="onboarding-screen">
      <View style={[styles.topRow, { minHeight: theme.touchTargets.minSize }]}>
        <View style={styles.brandInline}>
          <BrandLogo size={28} variant="plain" />
          <Text variant="caption" color="textSecondary" tabular testID="onboarding-counter">
            {index + 1} из {STEPS.length}
          </Text>
        </View>
        {!isLast ? (
          <Button
            testID="onboarding-skip"
            variant="ghost"
            size="sm"
            label="Пропустить"
            onPress={() => void finish()}
          />
        ) : null}
      </View>

      <AnimatedScreen style={styles.body}>
        <View style={[styles.stepMetaRow, { gap: theme.spacing[8] }]}>
          <StepIcon size={20} color={theme.colors.primary} strokeWidth={1.7} />
          <Badge label="Колледж ГУАП · СПО" tone="brand" showDot />
        </View>

        <Text
          variant="mobileTitle"
          color="textPrimary"
          style={{ marginTop: theme.spacing[16] }}
          testID="onboarding-title"
        >
          {step.title}
        </Text>
        <Text variant="body" color="textSecondary" style={{ marginTop: theme.spacing[8] }}>
          {step.description}
        </Text>

        <Card variant="goal" padding={16} style={{ marginTop: theme.spacing[24] }}>
          <View style={{ gap: theme.spacing[12] }}>
            {step.bullets.map((bullet) => (
              <View key={bullet} style={styles.bulletRow}>
                <View
                  style={[
                    styles.bulletMarker,
                    { backgroundColor: theme.colors.primary, borderRadius: theme.radii.full },
                  ]}
                />
                <Text variant="bodySmall" color="textPrimary" style={styles.bulletText}>
                  {bullet}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      </AnimatedScreen>

      <View style={[styles.dots, { gap: theme.spacing[8], marginBottom: theme.spacing[16] }]}>
        {STEPS.map((item, dotIndex) => (
          <View
            key={item.id}
            style={{
              width: dotIndex === index ? theme.spacing[24] : theme.spacing[8],
              height: theme.spacing[8],
              borderRadius: theme.radii.full,
              backgroundColor: dotIndex === index ? theme.colors.primary : theme.colors.chartTrack,
            }}
          />
        ))}
      </View>

      <View style={{ gap: theme.spacing[8], paddingBottom: theme.spacing[16] }}>
        {isLast ? (
          <Button
            testID="onboarding-start"
            label="Начать"
            fullWidth
            loading={isSaving}
            onPress={() => void finish()}
          />
        ) : (
          <Button
            testID="onboarding-next"
            label="Далее"
            fullWidth
            onPress={() => setIndex((current) => Math.min(current + 1, STEPS.length - 1))}
          />
        )}
        {index > 0 ? (
          <Button
            testID="onboarding-prev"
            variant="ghost"
            label="Назад"
            fullWidth
            onPress={() => setIndex((current) => Math.max(current - 1, 0))}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  stepMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bulletMarker: {
    width: 6,
    height: 6,
  },
  bulletText: {
    flex: 1,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
