// Heritage Fairway design tokens.
// Warm paper surfaces, forest-green ink, champagne details and a
// Libre Baskerville / Inter editorial type pairing.

export const COLORS = {
  primary: '#3A7D44',
  onPrimary: '#FFFFFF',
  primaryContainer: '#EDF4EE',
  onPrimaryContainer: '#1F3B23',
  secondary: '#E8DDCB',
  onSecondary: '#2F4F34',
  secondaryContainer: '#E8DDCB',
  onSecondaryContainer: '#2F4F34',
  background: '#FDFCF8',
  onBackground: '#1A331C',
  surface: '#FFFFFF',
  onSurface: '#1A331C',
  surfaceVariant: '#F2EEE6',
  onSurfaceVariant: '#5C6B5E',
  outline: '#E6E0D4',
  divider: '#E6E0D4',
  error: '#CF4444',
  onError: '#FFFFFF',
  errorContainer: '#FBEAEA',
  onErrorContainer: '#7A2020',
  inverseSurface: '#1A331C',
  inverseOnSurface: '#FDFCF8',

  success: '#3A7D44',
  successContainer: '#EDF4EE',
  onSuccessContainer: '#1F3B23',
  warn: '#9A6500',
  warnContainer: '#FBF0DF',
  onWarnContainer: '#5F3D00',
  info: '#8A6A2F',
  infoContainer: '#F7EFDF',
  onInfoContainer: '#4D3A13',

  text: '#1A331C',
  textSecondary: '#5C6B5E',
  textMuted: '#6F7C71',
  textOnPrimary: '#FFFFFF',
  border: '#E6E0D4',
  bg: '#FDFCF8',
  bgMuted: '#F2EEE6',
  surfaceAlt: '#F2EEE6',
  surfaceMuted: '#F2EEE6',
  primarySoft: '#EDF4EE',
  accent: '#DCB878',
  accentSoft: '#F7EFDF',
  danger: '#CF4444',
  overlay: 'rgba(26, 51, 28, 0.36)',
  hero: '#3A7D44',
  heroText: '#FFFFFF',
  heroMuted: '#DCE8DD',
  heroAccent: '#DCB878',

  chart1: '#3A7D44',
  chart2: '#DCB878',
  chart3: '#8C9E8D',
  chart4: '#C25E00',
  chart5: '#5C7CFA',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  gutter: 24,
  xl: 32,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 9999,
};

export const borderRadius = {
  sm: radius.sm,
  md: radius.md,
  lg: radius.lg,
  xl: radius.xl,
  full: radius.pill,
};

export const fontFamily = {
  serif: 'LibreBaskerville_400Regular',
  serifBold: 'LibreBaskerville_700Bold',
  display: 'LibreBaskerville_700Bold',
  displayRegular: 'LibreBaskerville_400Regular',
  displayItalic: 'LibreBaskerville_400Regular',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_700Bold',
  bold: 'Inter_700Bold',
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 28,
  display: 32,
};

export const typography = {
  display: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.display,
    lineHeight: 38,
    color: COLORS.text,
  },
  title: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.xl,
    lineHeight: 30,
    color: COLORS.text,
  },
  heading: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    lineHeight: 23,
    color: COLORS.text,
  },
  bodyBold: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    lineHeight: 23,
    color: COLORS.text,
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  labelUppercase: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: COLORS.textSecondary,
  },
  numeral: {
    fontFamily: fontFamily.serif,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
  },
  h1: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.display,
    lineHeight: 38,
    color: COLORS.text,
  },
  h2: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.xl,
    lineHeight: 30,
    color: COLORS.text,
  },
  h3: {
    fontFamily: fontFamily.serifBold,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
  },
  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  mono: { fontFamily: 'monospace', fontSize: fontSize.md, color: COLORS.text },
} as const;

export const shadow = {
  sm: {
    shadowColor: '#1A331C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#1A331C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  lg: {
    shadowColor: '#1A331C',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  cta: {
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
};
