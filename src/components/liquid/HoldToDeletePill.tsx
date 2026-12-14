import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import { OpticalGlassSurface, WARM_LIQUID_PALETTE } from './liquidTheme';

export interface HoldToDeletePillProps {
  label?: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  holdDurationMs?: number;
  onDeleteConfirm: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * 9. HoldToDeletePill (hold.js)
 * Press-and-hold ruby caustic meniscus fill with micro-tremor (Math.sin(p * Math.PI) * 5)
 * before firing destructive confirmation.
 */
export const HoldToDeletePill: React.FC<HoldToDeletePillProps> = ({
  label = 'Hold to Cancel',
  holdingLabel = 'Keep Holding…',
  confirmedLabel = 'Cancelled',
  holdDurationMs = 1150,
  onDeleteConfirm,
  disabled = false,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const progress = useSharedValue(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const startHold = () => {
    if (disabled || confirmed) return;
    setHolding(true);
    safeHaptics.impactLight();
    progress.value = withTiming(1, {
      duration: holdDurationMs,
      easing: Easing.linear,
    });
    timerRef.current = setTimeout(() => {
      setHolding(false);
      setConfirmed(true);
      safeHaptics.notificationWarning();
      onDeleteConfirm();
    }, holdDurationMs);
  };

  const cancelHold = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!confirmed) {
      setHolding(false);
      progress.value = withTiming(0, { duration: 180 });
    }
  };

  const containerStyle = useAnimatedStyle(() => {
    const tremor =
      reducedMotion || progress.value <= 0 || progress.value >= 1
        ? 0
        : Math.sin(progress.value * Math.PI * 12) * Math.sin(progress.value * Math.PI) * 5;
    return {
      transform: [{ translateX: tremor }],
    };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <Animated.View style={[containerStyle, style]}>
      <OpticalGlassSurface borderRadius={26} tone="vermilion">
        <Pressable
          disabled={disabled || confirmed}
          onPressIn={startHold}
          onPressOut={cancelHold}
          accessibilityRole="button"
          accessibilityLabel={confirmed ? confirmedLabel : label}
          accessibilityHint="Press and hold to confirm destructive action"
          accessibilityState={{ disabled }}
          style={styles.pill}
        >
          <Animated.View style={[styles.meniscusFill, fillStyle]} pointerEvents="none" />
          <Text style={[styles.text, (holding || confirmed) && styles.textActive]}>
            {confirmed ? confirmedLabel : holding ? holdingLabel : label}
          </Text>
        </Pressable>
      </OpticalGlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  pill: {
    minHeight: 50,
    minWidth: 168,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  meniscusFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: WARM_LIQUID_PALETTE.vermilion,
    opacity: 0.9,
  },
  text: {
    fontSize: 14,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.vermilion,
    zIndex: 2,
  },
  textActive: {
    color: WARM_LIQUID_PALETTE.porcelain,
  },
});

export default HoldToDeletePill;
