import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Image, StyleSheet, View } from 'react-native';
import { HERO_IMAGES, Screen, Text } from '@/components/ui';
import { ru } from '@/localization';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { useAuthNavigation } from './authNavigation';

export function SplashScreen(): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const navigation = useAuthNavigation();
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const session = useAuthStore((state) => state.session);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);

  const hoverY = useRef(new Animated.Value(0)).current;
  const flameScale = useRef(new Animated.Value(1)).current;
  const launchY = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const hasLaunchedRef = useRef(false);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (reduceMotion || process.env.NODE_ENV === 'test') {
      return undefined;
    }
    const hoverAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(hoverY, {
          toValue: -7,
          duration: 520,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(hoverY, {
          toValue: 5,
          duration: 520,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const flameAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(flameScale, {
          toValue: 1.22,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(flameScale, {
          toValue: 0.86,
          duration: 180,
          useNativeDriver: true,
        }),
      ]),
    );
    hoverAnim.start();
    flameAnim.start();
    return () => {
      hoverAnim.stop();
      flameAnim.stop();
    };
  }, [flameScale, hoverY, reduceMotion]);

  useEffect(() => {
    if (!isHydrated || session || hasLaunchedRef.current) {
      return;
    }
    hasLaunchedRef.current = true;
    const targetRoute = hasCompletedOnboarding ? 'Welcome' : 'Onboarding';

    if (reduceMotion || process.env.NODE_ENV === 'test') {
      navigation.replace(targetRoute);
      return;
    }

    const windowHeight = Dimensions.get('window').height;
    Animated.parallel([
      Animated.timing(launchY, {
        toValue: -windowHeight,
        duration: 380,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 340,
        delay: 80,
        useNativeDriver: true,
      }),
    ]).start(() => {
      navigation.replace(targetRoute);
    });
  }, [
    hasCompletedOnboarding,
    isHydrated,
    launchY,
    navigation,
    reduceMotion,
    screenOpacity,
    session,
  ]);

  return (
    <Screen testID="splash-screen">
      <Animated.View style={[styles.center, { opacity: screenOpacity }]}>
        <Animated.View
          style={[
            styles.rocketStage,
            { transform: [{ translateY: Animated.add(hoverY, launchY) }] },
          ]}
        >
          <Image
            source={isDark ? HERO_IMAGES.rocketDark : HERO_IMAGES.rocket}
            style={styles.rocketSprite}
            resizeMode="contain"
            testID="splash-brand-logo"
          />
          <Animated.View
            style={[
              styles.flamePlume,
              {
                backgroundColor: isDark ? '#38BDF8' : '#2563EB',
                transform: [{ scaleY: flameScale }],
              },
            ]}
          />
        </Animated.View>

        <Text
          variant="section"
          color="textPrimary"
          align="center"
          style={{ marginTop: theme.spacing[20] }}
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
        <View style={styles.loaderSpacer} testID="splash-loader" />
      </Animated.View>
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
  rocketStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rocketSprite: {
    width: 112,
    height: 112,
  },
  flamePlume: {
    width: 12,
    height: 30,
    borderRadius: 999,
    marginTop: -12,
    opacity: 0.72,
  },
  loaderSpacer: {
    height: 12,
  },
});
