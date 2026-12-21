import React, { useEffect, useRef, useState } from 'react';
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
  LIQUID_SPRING,
  OpticalGlassSurface,
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidCopyPillProps {
  valueToCopy: string;
  label?: string;
  copiedLabel?: string;
  onCopy?: (val: string) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * 11. LiquidCopyPill (copy.js)
 * Vertical mitosis split budding a floating Copied capsule above the pill.
 */
export const LiquidCopyPill: React.FC<LiquidCopyPillProps> = ({
  valueToCopy,
  label = 'Copy Code',
  copiedLabel = '✓ Copied',
  onCopy,
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bud = useSharedValue(0);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handlePress = () => {
    safeHaptics.notificationSuccess();
    onCopy?.(valueToCopy);
    setCopied(true);
    bud.value = reducedMotion
      ? withTiming(1, { duration: 0 })
      : withSpring(1, LIQUID_SPRING);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setCopied(false);
      bud.value = reducedMotion
        ? withTiming(0, { duration: 0 })
        : withSpring(0, LIQUID_SPRING);
    }, 1500);
  };

  const floatingStyle = useAnimatedStyle(() => {
    const lift = smin(38, 38 * bud.value, 8);
    return {
      opacity: bud.value,
      transform: [
        { translateY: -lift },
        { scale: 0.72 + bud.value * 0.28 },
      ],
    };
  });

  return (
    <View style={[styles.wrap, style]}>
      <Animated.View style={[styles.budCapsule, floatingStyle]} pointerEvents="none">
        <View style={styles.copiedPill}>
          <LinearGradient
            colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.copiedText}>{copiedLabel}</Text>
        </View>
      </Animated.View>

      <OpticalGlassSurface borderRadius={25}>
        <Pressable
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={copied ? copiedLabel : label}
          style={styles.pill}
        >
          <Text style={[styles.pillText, isDark && { color: '#FFFFFF' }]}>{label}</Text>
        </Pressable>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
  },
  budCapsule: {
    position: 'absolute',
    top: 4,
    zIndex: 5,
  },
  copiedPill: {
    overflow: 'hidden',
    backgroundColor: WARM_LIQUID_PALETTE.warmOrange,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 5,
    shadowColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  copiedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  pill: {
    minHeight: 50,
    minWidth: 128,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default LiquidCopyPill;
