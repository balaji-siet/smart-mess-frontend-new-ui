import React, { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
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
  CompletionOrangeAshes,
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
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'idle' | 'split' | 'confirmed'>('idle');
  const [ashTrigger, setAshTrigger] = useState(0);
  const splitProgress = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const pressScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));
  const handlePressIn = () => {
    if (reducedMotion || disabled) return;
    pressScale.value = withSpring(0.97, { damping: 20, stiffness: 400, mass: 0.5 });
  };
  const handlePressOut = () => {
    if (reducedMotion) return;
    pressScale.value = withSpring(1, { damping: 20, stiffness: 400, mass: 0.5 });
  };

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
        {Boolean(cancelLabel) && (
          <Animated.View style={[styles.splitHalf, leftOrbStyle]}>
            <OpticalGlassSurface borderRadius={24}>
              <Pressable
                unstable_pressDelay={0}
                accessibilityRole="button"
                accessibilityLabel={cancelLabel}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={() => {
                  safeHaptics.selection();
                  animatePhase('idle');
                  onCancel?.();
                }}
                style={styles.splitBtn}
              >
                <Text
                  style={[styles.cancelText, { color: isDark ? '#FF9E57' : '#D94514' }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {cancelLabel}
                </Text>
              </Pressable>
            </OpticalGlassSurface>
          </Animated.View>
        )}

        <Animated.View style={[styles.splitHalf, Boolean(cancelLabel) && rightOrbStyle]}>
          <Pressable
            unstable_pressDelay={0}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onPress={() => {
              safeHaptics.notificationSuccess();
              animatePhase('confirmed');
              setAshTrigger((c) => c + 1);
              onConfirm();
            }}
            style={[styles.splitBtn, styles.confirmBtn]}
          >
            <LinearGradient
              colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.confirmText} numberOfLines={1} ellipsizeMode="tail">
              {confirmLabel}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    );
  }

  const isConfirmed = phase === 'confirmed';

  return (
    <Animated.View style={[style, pressScaleStyle]}>
      <CompletionOrangeAshes trigger={ashTrigger} />
      <Pressable
        unstable_pressDelay={0}
        disabled={disabled || isConfirmed}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
      accessibilityRole="button"
      accessibilityLabel={isConfirmed ? confirmedLabel : label}
      accessibilityState={{ disabled }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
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
      <LinearGradient
        colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.singlePillText} numberOfLines={1} ellipsizeMode="tail">
        {isConfirmed ? confirmedLabel : label}
      </Text>
      </Pressable>
    </Animated.View>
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
    overflow: 'hidden',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 4,
  },
  idlePill: {
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
  },
  confirmedPill: {
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
  },
  singlePillText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    width: '100%',
  },
  splitHalf: {
    flex: 1,
    minWidth: 0,
  },
  splitBtn: {
    minHeight: 48,
    width: '100%',
    borderRadius: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    overflow: 'hidden',
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  cancelText: {
    color: '#D94514',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
});

export default SplitConfirmPill;
