import { Platform } from "react-native";

export const smartMessGlassTheme = {
  colors: {
    // Warm Liquid-Glass Canvas
    background: "#F7F4F0",
    backgroundMidnight: "#EFECE8",
    backgroundDeep: "#EFECE8",
    backgroundElevated: "#FFFFFF",

    // Warm Ambient Glow Palette
    ambientOrange: "#F26A21",
    ambientAmber: "#FF9E57",
    ambientPeach: "#FCD5BE",
    ambientViolet: "rgba(242, 106, 33, 0.16)",
    ambientPurple: "rgba(255, 158, 87, 0.14)",
    ambientMagenta: "rgba(252, 213, 190, 0.22)",
    ambientGold: "rgba(242, 106, 33, 0.10)",

    // Frosted Porcelain Liquid-Glass Surfaces
    porcelainUpper: "rgba(255, 255, 255, 0.44)",
    porcelainLower: "rgba(255, 255, 255, 0.68)",
    glassSurface: "rgba(255, 255, 255, 0.44)",
    glassSurfaceStrong: "rgba(255, 255, 255, 0.68)",
    glassSurfaceSubtle: "rgba(255, 255, 255, 0.34)",
    glassInput: "rgba(255, 255, 255, 0.58)",
    glassInputFocus: "rgba(255, 255, 255, 0.84)",

    // Snell Specular Rims & Warm Peach Inner Bevel
    snellRimStart: "rgba(255, 255, 255, 0.92)",
    snellRimEnd: "rgba(255, 255, 255, 0.18)",
    peachInnerBevel: "rgba(217, 119, 69, 0.18)",
    glassBorder: "rgba(255, 255, 255, 0.72)",
    glassBorderActive: "rgba(232, 83, 30, 0.42)",
    glassBorderSubtle: "rgba(26, 25, 24, 0.08)",
    glassRimTop: "rgba(255, 255, 255, 0.92)",
    glassRimLeft: "rgba(255, 255, 255, 0.72)",
    glassRimRight: "rgba(255, 255, 255, 0.28)",
    glassRimBottom: "rgba(217, 119, 69, 0.18)",

    // Warm Diffused Shadows
    shadowWarm: "#5C2818",
    purpleGlow: "rgba(92, 40, 24, 0.14)",
    purpleGlowStrong: "rgba(92, 40, 24, 0.22)",
    purpleShadow: "#5C2818",

    // Ink & Typography
    textPrimary: "#1A1918",
    textSecondary: "#6A6663",
    textMuted: "#6A6663",
    textLavender: "#1A1918",
    textLavenderBright: "#E8531E",

    // Primary & Secondary Action Tokens
    obsidian: "#242426",
    obsidianText: "#FFFFFF",
    pearlTop: "#FFFFFF",
    pearlBottom: "#F5F2EE",
    warmOrange: "#E8531E",
    emerald: "#15803D",
    vermilion: "#D13B1C",

    // Backwards-compatible Action Tokens
    goldPrimary: "#E8531E",
    goldLight: "#FF9E57",
    goldDark: "#C2410C",
    goldButtonText: "#FFFFFF",
    goldButtonBorder: "rgba(255, 255, 255, 0.24)",
    goldGlow: "rgba(92, 40, 24, 0.18)",

    // Secondary Action Button System (Glossy White-Pearl)
    buttonSecondaryBg: "#FFFFFF",
    buttonSecondaryBorder: "rgba(26, 25, 24, 0.10)",
    buttonSecondaryText: "#1A1918",

    // Semantic Status Colors
    cyanStatus: "#0369A1",
    cyanPillBg: "rgba(3, 105, 161, 0.12)",
    cyanPillBorder: "rgba(3, 105, 161, 0.28)",

    greenLive: "#15803D",
    greenPillBg: "rgba(21, 128, 61, 0.12)",
    greenPillBorder: "rgba(21, 128, 61, 0.30)",

    redDanger: "#D13B1C",
    redPillBg: "rgba(209, 59, 28, 0.12)",
    redPillBorder: "rgba(209, 59, 28, 0.30)",

    pinkSpecial: "#E8531E",
    goldPillBg: "rgba(232, 83, 30, 0.12)",
    goldPillBorder: "rgba(232, 83, 30, 0.30)",
  },
  typography: {
    fontFamily: Platform.select({ android: "sans-serif", ios: "System", default: "sans-serif" }),
    fontFamilyBold: Platform.select({ android: "sans-serif-medium", ios: "System", default: "sans-serif" }),
    fontFamilyMonospace: Platform.select({ android: "monospace", ios: "Courier", default: "monospace" }),
    tabularNums: {
      fontVariant: ["tabular-nums"] as ("tabular-nums")[],
    },
  },
  radius: {
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    xxl: 32,
    card: 32,
    pill: 9999,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.44)",
    borderRadius: 32,
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.92)",
    borderLeftColor: "rgba(255, 255, 255, 0.72)",
    borderRightColor: "rgba(255, 255, 255, 0.28)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  cardStrong: {
    backgroundColor: "rgba(255, 255, 255, 0.68)",
    borderRadius: 32,
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.92)",
    borderLeftColor: "rgba(255, 255, 255, 0.78)",
    borderRightColor: "rgba(255, 255, 255, 0.35)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 8,
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.58)",
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.92)",
    borderLeftColor: "rgba(255, 255, 255, 0.75)",
    borderRightColor: "rgba(255, 255, 255, 0.30)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    borderRadius: 18,
    color: "#1A1918",
    fontFamily: "sans-serif",
  },
  buttonPrimary: {
    backgroundColor: "#242426",
    borderRadius: 18,
    paddingVertical: 14,
    minHeight: 48,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderWidth: 1.2,
    borderTopColor: "rgba(255, 255, 255, 0.22)",
    borderLeftColor: "rgba(255, 255, 255, 0.14)",
    borderRightColor: "rgba(26, 25, 24, 0.25)",
    borderBottomColor: "rgba(26, 25, 24, 0.45)",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 5,
  },
  buttonPrimaryText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800" as const,
    letterSpacing: 0.2,
  },
  buttonSecondary: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: "rgba(26, 25, 24, 0.10)",
    paddingVertical: 14,
    minHeight: 48,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  buttonSecondaryText: {
    color: "#1A1918",
    fontSize: 13,
    fontWeight: "800" as const,
  },
};

export default smartMessGlassTheme;
