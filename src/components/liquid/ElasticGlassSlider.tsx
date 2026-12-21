import React, { useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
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
  OpticalGlassSurface,
  RUBBER_SPRING,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface ElasticGlassSliderProps {
  value: number;
  onChange: (val: number) => void;
  label?: string;
  formatValue?: (val: number) => string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const BASE_W = 240;
const BASE_H = 50;

/**
 * 16. ElasticGlassSlider (volume.js)
 * Volume-conserving rubber-band overstretch horizontal scrub slider
 * (W = BASE_W + abs * 30, H = BASE_H - abs * 9.5) for portion/waste thresholds.
 */
export const ElasticGlassSlider: React.FC<ElasticGlassSliderProps> = ({
  value,
  onChange,
  label = 'Threshold',
  formatValue = (v) => `${Math.round(v * 100)}%`,
  disabled = false,
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(BASE_W);
  const clampedValue = clampValue(value, 0, 1);

  const overstretch = useSharedValue(0);
  const scrubProgress = useSharedValue(clampedValue);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: () => {
          safeHaptics.selection();
        },
        onPanResponderMove: (evt) => {
          const rawRatio = evt.nativeEvent.locationX / Math.max(measuredWidth, 1);
          const next = clampValue(rawRatio, 0, 1);
          scrubProgress.value = next;
          if (!reducedMotion) {
            if (rawRatio < 0) {
              overstretch.value = clampValue(Math.abs(rawRatio), 0, 1);
            } else if (rawRatio > 1) {
              overstretch.value = clampValue(rawRatio - 1, 0, 1);
            } else {
              overstretch.value = 0;
            }
          }
          onChange(next);
        },
        onPanResponderRelease: () => {
          overstretch.value = reducedMotion
            ? withTiming(0, { duration: 0 })
            : withSpring(0, RUBBER_SPRING);
        },
      }),
    [disabled, measuredWidth, reducedMotion, overstretch, scrubProgress, onChange],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - measuredWidth) > 0.5) setMeasuredWidth(w);
  };

  const elasticStyle = useAnimatedStyle(() => {
    const abs = overstretch.value;
    const wScale = (BASE_W + abs * 30) / BASE_W;
    const hScale = (BASE_H - abs * 9.5) / BASE_H;
    return {
      transform: [{ scaleX: wScale }, { scaleY: hScale }],
    };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(clampedValue * 100)}%`,
  }));

  return (
    <Animated.View style={[styles.wrap, elasticStyle, style]}>
      <OpticalGlassSurface borderRadius={25}>
        <View
          style={styles.track}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
          accessibilityRole="adjustable"
          accessibilityLabel={`${label}: ${formatValue(clampedValue)}`}
          accessibilityState={{ disabled }}
        >
          <Animated.View style={[styles.fill, fillStyle]} pointerEvents="none">
            <LinearGradient
              colors={[WARM_LIQUID_PALETTE.warmOrange, '#F59E0B']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          <View style={styles.labelsRow} pointerEvents="none">
            <Text style={[styles.label, isDark && { color: '#FFFFFF' }]}>{label}</Text>
            <Text style={[styles.valueText, isDark && { color: '#FF9E57' }]}>{formatValue(clampedValue)}</Text>
          </View>
        </View>
      </OpticalGlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    minHeight: 50,
  },
  track: {
    minHeight: 50,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.28,
  },
  labelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  valueText: {
    fontSize: 14,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.warmOrange,
    fontVariant: ['tabular-nums'],
  },
});

export default ElasticGlassSlider;
