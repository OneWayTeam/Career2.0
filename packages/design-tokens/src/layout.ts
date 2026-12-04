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
  sm: 6,
  md: 10,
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
      shadowColor: '#0F1216',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#0F1216',
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 3,
    },
    overlay: {
      shadowColor: '#0F1216',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 20,
      elevation: 10,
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
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.24,
      shadowRadius: 8,
      elevation: 2,
    },
    overlay: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.36,
      shadowRadius: 20,
      elevation: 8,
    },
  },
} as const satisfies Record<'light' | 'dark', ShadowScale>;

export const touchTargets = {
  minSize: 44,
  buttonMinHeight: 48,
  inputMinHeight: 48,
  textareaMinHeight: 112,
  headerHeight: 56,
  bottomNavHeight: 56,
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
