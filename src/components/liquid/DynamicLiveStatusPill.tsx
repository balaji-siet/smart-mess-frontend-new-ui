import React, { useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface DynamicLiveStatusPillProps {
  label: string;
  timerText: string;
  active?: boolean;
  onEnd?: () => void;
  endAccessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * 14. DynamicLiveStatusPill (call.js)
 * Live warm orange waveform/timer chamber paired via smin with a detached ruby cancel/end orb
 * for active NFC/QR scan or live cutoff countdown sessions.
 */
export const DynamicLiveStatusPill: React.FC<DynamicLiveStatusPillProps> = ({
  label,
  timerText,
  active = true,
  onEnd,
  endAccessibilityLabel = 'End live session',
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0.4);
  const orbSplit = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    orbSplit.value = reducedMotion
      ? withTiming(active ? 1 : 0, { duration: 0 })
      : withSpring(active ? 1 : 0, LIQUID_SPRING);
  }, [active, reducedMotion, orbSplit]);

  useEffect(() => {
    if (active && !reducedMotion) {
      pulse.value = withRepeat(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
    } else {
      pulse.value = 0.6;
    }
  }, [active, reducedMotion, pulse]);

  const barStyle1 = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.45 + pulse.value * 0.55 }],
  }));
  const barStyle2 = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.95 - pulse.value * 0.45 }],
  }));
  const barStyle3 = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.5 + pulse.value * 0.5 }],
  }));

  const endOrbStyle = useAnimatedStyle(() => ({
    opacity: orbSplit.value,
    transform: [{ scale: 0.7 + orbSplit.value * 0.3 }],
  }));

  return (
    <View style={[styles.row, style]}>
      <OpticalGlassSurface borderRadius={26} tone="orange" style={styles.chamberWrap}>
        <View
          style={styles.chamber}
          accessibilityRole="text"
          accessibilityLabel={`${label}, ${timerText}`}
        >
          <View style={styles.waveRow} accessibilityElementsHidden>
            <Animated.View style={[styles.waveBar, barStyle1]} />
            <Animated.View style={[styles.waveBar, barStyle2]} />
            <Animated.View style={[styles.waveBar, barStyle3]} />
          </View>
          <Text style={[styles.label, isDark && { color: '#FFFFFF' }]} numberOfLines={1} ellipsizeMode="tail">
            {label}
          </Text>
          <Text style={[styles.timer, isDark && { color: '#FF9E57' }]} numberOfLines={1}>
            {timerText}
          </Text>
        </View>
      </OpticalGlassSurface>

      {onEnd && active && (
        <Animated.View style={endOrbStyle}>
          <Pressable
            onPress={() => {
              safeHaptics.notificationWarning();
              onEnd();
            }}
            accessibilityRole="button"
            accessibilityLabel={endAccessibilityLabel}
            style={styles.endOrb}
          >
            <Text style={styles.endGlyph}>✕</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chamberWrap: {
    flex: 1,
    minWidth: 0,
  },
  chamber: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 20,
    flexShrink: 0,
  },
  waveBar: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: '#F26A21',
  },
  label: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
  },
  timer: {
    flexShrink: 0,
    fontSize: 14,
    fontWeight: '800',
    color: '#E8531E',
    fontVariant: ['tabular-nums'],
  },
  endOrb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: WARM_LIQUID_PALETTE.vermilion,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: WARM_LIQUID_PALETTE.vermilion,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  endGlyph: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});

export default DynamicLiveStatusPill;
