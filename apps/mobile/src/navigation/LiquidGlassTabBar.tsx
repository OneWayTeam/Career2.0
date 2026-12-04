import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type PanResponderGestureState,
} from 'react-native';
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme';

const TAB_BAR_HEIGHT = 66;
const TAB_BAR_RADIUS = 33;
const TRACK_PADDING = 4;
const CAPSULE_RADIUS = 29;
const TAB_ICON_SIZE = 20;

const SLIDE_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const SLIDE_DURATION_MS = 240;
const PRESS_DURATION_MS = 120;
const DRAG_ACTIVATION_DX = 6;
const DRAG_CAPSULE_SCALE = 1.06;

interface LiquidGlassTabItemProps {
  label: string;
  isFocused: boolean;
  isHighlighted: boolean;
  activeTintColor: string;
  inactiveTintColor: string;
  options: BottomTabNavigationOptions;
  onPress: () => void;
  onLongPress: () => void;
}

function LiquidGlassTabItem({
  label,
  isFocused,
  isHighlighted,
  activeTintColor,
  inactiveTintColor,
  options,
  onPress,
  onLongPress,
}: LiquidGlassTabItemProps): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const pressScale = useRef(new Animated.Value(1)).current;

  const color = isHighlighted ? activeTintColor : inactiveTintColor;

  const handlePressIn = (): void => {
    if (reduceMotion) {
      return;
    }
    Animated.timing(pressScale, {
      toValue: 0.92,
      duration: PRESS_DURATION_MS,
      easing: SLIDE_EASING,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = (): void => {
    if (reduceMotion) {
      return;
    }
    Animated.timing(pressScale, {
      toValue: 1,
      duration: PRESS_DURATION_MS,
      easing: SLIDE_EASING,
      useNativeDriver: true,
    }).start();
  };

  const iconNode = options.tabBarIcon
    ? options.tabBarIcon({
        focused: isHighlighted,
        color,
        size: TAB_ICON_SIZE,
      })
    : null;

  return (
    <Pressable
      testID={options.tabBarButtonTestID}
      accessibilityRole="tab"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.tabButton}
    >
      <Animated.View style={[styles.tabContent, { transform: [{ scale: pressScale }] }]}>
        {iconNode ? <View style={styles.iconSlot}>{iconNode}</View> : null}
        <Text
          variant="micro"
          numberOfLines={1}
          style={[
            styles.tabLabel,
            {
              color,
              fontFamily: isHighlighted
                ? theme.typography.action.fontFamily
                : theme.typography.micro.fontFamily,
            },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function resolveTabLabel(routeName: string, options: BottomTabNavigationOptions): string {
  if (typeof options.tabBarLabel === 'string') {
    return options.tabBarLabel;
  }
  if (typeof options.title === 'string') {
    return options.title;
  }
  return routeName;
}

export function LiquidGlassTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps): React.ReactElement | null {
  const { theme, isDark, reduceMotion } = useTheme();
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);

  const [trackWidth, setTrackWidth] = useState<number>(0);
  const [keyboardVisible, setKeyboardVisible] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragHoverIndex, setDragHoverIndex] = useState<number | null>(null);

  const trackRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const trackPageXRef = useRef<number | null>(null);
  const capsuleTranslateX = useRef(new Animated.Value(0)).current;
  const capsuleScale = useRef(new Animated.Value(1)).current;
  const hasMeasuredRef = useRef<boolean>(false);
  const isDraggingRef = useRef<boolean>(false);
  const dragHoverIndexRef = useRef<number | null>(null);
  const dragStartCapsuleXRef = useRef<number>(0);

  const bottomOffset = Math.max(insets.bottom, 12);
  const routeCount = Math.max(state.routes.length, 1);

  const focusedRoute = state.routes[state.index];
  const focusedOptions = focusedRoute ? descriptors[focusedRoute.key]?.options : undefined;
  const hideOnKeyboard = Boolean(focusedOptions?.tabBarHideOnKeyboard);

  useEffect(() => {
    onHeightChange?.(TAB_BAR_HEIGHT + bottomOffset);
  }, [bottomOffset, onHeightChange]);

  const innerTrackWidth = Math.max(trackWidth - TRACK_PADDING * 2, 0);
  const tabWidth = innerTrackWidth / routeCount;

  const latestRef = useRef({
    state,
    navigation,
    tabWidth,
    routeCount,
    reduceMotion,
  });
  latestRef.current = {
    state,
    navigation,
    tabWidth,
    routeCount,
    reduceMotion,
  };

  const animateCapsuleTo = (targetX: number, useSpring: boolean): void => {
    if (latestRef.current.reduceMotion) {
      capsuleTranslateX.setValue(targetX);
      return;
    }

    if (useSpring) {
      Animated.spring(capsuleTranslateX, {
        toValue: targetX,
        damping: 20,
        stiffness: 260,
        mass: 0.75,
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.timing(capsuleTranslateX, {
      toValue: targetX,
      duration: SLIDE_DURATION_MS,
      easing: SLIDE_EASING,
      useNativeDriver: true,
    }).start();
  };

  const animateCapsuleScale = (toValue: number): void => {
    if (latestRef.current.reduceMotion) {
      capsuleScale.setValue(1);
      return;
    }

    Animated.spring(capsuleScale, {
      toValue,
      damping: 18,
      stiffness: 280,
      mass: 0.65,
      useNativeDriver: true,
    }).start();
  };

  const resolveClampedX = (
    evt: GestureResponderEvent,
    gestureState: PanResponderGestureState,
  ): number => {
    const { tabWidth: currentTabWidth, routeCount: count } = latestRef.current;
    const maxX = Math.max(0, (count - 1) * currentTabWidth);
    const pageX =
      gestureState.moveX > 0 ? gestureState.moveX : (evt.nativeEvent?.pageX ?? gestureState.x0);

    let rawX: number;
    if (trackPageXRef.current !== null && pageX > 0) {
      const relativeX = pageX - trackPageXRef.current - TRACK_PADDING;
      rawX = relativeX - currentTabWidth / 2;
    } else {
      rawX = dragStartCapsuleXRef.current + gestureState.dx;
    }

    return Math.max(0, Math.min(maxX, rawX));
  };

  const updateDragPosition = (
    evt: GestureResponderEvent,
    gestureState: PanResponderGestureState,
  ): void => {
    const { tabWidth: currentTabWidth, routeCount: count } = latestRef.current;
    if (currentTabWidth <= 0) {
      return;
    }

    const clampedX = resolveClampedX(evt, gestureState);
    capsuleTranslateX.setValue(clampedX);

    const nextIndex = Math.max(0, Math.min(count - 1, Math.round(clampedX / currentTabWidth)));
    if (dragHoverIndexRef.current !== nextIndex) {
      dragHoverIndexRef.current = nextIndex;
      setDragHoverIndex(nextIndex);
    }
  };

  const finishDrag = (commitNavigation: boolean): void => {
    const {
      state: currentState,
      navigation: currentNavigation,
      tabWidth: currentTabWidth,
    } = latestRef.current;

    const targetIndex =
      commitNavigation && dragHoverIndexRef.current !== null
        ? dragHoverIndexRef.current
        : currentState.index;

    isDraggingRef.current = false;
    dragHoverIndexRef.current = null;
    setIsDragging(false);
    setDragHoverIndex(null);
    animateCapsuleScale(1);

    if (commitNavigation) {
      const targetRoute = currentState.routes[targetIndex];
      if (targetRoute) {
        const event = currentNavigation.emit({
          type: 'tabPress',
          target: targetRoute.key,
          canPreventDefault: true,
        });

        if (targetIndex !== currentState.index && !event.defaultPrevented) {
          if (currentTabWidth > 0) {
            animateCapsuleTo(targetIndex * currentTabWidth, true);
          }
          currentNavigation.navigate(targetRoute.name);
          return;
        }
      }
    }

    if (currentTabWidth > 0) {
      animateCapsuleTo(currentState.index * currentTabWidth, true);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_evt, gestureState) => {
        const { routeCount: count, tabWidth: currentTabWidth } = latestRef.current;
        return (
          count > 1 &&
          currentTabWidth > 0 &&
          Math.abs(gestureState.dx) > DRAG_ACTIVATION_DX &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy)
        );
      },
      onMoveShouldSetPanResponderCapture: (_evt, gestureState) => {
        const { routeCount: count, tabWidth: currentTabWidth } = latestRef.current;
        return (
          count > 1 &&
          currentTabWidth > 0 &&
          Math.abs(gestureState.dx) > DRAG_ACTIVATION_DX &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy)
        );
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt, gestureState) => {
        const { state: currentState, tabWidth: currentTabWidth } = latestRef.current;
        isDraggingRef.current = true;
        setIsDragging(true);
        capsuleTranslateX.stopAnimation();
        dragStartCapsuleXRef.current = currentState.index * currentTabWidth;

        trackRef.current?.measureInWindow((x) => {
          if (typeof x === 'number' && !Number.isNaN(x)) {
            trackPageXRef.current = x;
          }
        });

        animateCapsuleScale(DRAG_CAPSULE_SCALE);
        updateDragPosition(evt, gestureState);
      },
      onPanResponderMove: (evt, gestureState) => {
        updateDragPosition(evt, gestureState);
      },
      onPanResponderRelease: () => {
        finishDrag(true);
      },
      onPanResponderTerminate: () => {
        finishDrag(false);
      },
    }),
  ).current;

  useEffect(() => {
    if (tabWidth <= 0 || isDraggingRef.current) {
      return;
    }

    const targetX = state.index * tabWidth;

    if (!hasMeasuredRef.current || reduceMotion) {
      hasMeasuredRef.current = true;
      capsuleTranslateX.setValue(targetX);
      return;
    }

    const anim = Animated.timing(capsuleTranslateX, {
      toValue: targetX,
      duration: SLIDE_DURATION_MS,
      easing: SLIDE_EASING,
      useNativeDriver: true,
    });

    anim.start();
    return () => {
      anim.stop();
    };
  }, [capsuleTranslateX, reduceMotion, state.index, tabWidth]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !hideOnKeyboard) {
      return;
    }
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [hideOnKeyboard]);

  const handleTrackLayout = (event: LayoutChangeEvent): void => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && Math.abs(measured - trackWidth) > 0.5) {
      setTrackWidth(measured);
    }
    trackRef.current?.measureInWindow((x) => {
      if (typeof x === 'number' && !Number.isNaN(x)) {
        trackPageXRef.current = x;
      }
    });
  };

  if (hideOnKeyboard && keyboardVisible && Platform.OS === 'android') {
    return null;
  }

  const glassSheen =
    Platform.OS === 'ios'
      ? isDark
        ? 'rgba(14, 20, 34, 0.64)'
        : 'rgba(255, 255, 255, 0.62)'
      : isDark
        ? 'rgba(15, 21, 35, 0.92)'
        : 'rgba(255, 255, 255, 0.92)';
  const specularBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.75)';
  const topHighlight = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.85)';
  const capsuleBg = isDragging
    ? isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(255, 255, 255, 0.96)'
    : isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(255, 255, 255, 0.88)';
  const capsuleBorder = isDragging
    ? isDark
      ? 'rgba(255, 255, 255, 0.34)'
      : 'rgba(0, 90, 170, 0.22)'
    : isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(0, 90, 170, 0.12)';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerShadow,
        {
          bottom: bottomOffset,
          shadowColor: isDark ? '#000000' : '#0A1935',
          shadowOpacity: isDark ? 0.44 : 0.14,
          elevation: isDark ? 0 : 10,
        },
      ]}
    >
      <View
        style={[
          styles.pillContainer,
          {
            borderColor: specularBorder,
            backgroundColor: 'transparent',
          },
        ]}
      >
        {Platform.OS === 'ios' ? (
          <BlurView
            intensity={isDark ? 70 : 85}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: glassSheen }]}
        />

        <View
          pointerEvents="none"
          style={[styles.topSpecular, { backgroundColor: topHighlight }]}
        />

        <View
          ref={trackRef}
          style={styles.track}
          onLayout={handleTrackLayout}
          {...panResponder.panHandlers}
        >
          {tabWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activeCapsule,
                {
                  width: tabWidth,
                  backgroundColor: capsuleBg,
                  borderColor: capsuleBorder,
                  transform: [{ translateX: capsuleTranslateX }, { scale: capsuleScale }],
                },
                !isDark ? styles.capsuleLightShadow : null,
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const descriptor = descriptors[route.key];
            if (!descriptor) {
              return null;
            }
            const { options } = descriptor;
            const isFocused = state.index === index;
            const isHighlighted = dragHoverIndex !== null ? dragHoverIndex === index : isFocused;
            const label = resolveTabLabel(route.name, options);

            const activeTint = options.tabBarActiveTintColor ?? theme.colors.brandBlue;
            const inactiveTint = options.tabBarInactiveTintColor ?? theme.colors.textSecondary;

            const handlePress = (): void => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const handleLongPress = (): void => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <LiquidGlassTabItem
                key={route.key}
                label={label}
                isFocused={isFocused}
                isHighlighted={isHighlighted}
                activeTintColor={activeTint}
                inactiveTintColor={inactiveTint}
                options={options}
                onPress={handlePress}
                onLongPress={handleLongPress}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerShadow: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_RADIUS,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 10,
  },
  pillContainer: {
    flex: 1,
    borderRadius: TAB_BAR_RADIUS,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    borderRadius: 1,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: TRACK_PADDING,
    position: 'relative',
  },
  activeCapsule: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: CAPSULE_RADIUS,
    borderWidth: 1,
  },
  capsuleLightShadow: {
    shadowColor: '#005AAA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    marginTop: 3,
    fontSize: 10.5,
    lineHeight: 13,
  },
});
