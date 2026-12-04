export const spacing = {
  0: 0,
  2: 2,
  4: 4,
  8: 8,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
} as const;

export type SpacingScale = typeof spacing;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

export type RadiiScale = typeof radii;

export function getInnerRadius(outerRadius: number, containerPadding: number): number {
  return Math.max(4, outerRadius - containerPadding);
}

export interface ShadowToken {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export interface ShadowScale {
  none: ShadowToken;
  sm: ShadowToken;
  overlay: ShadowToken;
}

export const shadows = {
  light: {
    none: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    overlay: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
      elevation: 8,
    },
  },
  dark: {
    none: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    overlay: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.36,
      shadowRadius: 24,
      elevation: 8,
    },
  },
} as const satisfies Record<'light' | 'dark', ShadowScale>;

export const touchTargets = {
  minSize: 44,
  buttonMinHeight: 48,
  inputMinHeight: 48,
  textareaMinHeight: 112,
  headerHeight: 52,
  bottomNavHeight: 62,
  defaultHitSlop: {
    top: 10,
    bottom: 10,
    left: 10,
    right: 10,
  },
} as const;

export type TouchTargets = typeof touchTargets;

export const motion = {
  pressDurationMs: 120,
  switchDurationMs: 150,
  sheetDurationMs: 220,
  toastDurationMs: 4000,
  skeletonPulseMs: 1100,
} as const;

export type MotionTokens = typeof motion;
