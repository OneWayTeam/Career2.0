import React from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import brandLogoAsset from '../../../assets/logo.png';

export type BrandLogoVariant = 'plain' | 'badge';

export interface BrandLogoProps {
  size?: number;
  variant?: BrandLogoVariant;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export function BrandLogo({
  size = 36,
  variant = 'plain',
  style,
  accessibilityLabel = 'Карьерный навигатор ГУАП',
  testID,
}: BrandLogoProps): React.ReactElement {
  const { theme, isDark } = useTheme();

  if (variant === 'badge') {
    const padding = Math.max(4, Math.round(size * 0.14));
    const innerSize = Math.max(12, size - padding * 2);
    const radius = Math.round(size * 0.28);

    return (
      <View
        testID={testID}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: radius,
            padding,
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : theme.colors.border,
          },
          !isDark ? theme.shadows.sm : null,
          style,
        ]}
      >
        <Image
          source={brandLogoAsset}
          resizeMode="contain"
          style={{ width: innerSize, height: innerSize }}
        />
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.plain,
        {
          width: size,
          height: size,
        },
        style,
      ]}
    >
      <Image source={brandLogoAsset} resizeMode="contain" style={{ width: size, height: size }} />
    </View>
  );
}

const styles = StyleSheet.create({
  plain: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
});
