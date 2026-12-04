import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Building2,
  Check,
  GraduationCap,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import type { OrgSubRole, UserRole } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  BrandLogo,
  Button,
  HERO_IMAGES,
  HeroBanner,
  QuickActionGrid,
  Screen,
  Text,
  type QuickActionItem,
  type QuickActionTone,
} from '@/components/ui';
import { normalizeError } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { useAuthNavigation } from './authNavigation';

interface DemoRoleOption {
  key: string;
  label: string;
  subtitle: string;
  role: UserRole;
  orgSubRole?: OrgSubRole;
  tone: QuickActionTone;
  Icon: LucideIcon;
}

const DEMO_ROLES: readonly DemoRoleOption[] = [
  {
    key: 'student',
    label: 'Ученик',
    subtitle: 'Колледж СПО, профпробы и аттестат',
    role: 'STUDENT',
    tone: 'cobalt',
    Icon: GraduationCap,
  },
  {
    key: 'parent',
    label: 'Родитель',
    subtitle: 'Прогресс и успехи ребёнка',
    role: 'PARENT',
    tone: 'emerald',
    Icon: Users,
  },
  {
    key: 'organization',
    label: 'Организация',
    subtitle: '5 подролей, курсы и приём СПО',
    role: 'ORGANIZATION',
    orgSubRole: 'ORG_ADMIN',
    tone: 'indigo',
    Icon: Building2,
  },
  {
    key: 'admin',
    label: 'Администратор',
    subtitle: '2FA, реестры и аудит',
    role: 'PLATFORM_ADMIN',
    tone: 'raspberry',
    Icon: ShieldCheck,
  },
];

const PREVIEW_ROUTE_STEPS = [
  { key: 'diagnostics', label: 'Диагностика', state: 'done' },
  { key: 'trials', label: 'Профпробы', state: 'active' },
  { key: 'admission', label: 'Колледж ГУАП', state: 'upcoming' },
] as const;

