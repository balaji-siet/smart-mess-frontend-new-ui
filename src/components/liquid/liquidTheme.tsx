import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, ViewStyle, StyleProp, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../context/ThemeContext';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * Warm Liquid-Glass palette & optical constants for SMART MESS (IOR 1.50).
 */
export const WARM_LIQUID_PALETTE = {
  porcelain: '#F7F4F0',
  obsidian: '#E8531E',
  warmOrange: '#E8531E',
  ambientOrangeGradient: ['#D94514', '#E8531E', '#F26A21', '#FF9E57'] as const,
  emberColors: ['#D94514', '#E8531E', '#F26A21', '#FF9E57', '#FCD5BE'] as const,
  apricotGlow: 'rgba(232, 83, 30, 0.18)',
  warmOrangeSoft: 'rgba(232, 83, 30, 0.16)',
  warmOrangeGlow: 'rgba(242, 106, 33, 0.28)',
  vermilion: '#D13B1C',
  vermilionSoft: 'rgba(209, 59, 28, 0.12)',
  vermilionGlow: 'rgba(209, 59, 28, 0.24)',
  inkPrimary: '#1A1918',
  inkSecondary: '#6A6663',
  inkHeadingDark: '#F26A21',
  inkLabelDark: '#FF9E57',
  inkPrimaryDark: '#FFFFFF',
  inkSecondaryDark: '#D6D3D1',
  glassCore: 'rgba(255, 255, 255, 0.44)',
  glassCoreStrong: 'rgba(255, 255, 255, 0.68)',
  glassMuted: 'rgba(255, 255, 255, 0.56)',
  smokedGlass: 'rgba(255, 255, 255, 0.72)',
  smokedGlassBorder: 'rgba(255, 255, 255, 0.85)',
  smokedGlassDark: 'rgba(16, 14, 13, 0.78)',
  smokedGlassBorderDark: 'rgba(255, 255, 255, 0.16)',
  rimTopLeft: 'rgba(255, 255, 255, 0.92)',
  rimBottomRight: 'rgba(255, 255, 255, 0.18)',
  innerTopHighlight: 'rgba(255, 255, 255, 0.72)',
  snellRimTopLeft: 'rgba(255, 255, 255, 0.92)',
  snellRimBottomRight: 'rgba(255, 255, 255, 0.18)',
  meniscusSheen: 'rgba(255, 255, 255, 0.72)',
  prismWarm: 'rgba(217, 119, 69, 0.18)',
  prismCool: 'rgba(185, 225, 255, 0.16)',
  shadowWarm: '#5C2818',
} as const;

export const LIQUID_SPRING = {
  damping: 18,
  stiffness: 260,
  mass: 0.8,
} as const;

export const SNAPPY_SPRING = {
  damping: 20,
  stiffness: 300,
  mass: 0.75,
} as const;

export const RUBBER_SPRING = {
  damping: 13,
  stiffness: 180,
  mass: 0.9,
} as const;

export function clampValue(val: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(val, min), max);
}

/**
 * Polynomial smooth-minimum (smin) for organic metaball blending.
 */
export function smin(a: number, b: number, k = 16): number {
  'worklet';
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export interface OpticalGlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  intensity?: number;
  tone?: 'porcelain' | 'obsidian' | 'orange' | 'vermilion';
}

/**
 * Ray-Traced Optical Glass Slab (IOR 1.50) with 1.5px Snell specular rim,
 * frosted-porcelain volume, and warm apricot inner bottom refraction.
 */
