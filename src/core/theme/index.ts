// Material 3 "Material Clean" design tokens.
// Light scheme: purple primary, near-white surfaces, tonal containers.
// Semantic aliases keep feature code decoupled from individual hex values.

export const COLORS = {
  // Core Material roles
  primary: '#6750A4',
  onPrimary: '#FFFFFF',
  primaryContainer: '#EADDFF',
  onPrimaryContainer: '#21005D',
  secondary: '#625B71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#E8DEF8',
  onSecondaryContainer: '#1D192B',
  background: '#FFFBFE',
  onBackground: '#1C1B1F',
  surface: '#FFFBFE',
  onSurface: '#1C1B1F',
  surfaceVariant: '#E7E0EC',
  onSurfaceVariant: '#49454F',
  outline: '#79747E',
  divider: '#E7E0EC',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  inverseSurface: '#313033',
  inverseOnSurface: '#F4EFF4',

  // Semantic status extensions (Material tonal roles)
  success: '#146C2E',
  successContainer: '#C4EED0',
  onSuccessContainer: '#00210B',
  warn: '#7D5700',
  warnContainer: '#FFDEA6',
  onWarnContainer: '#261900',
  info: '#00639B',
  infoContainer: '#CBE6FF',
  onInfoContainer: '#001D32',

  // App aliases
  text: '#1C1B1F',
  textSecondary: '#49454F',
  textMuted: '#49454F',
  textOnPrimary: '#FFFFFF',
  border: '#E7E0EC',
  bg: '#FFFBFE',
  bgMuted: '#E7E0EC',
  surfaceAlt: '#E7E0EC',
  primarySoft: '#EADDFF',
  accent: '#625B71',
  accentSoft: '#E8DEF8',
  danger: '#B3261E',
  overlay: 'rgba(0, 0, 0, 0.32)',
  hero: '#6750A4',
  heroText: '#FFFFFF',
  heroMuted: '#EADDFF',
  heroAccent: '#EADDFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  gutter: 16,
  xl: 24,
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
  display: 'Roboto_500Medium',
  displayRegular: 'Roboto_400Regular',
  displayItalic: 'Roboto_400Regular_Italic',
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  semiBold: 'Roboto_600SemiBold',
  bold: 'Roboto_700Bold',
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
    fontFamily: fontFamily.regular,
    fontSize: fontSize.display,
    lineHeight: 40,
    color: COLORS.text,
  },
  title: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.text,
  },
  heading: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    lineHeight: 24,
    color: COLORS.text,
  },
  bodyBold: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    lineHeight: 24,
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
  h1: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.display,
    lineHeight: 40,
    color: COLORS.text,
  },
  h2: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.text,
  },
  h3: {
    fontFamily: fontFamily.medium,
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
};
