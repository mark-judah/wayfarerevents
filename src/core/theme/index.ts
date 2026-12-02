// Mellow design tokens.
// Clean near-white canvas, white floating cards, near-black ink hero surfaces
// and the Wayfarer logo's spring green used sparingly as the brand accent.
// Inter carries everything.

export const COLORS = {
  primary: '#0A8F45',
  brand: '#0ADB58',
  onBrand: '#0B0F0C',
  onPrimary: '#FFFFFF',
  primaryContainer: '#EDF1EC',
  onPrimaryContainer: '#0F1210',
  secondary: '#F4A261',
  onSecondary: '#1A2313',
  secondaryContainer: '#FBE7D7',
  onSecondaryContainer: '#5A2E0B',
  background: '#F7F8F5',
  onBackground: '#12210F',
  surface: '#FFFFFF',
  onSurface: '#142113',
  surfaceVariant: '#EFF2EC',
  onSurfaceVariant: '#6B736D',
  outline: '#E4E7E0',
  divider: '#ECEFE9',
  error: '#E25C5C',
  onError: '#FFFFFF',
  errorContainer: '#FCE8E8',
  onErrorContainer: '#7A2020',
  inverseSurface: '#0B0F0C',
  inverseOnSurface: '#F7FBEF',

  success: '#0A8F45',
  successContainer: '#E6F9EC',
  onSuccessContainer: '#05351B',
  warn: '#E29A3D',
  warnContainer: '#FDF0DD',
  onWarnContainer: '#5A3500',
  info: '#2F9E8F',
  infoContainer: '#DFF4F3',
  onInfoContainer: '#0E3F3E',

  text: '#0F1210',
  textSecondary: '#666E68',
  textMuted: '#8B928C',
  textOnPrimary: '#FFFFFF',
  border: '#E7EAE3',
  bg: '#F7F8F5',
  bgMuted: '#EFF2EC',
  surfaceAlt: '#F3F5F1',
  surfaceMuted: '#F3F5F1',
  primarySoft: '#EDF7F0',
  accent: '#F4A261',
  accentSoft: '#FBE7D7',
  teal: '#2CA6A4',
  lime: '#0ADB58',
  danger: '#E25C5C',
  overlay: 'rgba(11, 15, 12, 0.38)',
  hero: '#0B0F0C',
  heroSoft: '#161C17',
  heroText: '#FFFFFF',
  heroMuted: '#B8C0B9',
  heroAccent: '#0ADB58',

  chart1: '#3E6B4A',
  chart2: '#0B0F0C',
  chart3: '#F2A45C',
  chart4: '#0A8F45',
  chart5: '#71C995',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  gutter: 20,
  xl: 32,
  xxl: 40,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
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
  // Kept as semantic aliases so existing screens inherit the Mellow type
  // system without a screen-by-screen rename.
  serif: 'Inter_700Bold',
  serifBold: 'Inter_800ExtraBold',
  extraBold: 'Inter_800ExtraBold',
  display: 'Inter_800ExtraBold',
  displayRegular: 'Inter_500Medium',
  displayItalic: 'Inter_500Medium',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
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
    fontFamily: fontFamily.display,
    fontSize: 32,
    lineHeight: 37,
    color: COLORS.text,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 29,
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: fontFamily.serifBold,
    fontSize: 20,
    lineHeight: 25,
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.text,
  },
  bodyBold: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.text,
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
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
    fontFamily: fontFamily.semiBold,
    fontSize: 20,
    lineHeight: 25,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  h1: {
    fontFamily: fontFamily.display,
    fontSize: 32,
    lineHeight: 37,
    color: COLORS.text,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 29,
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  h3: {
    fontFamily: fontFamily.serifBold,
    fontSize: 20,
    lineHeight: 25,
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  mono: { fontFamily: 'monospace', fontSize: fontSize.md, color: COLORS.text },
} as const;

export const shadow = {
  sm: {
    shadowColor: '#1A2413',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  md: {
    shadowColor: '#1A2413',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 32,
    elevation: 5,
  },
  lg: {
    shadowColor: '#12210F',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.13,
    shadowRadius: 50,
    elevation: 10,
  },
  cta: {
    shadowColor: '#0B0F0C',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 22,
    elevation: 7,
  },
};
