import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Bot, Calculator, Route, Target, type LucideIcon } from 'lucide-react-native';
import { Button, Card, Screen, Text } from '@/components/ui';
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
      'Шесть этапов от диагностики до стажировки: система показывает, что сделать сейчас и что откроется дальше.',
    bullets: [
      'Личная цель — направление ГУАП',
      'Опыт за каждый завершённый этап',
      'Готовность в процентах',
    ],
    Icon: Route,
  },
  {
    id: 'diagnostics',
    title: 'Диагностика и профпробы',
    description:
      'Десять вопросов определяют сильные стороны, а профпробы от кафедр и партнёров проверяют выбор на практике.',
    bullets: [
      'Профиль компетенций по 8 шкалам',
      'Практические задания с проверкой',
      'Сертификаты партнёров ГУАП',
    ],
    Icon: Target,
  },
  {
    id: 'admission',
    title: 'Калькулятор и ИИ-помощник Нави',
    description:
      'Оцените шансы поступления по баллам ЕГЭ и индивидуальным достижениям, а Нави подскажет следующий шаг.',
    bullets: [
      'Бюджет и контракт по каждой специальности',
      'Учёт индивидуальных достижений',
      'Планы подготовки от Нави',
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
        <Text variant="caption" color="textSecondary" tabular testID="onboarding-counter">
          {index + 1} из {STEPS.length}
        </Text>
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

      <View style={styles.body}>
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: theme.colors.primarySubtle,
              borderRadius: theme.radii.lg,
            },
          ]}
        >
          <StepIcon size={32} color={theme.colors.primary} strokeWidth={1.5} />
        </View>

        <Text
          variant="mobileTitle"
          color="textPrimary"
          style={{ marginTop: theme.spacing[24] }}
          testID="onboarding-title"
        >
          {step.title}
        </Text>
        <Text variant="body" color="textSecondary" style={{ marginTop: theme.spacing[12] }}>
          {step.description}
        </Text>

        <Card variant="subtle" style={{ marginTop: theme.spacing[24] }}>
          {step.bullets.map((bullet, bulletIndex) => (
            <View
              key={bullet}
              style={[styles.bulletRow, { marginTop: bulletIndex === 0 ? 0 : theme.spacing[12] }]}
            >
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
        </Card>
      </View>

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
            leftIcon={<Bot size={18} color={theme.colors.textInverse} strokeWidth={1.75} />}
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
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  iconBox: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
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