export const OpticalGlassSurface: React.FC<OpticalGlassSurfaceProps> = ({
  children,
  style,
  borderRadius = 28,
  intensity,
  tone = 'porcelain',
}) => {
  const { isDark } = useTheme();

  const coreBg =
    tone === 'obsidian'
      ? 'rgba(232, 83, 30, 0.92)'
      : tone === 'orange'
        ? 'rgba(232, 83, 30, 0.16)'
        : tone === 'vermilion'
          ? 'rgba(209, 59, 28, 0.14)'
          : isDark
            ? 'rgba(16, 14, 13, 0.64)'
            : 'rgba(255, 255, 255, 0.44)';

  const outerBorderStyle = useMemo<ViewStyle>(
    () =>
      isDark
        ? {
            backgroundColor: coreBg,
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.34)',
            borderLeftColor: 'rgba(255, 255, 255, 0.34)',
            borderRightColor: 'rgba(255, 158, 87, 0.22)',
            borderBottomColor: 'rgba(255, 158, 87, 0.22)',
          }
        : {
            backgroundColor: coreBg,
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.96)',
            borderLeftColor: 'rgba(255, 255, 255, 0.96)',
            borderRightColor: 'rgba(255, 255, 255, 0.42)',
            borderBottomColor: 'rgba(255, 255, 255, 0.42)',
          },
    [isDark, coreBg]
  );

  const radiusStyle = useMemo<ViewStyle>(() => ({ borderRadius }), [borderRadius]);

  const snellColors = useMemo<readonly [string, string, string]>(
    () =>
      isDark
        ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 158, 87, 0.10)']
        : ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0.04)', 'rgba(242, 106, 33, 0.10)'],
    [isDark]
  );

  return (
    <View style={[styles.outerWrap, radiusStyle, outerBorderStyle, style]}>
      {/* Single Optical Sheen (diagonal specular glint + faint chromatic prism edge whisper) */}
      <LinearGradient
        colors={snellColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />
      <View style={[styles.content, { backgroundColor: 'transparent', borderWidth: 0 }]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    overflow: 'hidden',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: Platform.OS === 'android' ? 0 : 0.12,
    shadowRadius: 24,
    elevation: 0,
  },
  innerCore: {
    flex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  topMeniscus: {
    position: 'absolute',
    top: 1,
    left: 16,
    right: 16,
    height: 1.5,
    borderRadius: 1,
    zIndex: 1,
  },
  bottomMeniscus: {
    position: 'absolute',
    bottom: 1,
    left: 20,
    right: 20,
    height: 1.5,
    borderRadius: 1,
    zIndex: 1,
  },
  embersOverlay: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    zIndex: 1,
  },
  emberParticle: {
    position: 'absolute',
    bottom: -4,
  },
});

interface EmberConfig {
  id: number;
  leftPct: number;
  width: number;
  height: number;
  color: string;
  duration: number;
  delay: number;
  swayAmp: number;
  riseHeight: number;
  phase: number;
  tiltDeg: number;
}

