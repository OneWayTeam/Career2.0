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
}

export const lightColors: ThemeColors = {
  brandBlue: '#005AAA',
  brandRaspberry: '#E72B70',
  primary: '#005AAA',
  primaryHover: '#004C91',
  primaryPressed: '#003D75',
  primarySubtle: '#E6F0FA',
  secondary: '#FFFFFF',
  secondaryHover: '#F3F5F8',
  secondaryPressed: '#E8ECF2',
  accent: '#E72B70',
  accentSubtle: '#FDEAF1',
  actionDisabled: '#E2E5E9',
  focusRing: '#005AAA',

  background: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F0F2F5',
  surfaceGoal: '#EDF1F6',
  surfaceAssistant: '#202329',
  scrim: 'rgba(15, 18, 22, 0.48)',

  textPrimary: '#1B1D21',
  textSecondary: '#626974',
  textDisabled: '#7C838D',
  textInverse: '#FFFFFF',
  textInverseMuted: '#C2C7D0',
  textLink: '#005AAA',

  border: '#E1E5EA',
  borderStrong: '#C5CCD6',
  borderFocus: '#005AAA',
  borderError: '#BA2830',

  success: '#137548',
  successBg: '#EAF5EF',
  warning: '#945D00',
  warningBg: '#FFF4DB',
  revision: '#AA2457',
  revisionBg: '#FCEBF1',
  error: '#BA2830',
  errorBg: '#FDECEE',
  info: '#005AAA',
  infoBg: '#EBF3FB',

  chartPrimary: '#005AAA',
  chartSecondary: '#8AA7C6',
  chartTertiary: '#2C3E55',
  chartAccent: '#E72B70',
  chartPositive: '#137548',
  chartCaution: '#C87D00',
  chartTrack: '#DEE4ED',
  chartGrid: '#E8ECF2',
  progressActive: '#005AAA',
  progressComplete: '#137548',
  progressLocked: '#B8C0CC',
};

export const darkColors: ThemeColors = {
  brandBlue: '#3B8CE0',
  brandRaspberry: '#F25C92',
  primary: '#2E82D6',
  primaryHover: '#4494E4',
  primaryPressed: '#226BB5',
  primarySubtle: '#162942',
  secondary: '#1C222B',
  secondaryHover: '#252C37',
  secondaryPressed: '#2D3644',
  accent: '#F25C92',
  accentSubtle: '#331724',
  actionDisabled: '#2A2F38',
  focusRing: '#5BA4F0',

  background: '#0F1216',
  surface: '#171B22',
  surfaceElevated: '#1E242E',
  surfaceSubtle: '#1F242D',
  surfaceGoal: '#1B2330',
  surfaceAssistant: '#12151B',
  scrim: 'rgba(0, 0, 0, 0.68)',

  textPrimary: '#F1F3F6',
  textSecondary: '#9CA4B0',
  textDisabled: '#636B78',
  textInverse: '#FFFFFF',
  textInverseMuted: '#B2B9C5',
  textLink: '#5BA4F0',

  border: '#2B313C',
  borderStrong: '#3E4756',
  borderFocus: '#5BA4F0',
  borderError: '#F0646C',

  success: '#34C07F',
  successBg: '#132B20',
  warning: '#F5B742',
  warningBg: '#2E2513',
  revision: '#E85B8E',
  revisionBg: '#2F1623',
  error: '#F0646C',
  errorBg: '#31181C',
  info: '#5BA4F0',
  infoBg: '#15263B',

  chartPrimary: '#3B8CE0',
  chartSecondary: '#5B7C9F',
  chartTertiary: '#8FA8C8',
  chartAccent: '#F25C92',
  chartPositive: '#34C07F',
  chartCaution: '#F5B742',
  chartTrack: '#28303D',
  chartGrid: '#232934',
  progressActive: '#3B8CE0',
  progressComplete: '#34C07F',
  progressLocked: '#454E5C',
};
