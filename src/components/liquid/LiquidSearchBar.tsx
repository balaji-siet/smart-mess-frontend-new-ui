import React, { useEffect } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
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
import { safeHaptics } from '../../utils/haptics';
import {
  LIQUID_SPRING,
  OpticalGlassSurface,
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  matchCount?: number;
  placeholder?: string;
  onClear?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * 7. LiquidSearchBar (search.js)
 * Search capsule budding a rising "• N matches" glass badge from its top-right rim
 * when filtered results update.
 */
export const LiquidSearchBar: React.FC<LiquidSearchBarProps> = ({
  value,
  onChangeText,
  matchCount,
  placeholder = 'Search meals, students, or logs…',
  onClear,
  style,
  accessibilityLabel = 'Search',
}) => {
  const reducedMotion = useReducedMotion();
  const hasQuery = value.trim().length > 0;
  const showBadge = hasQuery && matchCount !== undefined;

  const budProgress = useSharedValue(0);

  useEffect(() => {
    const target = showBadge ? 1 : 0;
    budProgress.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [showBadge, matchCount, reducedMotion, budProgress]);

  const badgeStyle = useAnimatedStyle(() => {
    const rise = smin(18, 18 * budProgress.value, 6);
    return {
      opacity: budProgress.value,
      transform: [
        { translateY: -rise },
        { scale: 0.78 + budProgress.value * 0.22 },
      ],
    };
  });

  return (
    <View style={[styles.root, style]}>
      <Animated.View
        style={[styles.badgeWrap, badgeStyle]}
        pointerEvents="none"
        accessibilityLiveRegion="polite"
      >
        <OpticalGlassSurface borderRadius={14} tone="obsidian">
          <View style={styles.badgeInner}>
            <Text style={styles.badgeDot}>•</Text>
            <Text style={styles.badgeText}>
              {matchCount ?? 0} {matchCount === 1 ? 'match' : 'matches'}
            </Text>
          </View>
        </OpticalGlassSurface>
      </Animated.View>

      <OpticalGlassSurface borderRadius={26} style={styles.capsule}>
        <View style={styles.row}>
          <Text style={styles.searchIcon} accessibilityElementsHidden>
            ⌕
          </Text>
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={WARM_LIQUID_PALETTE.inkSecondary}
            accessibilityLabel={accessibilityLabel}
            returnKeyType="search"
            style={styles.input}
          />
          {hasQuery && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => {
                safeHaptics.selection();
                onChangeText('');
                onClear?.();
              }}
              style={styles.clearBtn}
            >
              <Text style={styles.clearText}>✕</Text>
            </Pressable>
          )}
        </View>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    paddingTop: 14,
  },
  badgeWrap: {
    position: 'absolute',
    right: 14,
    top: 8,
    zIndex: 4,
  },
  badgeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
  },
  badgeDot: {
    color: WARM_LIQUID_PALETTE.warmOrange,
    fontSize: 12,
    fontWeight: '900',
  },
  badgeText: {
    color: WARM_LIQUID_PALETTE.porcelain,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  capsule: {
    minHeight: 52,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 4,
  },
  searchIcon: {
    fontSize: 18,
    color: WARM_LIQUID_PALETTE.inkSecondary,
    marginRight: 8,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 15,
    fontWeight: '500',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  clearBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: {
    fontSize: 14,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default LiquidSearchBar;
