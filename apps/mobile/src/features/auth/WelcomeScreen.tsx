import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Building2,
  Compass,
  GraduationCap,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import type { OrgSubRole, UserRole } from '@career-nav/shared-types';
import { Button, Card, Screen, Text } from '@/components/ui';
import { normalizeError } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { useAuthNavigation } from './authNavigation';

interface DemoRoleOption {
  key: string;
  label: string;
  role: UserRole;
  orgSubRole?: OrgSubRole;
  Icon: LucideIcon;
}

const DEMO_ROLES: readonly DemoRoleOption[] = [
  { key: 'student', label: 'Ученик', role: 'STUDENT', Icon: GraduationCap },
  { key: 'parent', label: 'Родитель', role: 'PARENT', Icon: Users },
  {
    key: 'organization',
    label: 'Организация',
    role: 'ORGANIZATION',
    orgSubRole: 'ORG_ADMIN',
    Icon: Building2,
  },
  { key: 'admin', label: 'Администратор', role: 'PLATFORM_ADMIN', Icon: ShieldCheck },
];

export function WelcomeScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const [pendingRole, setPendingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openDemo = async (option: DemoRoleOption): Promise<void> => {
    setPendingRole(option.key);
    setError(null);
    try {
      await switchDemoRole(option.role, option.orgSubRole);
    } catch (caught) {
      setError(normalizeError(caught).message);
    } finally {
      setPendingRole(null);
    }
  };

  return (
    <Screen scroll padded testID="welcome-screen">
      <View style={{ marginTop: theme.spacing[40] }}>
        <View
          style={[
            styles.logo,
            { backgroundColor: theme.colors.primary, borderRadius: theme.radii.md },
          ]}
        >
          <Compass size={28} color={theme.colors.textInverse} strokeWidth={1.5} />
        </View>
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[16] }}>
          Карьерный навигатор ГУАП 2.0
        </Text>
        <Text
          variant="mobileTitle"
          color="textPrimary"
          accessibilityRole="header"
          style={{ marginTop: theme.spacing[4] }}
        >
          Маршрут от школы до карьеры в ГУАП
        </Text>
        <Text variant="body" color="textSecondary" style={{ marginTop: theme.spacing[12] }}>
          Диагностика, профессиональные пробы и калькулятор поступления в одном приложении.
        </Text>
      </View>

      <View style={{ marginTop: theme.spacing[32], gap: theme.spacing[12] }}>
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
      </View>

      <View style={{ marginTop: theme.spacing[32] }}>
        <Text variant="label" color="textPrimary">
          Демо-режим
        </Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
          Откройте приложение с готовыми данными выбранной роли
        </Text>
        <Card variant="subtle" padding={12} style={{ marginTop: theme.spacing[12] }}>
          <View style={[styles.demoGrid, { gap: theme.spacing[8] }]}>
            {DEMO_ROLES.map((option) => (
              <Button
                key={option.key}
                testID={`demo-role-${option.key}`}
                label={option.label}
                variant="secondary"
                size="sm"
                loading={pendingRole === option.key}
                disabled={pendingRole !== null && pendingRole !== option.key}
                leftIcon={
                  <option.Icon size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
                }
                style={styles.demoButton}
                onPress={() => void openDemo(option)}
              />
            ))}
          </View>
        </Card>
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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  demoButton: {
    flexGrow: 1,
    flexBasis: '45%',
  },
});