const EMBER_PRESETS: EmberConfig[] = [
  { id: 0, leftPct: 6, width: 2.5, height: 4.4, color: '#D94514', duration: 3200, delay: 0, swayAmp: 5, riseHeight: 68, phase: 0.2, tiltDeg: 18 },
  { id: 1, leftPct: 14, width: 2.2, height: 3.4, color: '#FF9E57', duration: 2800, delay: 450, swayAmp: -4.5, riseHeight: 74, phase: 1.1, tiltDeg: -22 },
  { id: 2, leftPct: 21, width: 3.0, height: 4.6, color: '#F26A21', duration: 3500, delay: 900, swayAmp: 6, riseHeight: 62, phase: 2.0, tiltDeg: 24 },
  { id: 3, leftPct: 28, width: 2.4, height: 3.6, color: '#FCD5BE', duration: 2600, delay: 250, swayAmp: -5, riseHeight: 72, phase: 0.7, tiltDeg: -16 },
  { id: 4, leftPct: 35, width: 2.8, height: 4.2, color: '#E8531E', duration: 3100, delay: 700, swayAmp: 4.5, riseHeight: 66, phase: 1.6, tiltDeg: 20 },
  { id: 5, leftPct: 42, width: 2.3, height: 3.8, color: '#FF9E57', duration: 3400, delay: 1100, swayAmp: -5.5, riseHeight: 78, phase: 2.4, tiltDeg: -18 },
  { id: 6, leftPct: 49, width: 3.2, height: 4.8, color: '#D94514', duration: 2900, delay: 150, swayAmp: 5.2, riseHeight: 64, phase: 0.5, tiltDeg: 22 },
  { id: 7, leftPct: 56, width: 2.1, height: 3.3, color: '#FCD5BE', duration: 3600, delay: 600, swayAmp: -4.2, riseHeight: 82, phase: 1.9, tiltDeg: -20 },
  { id: 8, leftPct: 63, width: 2.7, height: 4.1, color: '#F26A21', duration: 3000, delay: 1300, swayAmp: 4.8, riseHeight: 70, phase: 2.8, tiltDeg: 15 },
  { id: 9, leftPct: 70, width: 2.4, height: 3.7, color: '#E8531E', duration: 2700, delay: 350, swayAmp: -5.8, riseHeight: 76, phase: 0.9, tiltDeg: -24 },
  { id: 10, leftPct: 77, width: 2.9, height: 4.5, color: '#FF9E57', duration: 3300, delay: 800, swayAmp: 5.4, riseHeight: 68, phase: 1.4, tiltDeg: 19 },
  { id: 11, leftPct: 83, width: 2.2, height: 3.5, color: '#D94514', duration: 3150, delay: 500, swayAmp: -4.6, riseHeight: 74, phase: 2.2, tiltDeg: -17 },
  { id: 12, leftPct: 89, width: 2.6, height: 4.0, color: '#FCD5BE', duration: 2950, delay: 1050, swayAmp: 4.4, riseHeight: 65, phase: 0.4, tiltDeg: 21 },
  { id: 13, leftPct: 94, width: 2.4, height: 3.6, color: '#F26A21', duration: 3450, delay: 200, swayAmp: -5.1, riseHeight: 72, phase: 1.7, tiltDeg: -19 },
  { id: 14, leftPct: 10, width: 2.5, height: 3.9, color: '#E8531E', duration: 3800, delay: 1400, swayAmp: 4.0, riseHeight: 84, phase: 2.6, tiltDeg: 14 },
  { id: 15, leftPct: 60, width: 2.3, height: 3.5, color: '#FF9E57', duration: 3700, delay: 950, swayAmp: -4.0, riseHeight: 80, phase: 1.2, tiltDeg: -15 },
];

const EmberParticle: React.FC<{ config: EmberConfig; active: boolean }> = ({ config }) => {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.emberParticle,
        {
          left: `${config.leftPct}%`,
          bottom: Math.round(config.riseHeight * 0.35),
          width: config.width,
          height: config.height,
          borderRadius: config.width * 0.45,
          backgroundColor: config.color,
          opacity: 0.55,
          transform: [{ rotate: `${Math.round(config.tiltDeg * 0.4)}deg` }],
        },
      ]}
    />
  );
};

/**
 * Shared 60fps RisingOrangeEmbers Reanimated worklet helper.
 * Capped to 6 lightweight UI-thread Reanimated sprites (transform + opacity only).
 * Respects useReducedMotion().
 */
export const RisingOrangeEmbers: React.FC<{ active?: boolean; count?: number }> = ({
  active = true,
  count = 6,
}) => {
  const reducedMotion = useReducedMotion();
  if (reducedMotion || !active) return null;

  const cappedCount = Math.min(Math.max(count, 0), 6);
  const embers = EMBER_PRESETS.slice(0, Math.min(cappedCount, EMBER_PRESETS.length));
  return (
    <View style={styles.embersOverlay} pointerEvents="none">
      {embers.map((cfg) => (
        <EmberParticle key={cfg.id} config={cfg} active={active} />
      ))}
    </View>
  );
};

interface AshPreset {
  id: number;
  leftPct: number;
  width: number;
  height: number;
  color: string;
  duration: number;
  delay: number;
  swayAmp: number;
  riseHeight: number;
  tiltDeg: number;
}

