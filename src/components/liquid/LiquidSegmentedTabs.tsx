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
import {
  clampValue,
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidTabItem {
  key: string;
  label: string;
}

export interface LiquidSegmentedTabsProps {
  tabs: LiquidTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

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
}) => {
  const reducedMotion = useReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeKey),
  );

  const translateX = useSharedValue(0);
  const velocityStretch = useSharedValue(0);
  const prevX = useSharedValue(0);

  const tabCount = Math.max(tabs.length, 1);
  const innerWidth = Math.max(containerWidth - 8, 0);
  const tabWidth = innerWidth / tabCount;

  useEffect(() => {
    if (tabWidth <= 0) return;
    const targetX = activeIndex * tabWidth;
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
  }, [activeIndex, tabWidth, reducedMotion, prevX, translateX, velocityStretch]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - containerWidth) > 0.5) {
      setContainerWidth(w);
    }
  };

  const capsuleStyle = useAnimatedStyle(() => {
    const bulge = velocityStretch.value;
    const scaleX = 1 + bulge * 0.025;
    const scaleY = 1 - bulge * 0.012;
    return {
      width: Math.max(tabWidth, 48),
      transform: [
        { translateX: translateX.value },
        { scaleX },
        { scaleY },
      ],
    };
  });

  const bridgeStyle = useAnimatedStyle(() => {
    const bulge = velocityStretch.value;
    return {
      opacity: bulge > 0.25 ? clampValue(bulge / 6.2, 0, 0.55) : 0,
      width: Math.max(tabWidth + bulge * 4, 48),
      transform: [{ translateX: translateX.value - bulge * 1.5 }],
    };
  });

  return (
    <OpticalGlassSurface
      borderRadius={26}
      style={[styles.wrapper, style]}
    >
      <View
        style={styles.track}
        onLayout={handleLayout}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
      >
        {tabWidth > 0 && (
          <>
            <Animated.View style={[styles.bridge, bridgeStyle]} pointerEvents="none" />
            <Animated.View style={[styles.capsule, capsuleStyle]} pointerEvents="none">
              <LinearGradient
                colors={[WARM_LIQUID_PALETTE.obsidian, '#38383C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </>
        )}

        {tabs.map((tab) => {
          const isSelected = tab.key === activeKey;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                if (tab.key !== activeKey) {
                  safeHaptics.selection();
                  onChange(tab.key);
                }
              }}
              style={styles.tabButton}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabText,
                  isSelected ? styles.tabTextActive : styles.tabTextInactive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </OpticalGlassSurface>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    minHeight: 54,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    minHeight: 54,
    position: 'relative',
  },
  capsule: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    shadowColor: WARM_LIQUID_PALETTE.obsidian,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  bridge: {
    position: 'absolute',
    left: 4,
    top: 8,
    bottom: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(36, 36, 38, 0.22)',
  },
  tabButton: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    zIndex: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: WARM_LIQUID_PALETTE.porcelain,
  },
  tabTextInactive: {
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default LiquidSegmentedTabs;