export function WelcomeScreen(): React.ReactElement {
  const { theme, isDark } = useTheme();
  const navigation = useAuthNavigation();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const [pendingRole, setPendingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openDemo = useCallback(
    async (option: DemoRoleOption): Promise<void> => {
      setPendingRole(option.key);
      setError(null);
      try {
        await switchDemoRole(option.role, option.orgSubRole);
      } catch (caught) {
        setError(normalizeError(caught).message);
      } finally {
        setPendingRole(null);
      }
    },
    [switchDemoRole],
  );

  const demoGridItems = useMemo<QuickActionItem[]>(
    () =>
      DEMO_ROLES.map((option) => ({
        key: option.key,
        label: option.label,
        subtitle: option.subtitle,
        icon: option.Icon,
        tone: option.tone,
        badgeText: pendingRole === option.key ? 'Вход…' : undefined,
        disabled: pendingRole !== null && pendingRole !== option.key,
        testID: `demo-role-${option.key}`,
        onPress: () => {
          void openDemo(option);
        },
      })),
    [openDemo, pendingRole],
  );

  return (
    <Screen scroll padded testID="welcome-screen">
      <AppHeader
        title="Карьерный навигатор"
        subtitle="Колледж ГУАП · Приём по аттестату"
        bordered={false}
        rightAction={<BrandLogo size={36} variant="badge" testID="welcome-brand-logo" />}
        style={{ marginHorizontal: -theme.spacing[20] }}
      />

      <AnimatedScreen>
        <AnimatedStaggerItem index={0} style={{ marginTop: theme.spacing[8] }}>
          <HeroBanner
            tone="cobalt"
            backgroundImage={HERO_IMAGES.campus}
            eyebrow="Колледж ГУАП · Навигатор 2.0"
            badge="Приём СПО 2026"
            title="Маршрут от школы до карьеры в ГУАП"
            subtitle="Адаптивная диагностика, профпробы и расчёт шансов по среднему баллу аттестата (3.00–5.00)"
            testID="welcome-hero-banner"
          >
            <View testID="welcome-trajectory-preview" style={styles.frostedTelemetry}>
              <View style={styles.telemetryHeader}>
                <View style={styles.telemetryCodePill}>
                  <Text variant="micro" style={styles.telemetryWhite}>
                    09.02.07
                  </Text>
                </View>
                <Text variant="micro" style={styles.telemetryWhite} tabular>
                  09.02.07 · 99% готовность · аттестат 4.65 / 4.68
                </Text>
              </View>

              <View style={styles.frostedTrack}>
                <View
                  style={[
                    styles.frostedFill,
                    {
                      width: '96%',
                      backgroundColor: isDark ? 'rgba(96, 165, 250, 0.92)' : '#FFFFFF',
                    },
                  ]}
                />
              </View>

              <View style={styles.routeStrip}>
                {PREVIEW_ROUTE_STEPS.map((step, index) => {
                  const isDone = step.state === 'done';
                  const isActive = step.state === 'active';
                  return (
                    <React.Fragment key={step.key}>
                      <View style={styles.routeNodeWrap}>
                        <View
                          style={[
                            styles.routeDot,
                            isDone
                              ? {
                                  backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : '#FFFFFF',
                                  borderWidth: isDark ? 1 : 0,
                                  borderColor: isDark ? 'rgba(255, 255, 255, 0.35)' : 'transparent',
                                }
                              : isActive
                                ? {
                                    borderWidth: 2,
                                    borderColor: isDark ? 'rgba(255, 255, 255, 0.72)' : '#FFFFFF',
                                    backgroundColor: 'rgba(255, 255, 255, 0.25)',
                                  }
                                : styles.routeDotUpcoming,
                          ]}
                        >
                          {isDone ? (
                            <Check
                              size={9}
                              color={isDark ? '#FFFFFF' : '#005AAA'}
                              strokeWidth={2.5}
                            />
                          ) : null}
                        </View>
                        <Text
                          variant="micro"
                          style={
                            isDone || isActive ? styles.telemetryWhite : styles.telemetryMutedWhite
                          }
                          numberOfLines={1}
                        >
                          {step.label}
                        </Text>
                      </View>
                      {index < PREVIEW_ROUTE_STEPS.length - 1 ? (
                        <View
                          style={[
                            styles.routeConnector,
                            isDone ? styles.connectorDone : styles.connectorMuted,
                          ]}
                        />
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          </HeroBanner>
        </AnimatedStaggerItem>

        <AnimatedStaggerItem
          index={1}
          style={{ marginTop: theme.spacing[20], gap: theme.spacing[12] }}
        >
          <Button
            testID="welcome-login"
            label="Войти"
            fullWidth
            onPress={() => navigation.navigate('Login')}
          />
          <Button
            testID="welcome-register"
            label="Создать аккаунт"
            variant="secondary"
            fullWidth
            onPress={() => navigation.navigate('RegisterRole')}
          />
        </AnimatedStaggerItem>

        <AnimatedStaggerItem
          index={2}
          style={{ marginTop: theme.spacing[24], paddingBottom: theme.spacing[20] }}
        >
          <View style={[styles.demoHeader, { marginBottom: theme.spacing[12] }]}>
            <Text variant="label" color="textPrimary">
              Демо-режим
            </Text>
            <Text variant="caption" color="textSecondary">
              Быстрый вход в любую роль (1 касание)
            </Text>
          </View>

          <QuickActionGrid columns={2} items={demoGridItems} testID="welcome-demo-grid" />

          {error ? (
            <Text
              variant="caption"
              color="error"
              accessibilityRole="alert"
              style={{ marginTop: theme.spacing[8] }}
            >
              {error}
            </Text>
          ) : null}
        </AnimatedStaggerItem>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  frostedTelemetry: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    gap: 10,
  },
  telemetryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  telemetryCodePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  telemetryWhite: {
    color: '#FFFFFF',
  },
  telemetryMutedWhite: {
    color: 'rgba(255, 255, 255, 0.72)',
  },
  frostedTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  frostedFill: {
    height: '100%',
    borderRadius: 999,
  },
  routeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeNodeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  routeDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeDotUpcoming: {
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  routeConnector: {
    flex: 1,
    height: 1.5,
    marginHorizontal: 6,
  },
  connectorDone: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  connectorMuted: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
});
