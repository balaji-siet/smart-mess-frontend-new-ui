import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  CompletionOrangeAshes,
  LIQUID_SPRING,
  OpticalGlassSurface,
  SNAPPY_SPRING,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidStepperPillProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * 8. LiquidStepperPill (cart.js)
 * 3-chamber pill (- count +) with directional cap kick (shiftX) on increment/decrement.
 */
export const LiquidStepperPill: React.FC<LiquidStepperPillProps> = ({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  style,
  accessibilityLabel = 'Quantity stepper',
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const shiftX = useSharedValue(0);
  const countScale = useSharedValue(1);

  const kick = (direction: -1 | 1) => {
    if (reducedMotion) return;
    shiftX.value = withSpring(direction * 6, SNAPPY_SPRING, () => {
      shiftX.value = withSpring(0, LIQUID_SPRING);
    });
    countScale.value = withSpring(1.14, SNAPPY_SPRING, () => {
      countScale.value = withSpring(1, LIQUID_SPRING);
    });
  };

  const handleDecrement = () => {
    const next = Math.max(min, value - step);
    if (next !== value) {
      safeHaptics.selection();
      kick(-1);
      onChange(next);
    }
  };

  const handleIncrement = () => {
    const next = Math.min(max, value + step);
    if (next !== value) {
      safeHaptics.selection();
      kick(1);
      onChange(next);
    }
  };

  const pillMotionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shiftX.value }],
  }));

  const countStyle = useAnimatedStyle(() => ({
    transform: [{ scale: countScale.value }],
  }));

  const canDec = value > min;
  const canInc = value < max;

  return (
    <Animated.View style={[pillMotionStyle, style]}>
      <CompletionOrangeAshes trigger={value} />
      <OpticalGlassSurface borderRadius={26}>
        <View
          style={styles.row}
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel}
        >
          <Pressable
            disabled={!canDec}
            onPress={handleDecrement}
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${label ?? 'count'}`}
            accessibilityState={{ disabled: !canDec }}
            style={[styles.capBtn, !canDec && styles.disabled]}
          >
            <Text style={[styles.capText, isDark && { color: '#FFFFFF' }]}>−</Text>
          </Pressable>

          <Animated.View style={[styles.centerChamber, countStyle]}>
            <Text style={[styles.countText, isDark && { color: '#FFFFFF' }]}>{value}</Text>
            {label ? <Text style={[styles.unitLabel, isDark && { color: '#E7E5E4' }]}>{label}</Text> : null}
          </Animated.View>

          <Pressable
            disabled={!canInc}
            onPress={handleIncrement}
            accessibilityRole="button"
            accessibilityLabel={`Increase ${label ?? 'count'}`}
            accessibilityState={{ disabled: !canInc }}
            style={[styles.capBtn, styles.incBtn, !canInc && styles.disabled]}
          >
            <Text style={[styles.capText, styles.incText]}>+</Text>
          </Pressable>
        </View>
      </OpticalGlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    minHeight: 54,
    gap: 4,
  },
  capBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incBtn: {
    backgroundColor: WARM_LIQUID_PALETTE.obsidian,
  },
  capText: {
    fontSize: 20,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  incText: {
    color: WARM_LIQUID_PALETTE.porcelain,
  },
  centerChamber: {
    minWidth: 52,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 17,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  unitLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
  disabled: {
    opacity: 0.35,
  },
});

export default LiquidStepperPill;
