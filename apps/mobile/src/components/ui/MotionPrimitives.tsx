import React, { useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { useTheme } from '@/theme';

const EASE_OUT_EXPO = Easing.bezier(0.22, 1, 0.36, 1);
const SCREEN_ENTRANCE_DURATION_MS = 220;
const STAGGER_STEP_MS = 45;
const STAGGER_CAP = 6;
const STAGGER_DURATION_MS = 220;

function useSafeIsFocused(): boolean {
  const navigation = useContext(NavigationContext);
  const [isFocused, setIsFocused] = useState<boolean>(() =>
    navigation ? navigation.isFocused() : true,
  );

  useEffect(() => {
    if (!navigation) {
      setIsFocused(true);
      return;
    }

    setIsFocused(navigation.isFocused());
    const unsubFocus = navigation.addListener('focus', () => setIsFocused(true));
    const unsubBlur = navigation.addListener('blur', () => setIsFocused(false));

    return () => {
      unsubFocus();
      unsubBlur();
    };
  }, [navigation]);

  return isFocused;
}

export interface AnimatedScreenProps {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AnimatedScreen({
  children,
  delay = 0,
  style,
  testID,
}: AnimatedScreenProps): React.ReactElement {
  const { reduceMotion } = useTheme();
  const isFocused = useSafeIsFocused();
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reduceMotion ? 0 : 8)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }

    if (!isFocused) {
      return;
    }

    opacity.setValue(0);
    translateY.setValue(8);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: SCREEN_ENTRANCE_DURATION_MS,
        delay,
        easing: EASE_OUT_EXPO,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: SCREEN_ENTRANCE_DURATION_MS,
        delay,
        easing: EASE_OUT_EXPO,
        useNativeDriver: true,
      }),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [delay, isFocused, opacity, reduceMotion, translateY]);

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.flex,
        {
          opacity,
          transform: [{ translateY }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

export interface AnimatedStaggerItemProps {
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AnimatedStaggerItem({
  index,
  children,
  style,
  testID,
}: AnimatedStaggerItemProps): React.ReactElement {
  const { reduceMotion } = useTheme();
  const isFocused = useSafeIsFocused();
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reduceMotion ? 0 : 8)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }

    if (!isFocused) {
      return;
    }

    const clampedIndex = Math.min(Math.max(index, 0), STAGGER_CAP);
    const delayMs = clampedIndex * STAGGER_STEP_MS;

    opacity.setValue(0);
    translateY.setValue(8);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: STAGGER_DURATION_MS,
        delay: delayMs,
        easing: EASE_OUT_EXPO,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: STAGGER_DURATION_MS,
        delay: delayMs,
        easing: EASE_OUT_EXPO,
        useNativeDriver: true,
      }),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [index, isFocused, opacity, reduceMotion, translateY]);

  return (
    <Animated.View
      testID={testID}
      style={[
        {
          opacity,
          transform: [{ translateY }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
