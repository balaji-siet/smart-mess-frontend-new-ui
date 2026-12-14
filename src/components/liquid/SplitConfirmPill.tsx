import React, { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import {
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface SplitConfirmPillProps {
  label?: string;
  cancelLabel?: string;
  confirmLabel?: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  onCancel?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * 4. SplitConfirmPill (split.js)
 * Single pill splitting horizontally (smin fission) into Cancel | Confirm,
 * then fusing into ✓ Confirmed.
 */
export const SplitConfirmPill: React.FC<SplitConfirmPillProps> = ({
  label = 'Confirm Action',
  cancelLabel = 'Cancel',
  confirmLabel = 'Confirm',
  confirmedLabel = '✓ Confirmed',
  onConfirm,
  onCancel,
  disabled = false,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'idle' | 'split' | 'confirmed'>('idle');
  const splitProgress = useSharedValue(0);

  const animatePhase = (nextPhase: 'idle' | 'split' | 'confirmed') => {
    setPhase(nextPhase);
    const target = nextPhase === 'split' ? 1 : 0;
    splitProgress.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  };

  const leftOrbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -splitProgress.value * 4 }],
  }));

  const rightOrbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: splitProgress.value * 4 }],
  }));

  if (phase === 'split') {
    return (
      <View style={[styles.splitRow, style]}>
        <Animated.View style={[styles.splitHalf, leftOrbStyle]}>
          <OpticalGlassSurface borderRadius={24}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              onPress={() => {
                safeHaptics.selection();
                animatePhase('idle');
                onCancel?.();
              }}
              style={styles.splitBtn}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
          </OpticalGlassSurface>
        </Animated.View>

        <Animated.View style={[styles.splitHalf, rightOrbStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            onPress={() => {
              safeHaptics.notificationSuccess();
              animatePhase('confirmed');
              onConfirm();
            }}
            style={[styles.splitBtn, styles.confirmBtn]}
          >
            <Text style={styles.confirmText}>{confirmLabel}</Text>
          </Pressable>
        </Animated.View>
      </View>
    );
  }

  const isConfirmed = phase === 'confirmed';

  return (
    <Pressable
      disabled={disabled || isConfirmed}
      accessibilityRole="button"
      accessibilityLabel={isConfirmed ? confirmedLabel : label}
      accessibilityState={{ disabled }}
      onPress={() => {
        safeHaptics.impactLight();
        animatePhase('split');
      }}
      style={[
        styles.singlePill,
        isConfirmed ? styles.confirmedPill : styles.idlePill,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={styles.singlePillText}>
        {isConfirmed ? confirmedLabel : label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  singlePill: {
    minHeight: 50,
    minWidth: 160,
    borderRadius: 25,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 4,
  },
  idlePill: {
    backgroundColor: WARM_LIQUID_PALETTE.obsidian,
  },
  confirmedPill: {
    backgroundColor: WARM_LIQUID_PALETTE.emerald,
  },
  singlePillText: {
    color: WARM_LIQUID_PALETTE.porcelain,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
  },
  splitHalf: {
    flex: 1,
  },
  splitBtn: {
    minHeight: 48,
    minWidth: 96,
    borderRadius: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  cancelText: {
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmText: {
    color: WARM_LIQUID_PALETTE.porcelain,
    fontSize: 14,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.5,
  },
});

export default SplitConfirmPill;
