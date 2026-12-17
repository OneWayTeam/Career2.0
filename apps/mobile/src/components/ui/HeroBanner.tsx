import React, { useId } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';
import heroCampusImage from '../../../assets/images/hero-campus.jpg';
import heroCollegeImage from '../../../assets/images/hero-college.jpg';
import heroDiagnosticsImage from '../../../assets/images/hero-diagnostics.jpg';
import heroTrialsImage from '../../../assets/images/hero-trials.jpg';
import naviBannerImage from '../../../assets/images/navi-banner-bg.webp';
import roadmapCollegeStationImage from '../../../assets/images/roadmap-college-station.jpg';
import roadmapLaunchpadImage from '../../../assets/images/roadmap-launchpad.jpg';
import rocketSpriteDarkImage from '../../../assets/images/rocket-sprite-dark.png';
import rocketSpriteImage from '../../../assets/images/rocket-sprite.png';
import { Text } from './Text';

export const HERO_IMAGES = {
  campus: heroCampusImage,
  college: heroCollegeImage,
  trials: heroTrialsImage,
  diagnostics: heroDiagnosticsImage,
  naviBanner: naviBannerImage,
  launchpad: roadmapLaunchpadImage,
  collegeStation: roadmapCollegeStationImage,
  rocket: rocketSpriteImage,
  rocketDark: rocketSpriteDarkImage,
} as const satisfies Record<string, ImageSourcePropType>;

export type HeroBannerTone = 'cobalt' | 'emerald' | 'indigo' | 'navy';

