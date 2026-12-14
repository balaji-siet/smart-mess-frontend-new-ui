import React from 'react';
import { StyleSheet, View, ViewStyle, StyleProp, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Warm Liquid-Glass palette & optical constants for SMART MESS (IOR 1.50).
 */
export const WARM_LIQUID_PALETTE = {
  porcelain: '#FDFBF9',
  obsidian: '#242426',
  warmOrange: '#E8531E',
  apricotGlow: 'rgba(217, 119, 69, 0.18)',
  emerald: '#15803D',
  emeraldSoft: 'rgba(21, 128, 61, 0.16)',
  emeraldGlow: 'rgba(21, 128, 61, 0.28)',
  vermilion: '#D13B1C',
  vermilionSoft: 'rgba(209, 59, 28, 0.16)',
  vermilionGlow: 'rgba(209, 59, 28, 0.28)',
  inkPrimary: '#1A1918',
  inkSecondary: '#6A6663',
  glassCore: 'rgba(253, 251, 249, 0.72)',
  glassCoreStrong: 'rgba(253, 251, 249, 0.88)',
  glassMuted: 'rgba(253, 251, 249, 0.52)',
  smokedGlass: 'rgba(36, 36, 38, 0.08)',
  smokedGlassBorder: 'rgba(36, 36, 38, 0.14)',
  rimTopLeft: 'rgba(255, 255, 255, 0.92)',
  rimBottomRight: 'rgba(255, 255, 255, 0.18)',
  innerTopHighlight: 'rgba(255, 255, 255, 0.90)',
  shadowWarm: '#5C2818',
} as const;

export const LIQUID_SPRING = {
  damping: 16,
  stiffness: 210,
  mass: 0.85,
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
  tone?: 'porcelain' | 'obsidian' | 'emerald' | 'vermilion';
}

/**
 * Ray-Traced Optical Glass Slab (IOR 1.50) with 1.5px Snell specular rim,
 * frosted-porcelain volume, and warm apricot inner bottom refraction.
 */
export const OpticalGlassSurface: React.FC<OpticalGlassSurfaceProps> = ({
  children,
  style,
  borderRadius = 24,
  intensity = Platform.OS === 'android' ? 28 : 40,
  tone = 'porcelain',
}) => {
  const coreBg =
    tone === 'obsidian'
      ? 'rgba(36, 36, 38, 0.92)'
      : tone === 'emerald'
        ? 'rgba(21, 128, 61, 0.14)'
        : tone === 'vermilion'
          ? 'rgba(209, 59, 28, 0.14)'
          : WARM_LIQUID_PALETTE.glassCore;

  const rimColors: [string, string] =
    tone === 'obsidian'
      ? ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0.08)']
      : [WARM_LIQUID_PALETTE.rimTopLeft, WARM_LIQUID_PALETTE.rimBottomRight];

  return (
    <View style={[styles.outerWrap, { borderRadius }, style]}>
      <BlurView
        intensity={intensity}
        tint={tone === 'obsidian' ? 'dark' : 'light'}
        style={[StyleSheet.absoluteFill, { borderRadius }]}
      />
      <LinearGradient
        colors={rimColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius, padding: 1.5 }]}
        pointerEvents="none"
      >
        <View
          style={[
            styles.innerCore,
            {
              borderRadius: Math.max(borderRadius - 1.5, 4),
              backgroundColor: coreBg,
            },
          ]}
        />
      </LinearGradient>
      {tone === 'porcelain' && (
        <LinearGradient
          colors={[
            WARM_LIQUID_PALETTE.innerTopHighlight,
            'rgba(253, 251, 249, 0.0)',
            WARM_LIQUID_PALETTE.apricotGlow,
          ]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius, opacity: 0.55 }]}
          pointerEvents="none"
        />
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    overflow: 'hidden',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  innerCore: {
    flex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
  },
});
