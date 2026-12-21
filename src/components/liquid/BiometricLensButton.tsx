import React, { useEffect, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import { CompletionOrangeAshes, LIQUID_SPRING, WARM_LIQUID_PALETTE } from './liquidTheme';

export interface BiometricLensButtonProps {
  onAuthenticate: () => Promise<boolean | void> | boolean | void;
  unlocked?: boolean;
  loading?: boolean;
  label?: string;
  unlockedLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * 3. BiometricLensButton (biometric.js)
 * Square biometric scan frame with vertical laser sweep morphing into a ✓ Unlocked pill.
 */
export const BiometricLensButton: React.FC<BiometricLensButtonProps> = ({
  onAuthenticate,
  unlocked: controlledUnlocked,
  loading = false,
  label = 'Scan',
  unlockedLabel = '✓ Unlocked',
  disabled = false,
  style,
  accessibilityLabel = 'Biometric authentication',
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [internalUnlocked, setInternalUnlocked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [ashTrigger, setAshTrigger] = useState(0);

  const isUnlocked = controlledUnlocked ?? internalUnlocked;
  const isScanning = loading || scanning;

  const morphProgress = useSharedValue(isUnlocked ? 1 : 0);
  const laserY = useSharedValue(0);

  useEffect(() => {
    const target = isUnlocked ? 1 : 0;
    morphProgress.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [isUnlocked, reducedMotion, morphProgress]);

  useEffect(() => {
    if (isScanning && !isUnlocked && !reducedMotion) {
      laserY.value = 0;
      laserY.value = withRepeat(
        withTiming(1, { duration: 950, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
    } else {
      laserY.value = withTiming(0, { duration: 150 });
    }
  }, [isScanning, isUnlocked, reducedMotion, laserY]);

  const handlePress = async () => {
    if (disabled || isScanning) return;
    safeHaptics.impactMedium();
    setScanning(true);
    try {
      const result = await onAuthenticate();
      if (result !== false && controlledUnlocked === undefined) {
        setInternalUnlocked(true);
        safeHaptics.notificationSuccess();
      } else if (result === false) {
        safeHaptics.notificationError();
      }
    } finally {
      setScanning(false);
    }
  };

  const frameStyle = useAnimatedStyle(() => {
    const width = 56 + morphProgress.value * 96;
    const borderRadius = 16 + morphProgress.value * 12;
    const bg = interpolateColor(
      morphProgress.value,
      [0, 1],
      ['#242426', WARM_LIQUID_PALETTE.warmOrange],
    );
    return {
      width,
      borderRadius,
      backgroundColor: bg,
    };
  });

  const unlockedGradientStyle = useAnimatedStyle(() => ({
    opacity: morphProgress.value,
  }));

  const laserStyle = useAnimatedStyle(() => ({
    opacity: isScanning && !isUnlocked ? 1 : 0,
    transform: [{ translateY: laserY.value * 44 }],
  }));

  useEffect(() => {
    if (isUnlocked) {
      setAshTrigger((c) => c + 1);
    }
  }, [isUnlocked]);

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={isUnlocked ? unlockedLabel : accessibilityLabel}
      accessibilityState={{ disabled, busy: isScanning }}
      style={[styles.touchTarget, style]}
    >
      <CompletionOrangeAshes trigger={ashTrigger} />
      <Animated.View style={[styles.frame, frameStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, unlockedGradientStyle]} pointerEvents="none">
          <LinearGradient
            colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        {!isUnlocked ? (
          <View style={styles.scanFrameInner}>
            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />
            <Text style={styles.scanGlyph}>{isScanning ? '•••' : '◉'}</Text>
            <Animated.View style={[styles.laserWrap, laserStyle]} pointerEvents="none">
              <LinearGradient
                colors={['transparent', WARM_LIQUID_PALETTE.warmOrange, 'transparent']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.laserLine}
              />
            </Animated.View>
          </View>
        ) : (
          <Text style={styles.unlockedText}>{unlockedLabel}</Text>
        )}
      </Animated.View>
      {!isUnlocked && <Text style={[styles.caption, isDark && { color: '#E7E5E4' }]}>{label}</Text>}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  touchTarget: {
    minWidth: 56,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  frame: {
    height: 56,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 5,
  },
  scanFrameInner: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderColor: '#FFFFFF',
  },
  tl: { top: 10, left: 10, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 3 },
  tr: { top: 10, right: 10, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 3 },
  bl: { bottom: 10, left: 10, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 3 },
  br: { bottom: 10, right: 10, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 3 },
  scanGlyph: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  laserWrap: {
    position: 'absolute',
    top: 4,
    left: 6,
    right: 6,
    height: 3,
  },
  laserLine: {
    flex: 1,
    borderRadius: 2,
  },
  unlockedText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default BiometricLensButton;
