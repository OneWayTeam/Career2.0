export interface ThemeColors {
  // Brand & Actions
  brandBlue: string;
  brandRaspberry: string;
  primary: string;
  primaryHover: string;
  primaryPressed: string;
  primarySubtle: string;
  secondary: string;
  secondaryHover: string;
  secondaryPressed: string;
  accent: string;
  accentSubtle: string;
  actionDisabled: string;
  focusRing: string;

  // Surfaces & Backgrounds
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  surfaceGoal: string;
  surfaceAssistant: string;
  scrim: string;

  // Text & Icons
  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  textInverse: string;
  textInverseMuted: string;
  textLink: string;

  // Borders & Dividers
  border: string;
  borderStrong: string;
  borderFocus: string;
  borderError: string;

  // Semantic Statuses
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  revision: string;
  revisionBg: string;
  error: string;
  errorBg: string;
  info: string;
  infoBg: string;

  // Charts & Progress
  chartPrimary: string;
  chartSecondary: string;
  chartTertiary: string;
  chartAccent: string;
  chartPositive: string;
  chartCaution: string;
  chartTrack: string;
  chartGrid: string;
  progressActive: string;
  progressComplete: string;
  progressLocked: string;

  // Super-App Category Palette (Service Tiles & Accents)
  categoryCobalt: string;
  categoryCobaltBg: string;
  categoryEmerald: string;
  categoryEmeraldBg: string;
  categoryIndigo: string;
  categoryIndigoBg: string;
  categoryAmber: string;
  categoryAmberBg: string;
  categoryRaspberry: string;
  categoryRaspberryBg: string;

  // Hero Banner Gradients
  heroCobaltStart: string;
  heroCobaltEnd: string;
  heroEmeraldStart: string;
  heroEmeraldEnd: string;
  heroIndigoStart: string;
  heroIndigoEnd: string;
  heroNavyStart: string;
  heroNavyEnd: string;
}

export const lightColors: ThemeColors = {
  brandBlue: '#005AAA',
  brandRaspberry: '#E72B70',
  primary: '#005AAA',
  primaryHover: '#004A8E',
  primaryPressed: '#003B73',
  primarySubtle: '#E8F1FC',
  secondary: '#FFFFFF',
  secondaryHover: '#F0F3F8',
  secondaryPressed: '#E6EAF2',
  accent: '#E72B70',
  accentSubtle: '#FCEBF1',
  actionDisabled: '#E4E7EE',
  focusRing: '#005AAA',

  background: '#F2F4F8',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#ECEFF5',
  surfaceGoal: '#EAF2FC',
  surfaceAssistant: '#FFFFFF',
  scrim: 'rgba(15, 23, 42, 0.48)',

  textPrimary: '#111827',
  textSecondary: '#4B5565',
  textDisabled: '#768091',
  textInverse: '#FFFFFF',
  textInverseMuted: '#CBD2DF',
  textLink: '#005AAA',

  border: 'rgba(15, 23, 42, 0.08)',
  borderStrong: 'rgba(15, 23, 42, 0.16)',
  borderFocus: '#005AAA',
  borderError: '#DC2626',

  success: '#15803D',
  successBg: '#EBF7F0',
  warning: '#A16207',
  warningBg: '#FEF5E3',
  revision: '#B81F58',
  revisionBg: '#FCEBF1',
  error: '#DC2626',
  errorBg: '#FDECEC',
  info: '#005AAA',
  infoBg: '#EBF3FC',

  chartPrimary: '#005AAA',
  chartSecondary: '#7D96B5',
  chartTertiary: '#334155',
  chartAccent: '#E72B70',
  chartPositive: '#15803D',
  chartCaution: '#B45309',
  chartTrack: '#E2E7F0',
  chartGrid: 'rgba(15, 23, 42, 0.07)',
  progressActive: '#005AAA',
  progressComplete: '#15803D',
  progressLocked: '#98A2B3',

  categoryCobalt: '#005AAA',
  categoryCobaltBg: '#E5F1FF',
  categoryEmerald: '#0D8A55',
  categoryEmeraldBg: '#E2F7EE',
  categoryIndigo: '#4F46E5',
  categoryIndigoBg: '#ECEBFF',
  categoryAmber: '#D97706',
  categoryAmberBg: '#FEF3DC',
  categoryRaspberry: '#E72B70',
  categoryRaspberryBg: '#FDE7F0',

  heroCobaltStart: '#005AAA',
  heroCobaltEnd: '#0A2E6E',
  heroEmeraldStart: '#0D7A4E',
  heroEmeraldEnd: '#074231',
  heroIndigoStart: '#3B3FA8',
  heroIndigoEnd: '#1C205C',
  heroNavyStart: '#102347',
  heroNavyEnd: '#1E1038',
};

