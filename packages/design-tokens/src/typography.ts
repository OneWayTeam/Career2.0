export type FontWeightToken = '400' | '500' | '600' | '700';

export interface TypographyStyle {
  fontFamily: string;
  fontWeight: FontWeightToken;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

export const fontFamilies = {
  headingSemiBold: 'Manrope_600SemiBold',
  headingBold: 'Manrope_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const typography = {
  display: {
    fontFamily: fontFamilies.headingBold,
    fontWeight: '700',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -0.62,
  },
  goal: {
    fontFamily: fontFamilies.headingBold,
    fontWeight: '700',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.26,
  },
  metric: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.32,
  },
  mobileTitle: {
    fontFamily: fontFamilies.headingBold,
    fontWeight: '700',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  section: {
    fontFamily: fontFamilies.headingBold,
    fontWeight: '700',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.12,
  },
  title: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.06,
  },
  brand: {
    fontFamily: fontFamilies.headingBold,
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 21,
    letterSpacing: -0.07,
  },
  body: {
    fontFamily: fontFamilies.bodyRegular,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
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
    letterSpacing: 0.01,
  },
  micro: {
    fontFamily: fontFamilies.bodyMedium,
    fontWeight: '500',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.01,
  },
} as const satisfies Record<string, TypographyStyle>;

export type TypographyScale = typeof typography;

export const tabularNumsVariant = ['tabular-nums'] as const;