export interface HeroBannerProps {
  tone?: HeroBannerTone;
  backgroundImage?: ImageSourcePropType;
  eyebrow?: string;
  badge?: string;
  title: string;
  subtitle?: string;
  metricValue?: string;
  metricLabel?: string;
  metricTestID?: string;
  artwork?: React.ReactNode;
  children?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const HERO_ACCENT_GLOW: Record<HeroBannerTone, { primary: string; secondary: string }> = {
  cobalt: { primary: '#60B5FF', secondary: '#E72B70' },
  emerald: { primary: '#6EE7B7', secondary: '#3B93F5' },
  indigo: { primary: '#A5B4FC', secondary: '#F46296' },
  navy: { primary: '#60A5FA', secondary: '#E72B70' },
};

export function HeroBanner({
  tone = 'cobalt',
  backgroundImage,
  eyebrow,
  badge,
  title,
  subtitle,
  metricValue,
  metricLabel,
  metricTestID,
  artwork,
  children,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: HeroBannerProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const rawId = useId();
  const id = `hero_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const hasPhoto = Boolean(backgroundImage);

  const resolveGradientStops = (): { start: string; end: string } => {
    switch (tone) {
      case 'cobalt':
        return { start: theme.colors.heroCobaltStart, end: theme.colors.heroCobaltEnd };
      case 'emerald':
        return { start: theme.colors.heroEmeraldStart, end: theme.colors.heroEmeraldEnd };
      case 'indigo':
        return { start: theme.colors.heroIndigoStart, end: theme.colors.heroIndigoEnd };
      case 'navy':
        return { start: theme.colors.heroNavyStart, end: theme.colors.heroNavyEnd };
    }
  };

  const { start, end } = resolveGradientStops();
  const glow = HERO_ACCENT_GLOW[tone];

  const innerContent = (
    <>
      {backgroundImage ? (
        <View pointerEvents="none" style={styles.bgBleed}>
          <Image source={backgroundImage} resizeMode="cover" style={styles.bgImage} />
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 360 220"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient id={`${id}_photo_scrim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={end} stopOpacity="0.72" />
                <Stop offset="52%" stopColor={start} stopOpacity="0.42" />
                <Stop offset="100%" stopColor="#070D1A" stopOpacity="0.68" />
              </LinearGradient>
              <LinearGradient id={`${id}_photo_bottom`} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#070D1A" stopOpacity="0.10" />
                <Stop offset="100%" stopColor="#070D1A" stopOpacity="0.50" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="360" height="220" fill={`url(#${id}_photo_scrim)`} />
            <Rect x="0" y="0" width="360" height="220" fill={`url(#${id}_photo_bottom)`} />
          </Svg>
        </View>
      ) : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={`${id}_bg`} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={start} stopOpacity="1" />
                <Stop offset="100%" stopColor={end} stopOpacity="1" />
              </LinearGradient>
              <RadialGradient id={`${id}_orb1`} cx="82%" cy="18%" r="54%">
                <Stop offset="0%" stopColor={glow.primary} stopOpacity="0.34" />
                <Stop offset="55%" stopColor={glow.primary} stopOpacity="0.1" />
                <Stop offset="100%" stopColor={glow.primary} stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id={`${id}_orb2`} cx="12%" cy="94%" r="48%">
                <Stop offset="0%" stopColor={glow.secondary} stopOpacity="0.24" />
                <Stop offset="100%" stopColor={glow.secondary} stopOpacity="0" />
              </RadialGradient>
            </Defs>

            <Rect x="0" y="0" width="360" height="220" fill={`url(#${id}_bg)`} />
            <Rect x="0" y="0" width="360" height="220" fill={`url(#${id}_orb1)`} />
            <Rect x="0" y="0" width="360" height="220" fill={`url(#${id}_orb2)`} />

            {/* Subtle frosted architectural ring accent */}
            <Circle
              cx="316"
              cy="34"
              r="92"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.09"
              strokeWidth="1.2"
            />
            <Circle
              cx="316"
              cy="34"
              r="58"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.07"
              strokeWidth="1"
            />
          </Svg>
        </View>
      )}

      {/* Subtle top hairline only for non-photo gradient banners */}
      {!hasPhoto ? <View pointerEvents="none" style={styles.topSheen} /> : null}

      <View style={styles.content}>
        {eyebrow || badge ? (
          <View style={styles.topRow}>
            {eyebrow ? (
              <Text variant="caption" style={styles.eyebrowText} numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}
            {badge ? (
              <View style={styles.badgePill}>
                <Text variant="micro" style={styles.badgeText} numberOfLines={1}>
                  {badge}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.mainRow}>
          <View style={styles.textColumn}>
            <Text variant="section" style={styles.titleText}>
              {title}
            </Text>

            {subtitle ? (
              <Text variant="body" style={styles.subtitleText}>
                {subtitle}
              </Text>
            ) : null}

            {metricValue ? (
              <View style={styles.metricBlock}>
                <Text variant="goal" tabular style={styles.metricValue} testID={metricTestID}>
                  {metricValue}
                </Text>
                {metricLabel ? (
                  <Text variant="caption" style={styles.metricLabel}>
                    {metricLabel}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {artwork ? <View style={styles.artworkSlot}>{artwork}</View> : null}
        </View>

        {children ? <View style={styles.childrenSlot}>{children}</View> : null}
      </View>
    </>
  );

  const containerBorderStyle: ViewStyle = hasPhoto
    ? {
        borderWidth: 0,
        backgroundColor: '#070D1A',
      }
    : {
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
        backgroundColor: end,
      };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={({ pressed }) => [
          styles.container,
          containerBorderStyle,
          pressed && !reduceMotion ? { transform: [{ scale: 0.985 }] } : null,
          pressed ? { opacity: 0.96 } : null,
          style,
        ]}
      >
        {innerContent}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.container, containerBorderStyle, style]}>
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  bgBleed: {
    position: 'absolute',
    top: -1,
    bottom: -1,
    left: -1,
    right: -1,
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  content: {
    padding: 20,
    position: 'relative',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  eyebrowText: {
    color: 'rgba(255, 255, 255, 0.88)',
    flexShrink: 1,
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 16, 30, 0.38)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  badgeText: {
    color: '#FFFFFF',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  textColumn: {
    flex: 1,
    minWidth: 0,
  },
  titleText: {
    color: '#FFFFFF',
  },
  subtitleText: {
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 6,
  },
  metricBlock: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricValue: {
    color: '#FFFFFF',
  },
  metricLabel: {
    color: 'rgba(255, 255, 255, 0.86)',
  },
  artworkSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  childrenSlot: {
    marginTop: 14,
  },
});
