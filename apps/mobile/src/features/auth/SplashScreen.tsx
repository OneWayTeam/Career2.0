import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { AnimatedScreen, BrandLogo, Screen, Text } from '@/components/ui';
import { ru } from '@/localization';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { useAuthNavigation } from './authNavigation';

export function SplashScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const session = useAuthStore((state) => state.session);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (isHydrated && !session) {
      navigation.replace(hasCompletedOnboarding ? 'Welcome' : 'Onboarding');
    }
  }, [isHydrated, session, hasCompletedOnboarding, navigation]);

  return (
    <Screen testID="splash-screen">
      <AnimatedScreen style={styles.center}>
        <BrandLogo size={76} variant="badge" testID="splash-brand-logo" />
        <Text
          variant="section"
          color="textPrimary"
          align="center"
          style={{ marginTop: theme.spacing[24] }}
        >
          {ru.app.name}
        </Text>
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing[8] }}
        >
          Колледж и образовательная экосистема ГУАП
        </Text>
        <ActivityIndicator
          testID="splash-loader"
          size="small"
          color={theme.colors.primary}
          style={{ marginTop: theme.spacing[32] }}
        />
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
});
