import React, { useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  clampValue,
  LIQUID_SPRING,
  OpticalGlassSurface,
  RisingOrangeEmbers,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export type DownloadStatus = 'idle' | 'downloading' | 'saved' | 'error';

export interface LiquidDownloadPillProps {
  label?: string;
  savedLabel?: string;
  progress?: number;
  status?: DownloadStatus;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * 10. LiquidDownloadPill (download.js)
 * Circular droplet condensation progress ring morphing into ✓ Saved for CSV exports.
 */
export const LiquidDownloadPill: React.FC<LiquidDownloadPillProps> = ({
  label = 'Export CSV',
  savedLabel = '✓ Saved',
  progress = 0,
  status = 'idle',
  onPress,
  disabled = false,
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const isSaved = status === 'saved';
  const isDownloading = status === 'downloading';

  const savedMorph = useSharedValue(isSaved ? 1 : 0);
  const dropletScale = useSharedValue(0);

  useEffect(() => {
    const targetSaved = isSaved ? 1 : 0;
    savedMorph.value = reducedMotion
      ? withTiming(targetSaved, { duration: 0 })
      : withSpring(targetSaved, LIQUID_SPRING);
    if (isSaved) {
      safeHaptics.notificationSuccess();
    }
  }, [isSaved, reducedMotion, savedMorph]);

  useEffect(() => {
    const clamped = clampValue(progress, 0, 1);
    dropletScale.value = reducedMotion
      ? withTiming(clamped, { duration: 0 })
      : withSpring(clamped, LIQUID_SPRING);
  }, [progress, reducedMotion, dropletScale]);

  const pillBgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      savedMorph.value,
      [0, 1],
      [WARM_LIQUID_PALETTE.glassCore, WARM_LIQUID_PALETTE.warmOrange],
    ),
  }));

  const savedGradientStyle = useAnimatedStyle(() => ({
    opacity: savedMorph.value,
  }));

  const dropletStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.45 + dropletScale.value * 0.55 }],
    opacity: isDownloading ? 1 : 0.35,
  }));

  const pct = Math.round(clampValue(progress, 0, 1) * 100);

  return (
    <OpticalGlassSurface borderRadius={26} style={style}>
      <RisingOrangeEmbers active={status === 'downloading'} count={4} />
      <Pressable
        disabled={disabled || isDownloading}
        onPress={() => {
          safeHaptics.impactLight();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? savedLabel : label}
        accessibilityState={{ disabled, busy: isDownloading }}
      >
        <Animated.View style={[styles.pill, pillBgStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, savedGradientStyle]} pointerEvents="none">
            <LinearGradient
              colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          {!isSaved && (
            <View style={styles.ring}>
              <Animated.View style={[styles.droplet, dropletStyle]} />
            </View>
          )}
          <Text style={[styles.text, isDark && { color: '#FFFFFF' }, isSaved && styles.savedText]}>
            {isSaved
              ? savedLabel
              : isDownloading
                ? `${pct}%`
                : status === 'error'
                  ? 'Retry Export'
                  : label}
          </Text>
        </Animated.View>
      </Pressable>
    </OpticalGlassSurface>
  );
};

const styles = StyleSheet.create({
  pill: {
    minHeight: 50,
    minWidth: 140,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ring: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: WARM_LIQUID_PALETTE.warmOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  droplet: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
  },
  text: {
    fontSize: 14,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  savedText: {
    color: '#FFFFFF',
  },
});

export default LiquidDownloadPill;
