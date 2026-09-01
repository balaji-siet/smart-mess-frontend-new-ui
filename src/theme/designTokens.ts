/**
 * SMART MESS — KINETIC ZERO DESIGN SYSTEM
 * Approved Stitch Design Tokens
 */

export const colors = {
  // Slate / Dark Palette
  primarySlate: '#5D666C',
  alternateSlate: '#626B70',
  deepDark: '#272E37',
  deepestDark: '#1E252B',
  darkCard: '#323B44',
  darkSurface: '#3A444E',
  darkInput: '#343E48',
  
  // Light Surfaces
  lightSurface: '#EDF0F1',
  pureSurface: '#F7F8F6',
  cardWhite: '#FFFFFF',
  inputBackground: '#F0F2F3',
  inputBorder: '#E2E6E8',

  // Kinetic Accent
  accentYellow: '#F1FF00',
  accentYellowDim: 'rgba(241, 255, 0, 0.18)',
  accentYellowHover: '#E0EE00',

  // Text Hierarchy
  primaryDarkText: '#1E252B',
  secondaryDarkText: '#5A646B',
  textOnDark: '#F5F6F3',
  textOnDarkMuted: '#949CA1',
  textOnDarkSubtle: '#7E888E',

  // System & Status
  success: '#22C55E',
  successBg: 'rgba(34, 197, 94, 0.15)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.15)',
  error: '#E05D52',
  errorBg: 'rgba(224, 93, 82, 0.15)',
  info: '#0EA5E9',
  infoBg: 'rgba(14, 165, 233, 0.15)',

  // Borders
  subtleBorderDark: 'rgba(255, 255, 255, 0.10)',
  subtleBorderLight: 'rgba(30, 37, 43, 0.08)',
};

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 36,
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  input: 20,
  button: 20,
  smallCard: 22,
  card: 28,
  pill: 999,
};

export const typography = {
  hero: 36,
  pageTitle: 32,
  sectionTitle: 22,
  metric: 36,
  cardTitle: 18,
  body: 15,
  caption: 12,
  micro: 10,
};

export const shadows = {
  subtle: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 6,
  },
  glowYellow: {
    shadowColor: '#F1FF00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
};

export default {
  colors,
  spacing,
  radius,
  typography,
  shadows,
};
