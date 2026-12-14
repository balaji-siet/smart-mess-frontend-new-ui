import React, { useEffect } from 'react';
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
  const reducedMotion = useReducedMotion();
  const gravityPull = useSharedValue(saved ? 1 : 0);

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
    <View style={[styles.wrap, style]}>
      <OpticalGlassSurface
        borderRadius={25}
        tone={saved ? 'obsidian' : 'porcelain'}
      >
        <Pressable
          onPress={() => {
            safeHaptics.selection();
            onToggle(!saved);
          }}
          accessibilityRole="button"
          accessibilityLabel={saved ? `${savedLabel} in ${collectionLabel}` : label}
          accessibilityState={{ selected: saved }}
          style={styles.pill}
        >
          <Text style={[styles.icon, saved && styles.savedText]}>
            {saved ? '★' : '☆'}
          </Text>
          <Text style={[styles.label, saved && styles.savedText]}>
            {saved ? savedLabel : label}
          </Text>
        </Pressable>
      </OpticalGlassSurface>

      <Animated.View style={[styles.chipWrap, chipStyle]} pointerEvents="none">
        <OpticalGlassSurface borderRadius={16}>
          <View style={styles.chipInner}>
            <Text style={styles.chipText}>{collectionLabel}</Text>
          </View>
        </OpticalGlassSurface>
      </Animated.View>
    </View>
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
    color: WARM_LIQUID_PALETTE.porcelain,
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