export const darkColors: ThemeColors = {
  brandBlue: '#3B93F5',
  brandRaspberry: '#F0568C',
  primary: '#3B93F5',
  primaryHover: '#5AA6F8',
  primaryPressed: '#2579D9',
  primarySubtle: 'rgba(59, 147, 245, 0.14)',
  secondary: '#1C2436',
  secondaryHover: '#222B40',
  secondaryPressed: '#263048',
  accent: '#F0568C',
  accentSubtle: 'rgba(240, 86, 140, 0.14)',
  actionDisabled: '#1C2436',
  focusRing: '#5AA6F8',

  background: '#0A0E17',
  surface: '#131926',
  surfaceElevated: '#1C2436',
  surfaceSubtle: '#182032',
  surfaceGoal: '#111B2E',
  surfaceAssistant: '#0D1220',
  scrim: 'rgba(4, 6, 10, 0.72)',

  textPrimary: '#EEF1F6',
  textSecondary: '#98A2B3',
  textDisabled: '#667085',
  textInverse: '#FFFFFF',
  textInverseMuted: '#B4BECA',
  textLink: '#5AA6F8',

  border: 'rgba(238, 242, 248, 0.08)',
  borderStrong: 'rgba(238, 242, 248, 0.16)',
  borderFocus: '#5AA6F8',
  borderError: '#E5484D',

  success: '#4CC38A',
  successBg: 'rgba(76, 195, 138, 0.12)',
  warning: '#EAB348',
  warningBg: 'rgba(234, 179, 72, 0.12)',
  revision: '#F0568C',
  revisionBg: 'rgba(240, 86, 140, 0.14)',
  error: '#E5484D',
  errorBg: 'rgba(229, 72, 77, 0.13)',
  info: '#5AA6F8',
  infoBg: 'rgba(59, 147, 245, 0.14)',

  chartPrimary: '#3B93F5',
  chartSecondary: '#64748B',
  chartTertiary: '#94A3B8',
  chartAccent: '#F0568C',
  chartPositive: '#4CC38A',
  chartCaution: '#EAB348',
  chartTrack: 'rgba(238, 242, 248, 0.09)',
  chartGrid: 'rgba(238, 242, 248, 0.07)',
  progressActive: '#3B93F5',
  progressComplete: '#4CC38A',
  progressLocked: '#475467',

  categoryCobalt: '#4DA3FF',
  categoryCobaltBg: 'rgba(59, 147, 245, 0.18)',
  categoryEmerald: '#3DD68C',
  categoryEmeraldBg: 'rgba(61, 214, 140, 0.16)',
  categoryIndigo: '#818CF8',
  categoryIndigoBg: 'rgba(129, 140, 248, 0.18)',
  categoryAmber: '#FBBF24',
  categoryAmberBg: 'rgba(251, 191, 36, 0.16)',
  categoryRaspberry: '#F46296',
  categoryRaspberryBg: 'rgba(244, 98, 150, 0.18)',

  heroCobaltStart: '#124899',
  heroCobaltEnd: '#0A1D42',
  heroEmeraldStart: '#0F5E42',
  heroEmeraldEnd: '#082921',
  heroIndigoStart: '#2D3182',
  heroIndigoEnd: '#13163D',
  heroNavyStart: '#122042',
  heroNavyEnd: '#1C1030',
};
