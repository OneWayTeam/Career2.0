export type FontWeightToken = '400' | '500' | '600' | '700';

export interface TypographyStyle {
  fontFamily: string;
  fontWeight: FontWeightToken;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

export const fontFamilies = {
  headingMedium: 'Manrope_500Medium',
  headingSemiBold: 'Manrope_600SemiBold',
  headingBold: 'Manrope_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const typography = {
  display: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -0.4,
  },
  goal: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.24,
  },
  metric: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  mobileTitle: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.2,
  },
  section: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.1,
  },
  title: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.05,
  },
  brand: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0,
  },
  body: {
    fontFamily: fontFamilies.bodyRegular,
    fontWeight: '400',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodySmall: {
    fontFamily: fontFamilies.bodyRegular,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  label: {
    fontFamily: fontFamilies.bodyMedium,
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  action: {
    fontFamily: fontFamilies.bodySemiBold,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  caption: {
    fontFamily: fontFamilies.bodyMedium,
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.05,
  },
  micro: {
    fontFamily: fontFamilies.bodyMedium,
    fontWeight: '500',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.05,
  },
} as const satisfies Record<string, TypographyStyle>;

export type TypographyScale = typeof typography;

export const tabularNumsVariant = ['tabular-nums'] as const;
