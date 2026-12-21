import React, { useEffect, useState } from 'react';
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
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface MagneticSavePillProps {
  saved: boolean;
  onToggle: (next: boolean) => void;
  label?: string;
  savedLabel?: string;
  collectionLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * 13. MagneticSavePill (bookmark.js)
 * Bottom-edge gravity stretch (smin downward pull) splitting into a Saved pill
 * + detached category/collection chip.
 */
export const MagneticSavePill: React.FC<MagneticSavePillProps> = ({
  saved,
  onToggle,
  label = 'Save',
  savedLabel = 'Saved',
  collectionLabel = 'Mess Favorites',
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [ashTrigger, setAshTrigger] = useState(0);
  const gravityPull = useSharedValue(saved ? 1 : 0);
  const pressScale = useSharedValue(1);
  const pressScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));
  const handlePressIn = () => {
    if (reducedMotion) return;
    pressScale.value = withSpring(0.97, { damping: 20, stiffness: 400, mass: 0.5 });
  };
  const handlePressOut = () => {
    if (reducedMotion) return;
    pressScale.value = withSpring(1, { damping: 20, stiffness: 400, mass: 0.5 });
  };

  useEffect(() => {
    const target = saved ? 1 : 0;
    gravityPull.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [saved, reducedMotion, gravityPull]);

  const chipStyle = useAnimatedStyle(() => {
    const drop = smin(14, 14 * gravityPull.value, 6);
    return {
      opacity: gravityPull.value,
      transform: [
        { translateY: drop - 6 },
        { scale: 0.78 + gravityPull.value * 0.22 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.wrap, style, pressScaleStyle]}>
      <CompletionOrangeAshes trigger={ashTrigger} />
      <OpticalGlassSurface
        borderRadius={25}
        tone={saved ? 'obsidian' : 'porcelain'}
      >
        <Pressable
          unstable_pressDelay={0}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={() => {
            safeHaptics.selection();
            if (!saved) {
              setAshTrigger((c) => c + 1);
            }
            onToggle(!saved);
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
          accessibilityRole="button"
          accessibilityLabel={saved ? `${savedLabel} in ${collectionLabel}` : label}
          accessibilityState={{ selected: saved }}
          style={styles.pill}
        >
          {saved && (
            <LinearGradient
              colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          )}
          <Text style={[styles.icon, saved && styles.savedText]}>
            {saved ? '★' : '☆'}
          </Text>
          <Text style={[styles.label, isDark && { color: '#FFFFFF' }, saved && styles.savedText]}>
            {saved ? savedLabel : label}
          </Text>
        </Pressable>
      </OpticalGlassSurface>

      <Animated.View style={[styles.chipWrap, chipStyle]} pointerEvents="none">
        <OpticalGlassSurface borderRadius={16}>
          <View style={styles.chipInner}>
            <Text style={[styles.chipText, isDark && { color: '#E7E5E4' }]}>{collectionLabel}</Text>
          </View>
        </OpticalGlassSurface>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingBottom: 22,
  },
  pill: {
    minHeight: 48,
    minWidth: 112,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  icon: {
    fontSize: 16,
    color: WARM_LIQUID_PALETTE.warmOrange,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  savedText: {
    color: '#FFFFFF',
  },
  chipWrap: {
    marginTop: 2,
  },
  chipInner: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default MagneticSavePill;
