import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';

export interface GlassPanelProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
  intensity?: number;
}

/**
 * GlassPanel: Static frosted-porcelain liquid-glass container for sections and widgets.
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  style,
  strong = false,
  intensity,
}) => {
  const blurIntensity =
    intensity !== undefined
      ? intensity
      : Platform.OS === 'android'
        ? strong
          ? 50
          : 36
        : strong
          ? 60
          : 42;

  return (
    <View style={[styles.base, strong ? styles.strongBase : styles.normalBase, style]}>
      {/* 1. Native Light Blur */}
      <BlurView intensity={blurIntensity} tint="light" style={StyleSheet.absoluteFill} />

      {/* 2. Translucent Frosted-Porcelain Core */}
      <View
        style={[StyleSheet.absoluteFill, strong ? styles.strongTint : styles.normalTint]}
        pointerEvents="none"
      />

      {/* 3. Inner Top Highlight + Warm Peach Bottom Refraction */}
      <LinearGradient
        colors={[
          'rgba(255, 255, 255, 0.55)',
          'rgba(255, 255, 255, 0.06)',
          'rgba(217, 119, 69, 0.18)',
        ]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* 4. 1.5px Snell Specular Rim */}
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.92)', 'rgba(255, 255, 255, 0.18)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.snellRim}
        pointerEvents="none"
      />

      {/* 5. Warm Peach Bottom Inner Bevel */}
      <View style={styles.bottomBevel} pointerEvents="none" />

      {/* 6. Panel Content */}
      <View style={styles.contentWrap}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: smartMessGlassTheme.radius.card,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
    zIndex: 10,
  },
  normalBase: {},
  strongBase: {
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 28,
    elevation: 8,
  },
  normalTint: {
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
  },
  strongTint: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  snellRim: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.16,
  },
  bottomBevel: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: 1.5,
    backgroundColor: 'rgba(217, 119, 69, 0.18)',
  },
  contentWrap: {
    width: '100%',
  },
});

export default GlassPanel;
