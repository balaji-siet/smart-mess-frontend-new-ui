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
import { useTheme } from '../../context/ThemeContext';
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
  const { isDark } = useTheme();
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

      <View
        style={[
          styles.capsule,
          isDark ? styles.capsuleDark : styles.capsuleLight,
        ]}
      >
        <View style={styles.row}>
          <Text
            style={[
              styles.searchIcon,
              isDark && styles.searchIconDark,
            ]}
            accessibilityElementsHidden
          >
            ⌕
          </Text>
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={
              isDark ? 'rgba(0, 0, 0, 0.65)' : WARM_LIQUID_PALETTE.inkSecondary
            }
            cursorColor={isDark ? '#000000' : '#E8531E'}
            selectionColor={isDark ? 'rgba(0, 0, 0, 0.25)' : 'rgba(232, 83, 30, 0.25)'}
            accessibilityLabel={accessibilityLabel}
            returnKeyType="search"
            style={[styles.input, isDark && styles.inputDark]}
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
              <Text
                style={[styles.clearText, isDark && styles.clearTextDark]}
              >
                ✕
              </Text>
            </Pressable>
          )}
        </View>
      </View>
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
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
  },
  capsuleLight: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(28, 26, 24, 0.12)',
  },
  capsuleDark: {
    backgroundColor: '#F26A21',
    borderColor: 'rgba(242, 106, 33, 0.9)',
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
  searchIconDark: {
    color: '#000000',
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 15,
    fontWeight: '500',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  inputDark: {
    color: '#000000',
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
  clearTextDark: {
    color: '#000000',
  },
});

export default LiquidSearchBar;