const COMPLETION_ASH_PRESETS: AshPreset[] = [
  { id: 0, leftPct: 12, width: 3.0, height: 4.5, color: '#D94514', duration: 780, delay: 0, swayAmp: 6, riseHeight: 34, tiltDeg: 18 },
  { id: 1, leftPct: 24, width: 2.4, height: 3.6, color: '#FF9E57', duration: 720, delay: 40, swayAmp: -5, riseHeight: 38, tiltDeg: -22 },
  { id: 2, leftPct: 36, width: 3.2, height: 4.8, color: '#F26A21', duration: 840, delay: 80, swayAmp: 7, riseHeight: 32, tiltDeg: 24 },
  { id: 3, leftPct: 48, width: 2.6, height: 3.8, color: '#FCD5BE', duration: 700, delay: 20, swayAmp: -6, riseHeight: 40, tiltDeg: -16 },
  { id: 4, leftPct: 60, width: 2.8, height: 4.2, color: '#E8531E', duration: 800, delay: 60, swayAmp: 5, riseHeight: 36, tiltDeg: 20 },
  { id: 5, leftPct: 72, width: 2.5, height: 3.8, color: '#FF9E57', duration: 760, delay: 100, swayAmp: -5.5, riseHeight: 42, tiltDeg: -18 },
  { id: 6, leftPct: 84, width: 3.0, height: 4.4, color: '#D94514', duration: 820, delay: 30, swayAmp: 6.5, riseHeight: 34, tiltDeg: 22 },
  { id: 7, leftPct: 90, width: 2.3, height: 3.5, color: '#FCD5BE', duration: 740, delay: 70, swayAmp: -4.5, riseHeight: 38, tiltDeg: -20 },
];

const CompletionAshParticle: React.FC<{ config: AshPreset; trigger: number }> = ({
  config,
  trigger,
}) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (trigger <= 0) {
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      config.delay,
      withTiming(1, {
        duration: config.duration,
        easing: Easing.out(Easing.quad),
      }),
    );
  }, [trigger, config.delay, config.duration, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (p <= 0 || p >= 1) {
      return { opacity: 0 };
    }
    const translateY = -p * config.riseHeight;
    const translateX = Math.sin(p * Math.PI * 2.2) * config.swayAmp;
    const rotate = `${Math.sin(p * Math.PI * 2) * config.tiltDeg}deg`;
    const opacity =
      p < 0.16
        ? (p / 0.16) * 0.92
        : p > 0.65
          ? ((1 - p) / 0.35) * 0.92
          : 0.92;
    const scale = 0.75 + Math.sin(p * Math.PI) * 0.35;

    return {
      opacity,
      transform: [{ translateY }, { translateX }, { rotate }, { scale }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          bottom: 0,
          left: `${config.leftPct}%`,
          width: config.width,
          height: config.height,
          borderRadius: config.width * 0.45,
          backgroundColor: config.color,
        },
        animatedStyle,
      ]}
    />
  );
};

/**
 * Lightweight 60fps UI-thread Reanimated completion emitter.
 * Emits delicate warm orange ambient ashes drifting softly upward above the panel.
 * Respects useReducedMotion().
 */
export const CompletionOrangeAshes: React.FC<{ trigger: number }> = ({ trigger }) => {
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (reducedMotion || trigger <= 0) {
      setActive(false);
      return;
    }
    setActive(true);
    const timer = setTimeout(() => {
      setActive(false);
    }, 650);
    return () => clearTimeout(timer);
  }, [trigger, reducedMotion]);

  if (reducedMotion || trigger <= 0 || !active) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -14,
        left: 0,
        right: 0,
        height: 24,
        overflow: 'visible',
        zIndex: 20,
      }}
    >
      {COMPLETION_ASH_PRESETS.map((cfg) => (
        <CompletionAshParticle key={cfg.id} config={cfg} trigger={trigger} />
      ))}
    </View>
  );
};
