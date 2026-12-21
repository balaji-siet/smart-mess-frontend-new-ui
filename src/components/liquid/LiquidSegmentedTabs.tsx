import React, { useEffect, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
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
  CompletionOrangeAshes,
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidTabItem {
  key: string;
  label: string;
  accessibilityLabel?: string;
}

export interface LiquidSegmentedTabsProps {
  tabs: LiquidTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  hideBorder?: boolean;
}

const TRACK_PADDING = 4;
const BORDER_WIDTH = 1;

/**
 * 1. LiquidSegmentedTabs (tabs.js)
 * Velocity-stretched mercury capsule (bulge = clamp(|vel| * 0.011, 0, 6.2))
 * with smooth metaball bridge across Role / Meal / Filter tabs.
 */
export const LiquidSegmentedTabs: React.FC<LiquidSegmentedTabsProps> = ({
  tabs,
  activeKey,
  onChange,
  style,
  accessibilityLabel = 'Segmented tabs',
  hideBorder = false,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [ashTrigger, setAshTrigger] = useState(0);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeKey),
  );

  const translateX = useSharedValue(0);
  const velocityStretch = useSharedValue(0);
  const prevX = useSharedValue(0);

  const tabCount = Math.max(tabs.length, 1);
  const effectiveBorderWidth = hideBorder ? 0 : BORDER_WIDTH;
  const innerWidth = Math.max(0, measuredWidth - TRACK_PADDING * 2 - effectiveBorderWidth * 2);
  const segmentWidth = innerWidth / tabCount;
  const maxTranslateX = Math.max(0, innerWidth - segmentWidth);

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const targetX = clampValue(activeIndex * segmentWidth, 0, maxTranslateX);
    const delta = Math.abs(targetX - prevX.value);
    prevX.value = targetX;

    if (reducedMotion) {
      translateX.value = withTiming(targetX, { duration: 0 });
      velocityStretch.value = 0;
      return;
    }

    const simulatedVel = delta * 14;
    const bulge = clampValue(Math.abs(simulatedVel) * 0.011, 0, 6.2);
    velocityStretch.value = withSpring(bulge, { damping: 10, stiffness: 260 }, () => {
      velocityStretch.value = withSpring(0, LIQUID_SPRING);
    });
    translateX.value = withSpring(targetX, LIQUID_SPRING);
  }, [activeIndex, segmentWidth, maxTranslateX, reducedMotion, prevX, translateX, velocityStretch]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - measuredWidth) > 0.5) {
      setMeasuredWidth(w);
    }
  };

  const capsuleStyle = useAnimatedStyle(() => {
    const bulge = velocityStretch.value;
    const clampedX = clampValue(translateX.value, 0, maxTranslateX);
    const maxExtra = Math.min(clampedX, Math.max(0, maxTranslateX - clampedX));
    const desiredScaleX = 1 + bulge * 0.025;
    const safeScaleX =
      segmentWidth > 0
        ? Math.min(desiredScaleX, 1 + (maxExtra * 2) / segmentWidth)
        : 1;
    const scaleY = 1 - bulge * 0.012;
    return {
      width: segmentWidth,
      transform: [
        { translateX: clampedX },
        { scaleX: safeScaleX },
        { scaleY },
      ],
    };
  });

  const outerTrackBulgeStyle = useAnimatedStyle(() => {
    const bulge = velocityStretch.value;
    const ratio = clampValue(bulge / 6.2, 0, 1);
    return {
      transform: [
        { scaleX: 1 + ratio * 0.018 },
        { scaleY: 1 - ratio * 0.014 },
      ],
    };
  });

  const trackContent = (
    <View
      style={styles.track}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {segmentWidth > 0 && (
        <Animated.View style={[styles.capsule, capsuleStyle]} pointerEvents="none">
          <LinearGradient
            colors={['#D94514', '#E8531E', '#F26A21']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}

      {tabs.map((tab) => {
        const isSelected = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            unstable_pressDelay={0}
            accessibilityRole="tab"
            accessibilityLabel={tab.accessibilityLabel ?? tab.label}
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
            onPress={() => {
              if (tab.key !== activeKey) {
                safeHaptics.selection();
                setAshTrigger((c) => c + 1);
                onChange(tab.key);
              }
            }}
            style={styles.tabButton}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[
                styles.tabText,
                isSelected
                  ? styles.tabTextActive
                  : { color: isDark ? '#E7E5E4' : '#57534E' },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.outerShadow, style]} onLayout={handleLayout}>
      <CompletionOrangeAshes trigger={ashTrigger} />
      <Animated.View style={[styles.bulgeWrap, outerTrackBulgeStyle]}>
        {hideBorder ? (
          <View style={styles.borderlessWrapper}>{trackContent}</View>
        ) : (
          <OpticalGlassSurface borderRadius={999} style={styles.wrapper}>
            {trackContent}
          </OpticalGlassSurface>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerShadow: {
    width: '100%',
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: 'transparent',
  },
  bulgeWrap: {
    width: '100%',
    borderRadius: 999,
  },
  wrapper: {
    width: '100%',
    minHeight: 54,
    borderRadius: 999,
    overflow: 'hidden',
  },
  borderlessWrapper: {
    width: '100%',
    minHeight: 54,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: TRACK_PADDING,
    minHeight: 54,
    position: 'relative',
  },
  capsule: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    shadowColor: WARM_LIQUID_PALETTE.warmOrange,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  tabButton: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    zIndex: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  tabTextInactive: {
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default LiquidSegmentedTabs;
