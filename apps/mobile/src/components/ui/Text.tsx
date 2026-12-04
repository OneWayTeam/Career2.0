import React from 'react';
import {
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';
import {
  tabularNumsVariant,
  type ThemeColors,
  type TypographyScale,
} from '@career-nav/design-tokens';
import { useTheme } from '@/theme';

export type TextVariant = keyof TypographyScale;
export type TextColorKey = keyof ThemeColors;

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: TextColorKey;
  tabular?: boolean;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
}

export function Text({
  variant = 'body',
  color = 'textPrimary',
  tabular = false,
  align,
  style,
  children,
  ...rest
}: TextProps): React.ReactElement {
  const { theme } = useTheme();
  const typeStyle = theme.typography[variant];
  const useTabular = tabular || variant === 'metric' || variant === 'goal';

  return (
    <RNText
      style={[
        {
          fontFamily: typeStyle.fontFamily,
          fontSize: typeStyle.fontSize,
          lineHeight: typeStyle.lineHeight,
          letterSpacing: typeStyle.letterSpacing,
          color: theme.colors[color],
          textAlign: align,
          fontVariant: useTabular ? [...tabularNumsVariant] : undefined,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
