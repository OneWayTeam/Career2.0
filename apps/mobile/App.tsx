import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Image, StyleSheet } from 'react-native';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { HERO_IMAGES, ToastProvider } from '@/components/ui';
import { RootNavigator } from '@/navigation';
import { queryClient } from '@/services/api';
import { useAuthStore } from '@/store';
import { ThemeProvider, useTheme } from '@/theme';

const APP_FONTS = {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
};

function RocketBootOverlay(): React.ReactElement | null {
  const { theme, isDark, reduceMotion } = useTheme();
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const [visible, setVisible] = useState<boolean>(
    process.env.NODE_ENV !== 'test' && !reduceMotion,
  );
  const [minDelayDone, setMinDelayDone] = useState<boolean>(false);

  const hoverY = useRef(new Animated.Value(0)).current;
  const flameScale = useRef(new Animated.Value(1)).current;
  const launchY = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const launchedRef = useRef(false);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => setMinDelayDone(true), 650);
    const hoverAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(hoverY, {
          toValue: -7,
          duration: 420,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(hoverY, {
          toValue: 5,
          duration: 420,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const flameAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(flameScale, { toValue: 1.25, duration: 150, useNativeDriver: true }),
        Animated.timing(flameScale, { toValue: 0.85, duration: 150, useNativeDriver: true }),
      ]),
    );
    hoverAnim.start();
    flameAnim.start();
    return () => {
      clearTimeout(timer);
      hoverAnim.stop();
      flameAnim.stop();
    };
  }, [flameScale, hoverY, visible]);

  useEffect(() => {
    if (!visible || !isHydrated || !minDelayDone || launchedRef.current) {
      return;
    }
    launchedRef.current = true;
    const windowHeight = Dimensions.get('window').height;
    Animated.parallel([
      Animated.timing(launchY, {
        toValue: -windowHeight,
        duration: 400,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 320,
        delay: 120,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [isHydrated, launchY, minDelayDone, overlayOpacity, visible]);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bootOverlay,
        {
          backgroundColor: theme.colors.background,
          opacity: overlayOpacity,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.bootRocketStage,
          { transform: [{ translateY: Animated.add(hoverY, launchY) }] },
        ]}
      >
        <Image
          source={isDark ? HERO_IMAGES.rocketDark : HERO_IMAGES.rocket}
          style={styles.bootRocketSprite}
          resizeMode="contain"
        />
        <Animated.View
          style={[
            styles.bootFlame,
            {
              backgroundColor: isDark ? '#38BDF8' : '#2563EB',
              transform: [{ scaleY: flameScale }],
            },
          ]}
        />
      </Animated.View>
    </Animated.View>
  );
}

function AppShell(): React.JSX.Element {
  const { isDark } = useTheme();
  useFonts(APP_FONTS);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
      <RocketBootOverlay />
    </>
  );
}

export default function App(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <ErrorBoundary>
                <AppShell />
              </ErrorBoundary>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  bootOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  bootRocketStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootRocketSprite: {
    width: 112,
    height: 112,
  },
  bootFlame: {
    width: 12,
    height: 30,
    borderRadius: 999,
    marginTop: -12,
    opacity: 0.72,
  },
});
