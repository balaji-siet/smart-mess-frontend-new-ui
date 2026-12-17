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
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  LIQUID_SPRING,
  OpticalGlassSurface,
  SNAPPY_SPRING,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface EclipseModeSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * 18. EclipseModeSwitch (mode.js)
 * Velocity-stretched crystal switch with rotating celestial icon.
 */
export const EclipseModeSwitch: React.FC<EclipseModeSwitchProps> = ({
  value,
  onValueChange,
  label,
  style,
  accessibilityLabel = 'Toggle display mode',
}) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const stretch = useSharedValue(1);

  useEffect(() => {
    const target = value ? 1 : 0;
    if (reducedMotion) {
      progress.value = withTiming(target, { duration: 0 });
      stretch.value = 1;
    } else {
      progress.value = withSpring(target, LIQUID_SPRING);
      stretch.value = withSpring(1.24, SNAPPY_SPRING, () => {
        stretch.value = withSpring(1, LIQUID_SPRING);
      });
    }
  }, [value, reducedMotion, progress, stretch]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [WARM_LIQUID_PALETTE.smokedGlass, WARM_LIQUID_PALETTE.obsidian],
    ),
  }));

  const knobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * 36 },
      { scaleX: stretch.value },
      { rotate: `${progress.value * 180}deg` },
    ],
  }));

  return (
    <Pressable
      onPress={() => {
        safeHaptics.selection();
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={label ?? accessibilityLabel}
      accessibilityState={{ checked: value }}
      style={[styles.touchRow, style]}
    >
      {label ? <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text> : null}
      <OpticalGlassSurface borderRadius={26} style={value ? styles.glowWrap : undefined}>
        <Animated.View style={[styles.track, trackStyle]}>
          <Animated.View style={[styles.knob, knobStyle]}>
            <Text style={styles.celestialIcon}>{value ? '☾' : '☀'}</Text>
          </Animated.View>
        </Animated.View>
      </OpticalGlassSurface>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  touchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  track: {
    width: 88,
    height: 48,
    borderRadius: 24,
    padding: 4,
    justifyContent: 'center',
  },
  knob: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: WARM_LIQUID_PALETTE.porcelain,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  celestialIcon: {
    fontSize: 16,
    color: WARM_LIQUID_PALETTE.warmOrange,
    fontWeight: '800',
  },
  glowWrap: {
    shadowColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 6,
  },
});

export default EclipseModeSwitch;
