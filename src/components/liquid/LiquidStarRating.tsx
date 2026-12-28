import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import {
  clampValue,
  CompletionOrangeAshes,
  LIQUID_SPRING,
  OpticalGlassSurface,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface LiquidStarRatingProps {
  value: number;
  onChange: (rating: number) => void;
  maxStars?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

interface StarNodeProps {
  index: number;
  starCenterX: number;
  active: boolean;
  fingerX: SharedValue<number>;
  isDragging: SharedValue<number>;
  onPress: () => void;
  disabled: boolean;
}

const StarNode: React.FC<StarNodeProps> = ({
  index,
  starCenterX,
  active,
  fingerX,
  isDragging,
  onPress,
  disabled,
}) => {
  const { isDark } = useTheme();
  const animStyle = useAnimatedStyle(() => {
    const dx = fingerX.value - starCenterX;
    const gaussianWave = 14 * Math.exp(-(dx * dx) / 900);
    const lift = isDragging.value * gaussianWave;
    const scale = 1 + (lift / 14) * 0.28;
    return {
      transform: [{ translateY: -lift }, { scale }],
    };
  });

  return (
    <Animated.View style={animStyle}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Rate ${index + 1} star${index === 0 ? '' : 's'}`}
        accessibilityState={{ selected: active, disabled }}
        style={styles.starTouch}
      >
        <Text
          style={[
            styles.starGlyph,
            active
              ? styles.starActive
              : [styles.starInactive, isDark && { color: '#E7E5E4' }],
          ]}
        >
          {active ? '★' : '☆'}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

const CAPSULE_PAD_H = 14;

/**
 * 6. LiquidStarRating (rate.js)
 * Pan-gesture Gaussian dome wave (lift * Math.exp(-(dx * dx) / 900))
 * raising stars smoothly under the user's finger, with an upward-bulging
 * circular glass dome sdCircle(px, py, wx, CY - 8 * lift, 24 + 6 * lift)
 * and floating "X / 5" readout tracking the active/scrubbed star above the dome.
 */
export const LiquidStarRating: React.FC<LiquidStarRatingProps> = ({
  value,
  onChange,
  maxStars = 5,
  disabled = false,
  style,
  accessibilityLabel = 'Meal rating',
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [rowWidth, setRowWidth] = useState(240);
  const lastRatedRef = useRef(value);

  const fingerX = useSharedValue(-999);
  const isDragging = useSharedValue(0);
  const starSlotWidth = rowWidth / Math.max(maxStars, 1);
  const initialDomeX =
    value > 0
      ? CAPSULE_PAD_H + clampValue(value - 1, 0, maxStars - 1) * starSlotWidth + starSlotWidth / 2
      : CAPSULE_PAD_H + starSlotWidth / 2;
  const domeX = useSharedValue(initialDomeX);
  const activeFlag = useSharedValue(value > 0 ? 1 : 0);

  useEffect(() => {
    lastRatedRef.current = value;
    activeFlag.value = value > 0 ? 1 : 0;
    if (value > 0) {
      const targetX =
        CAPSULE_PAD_H + clampValue(value - 1, 0, maxStars - 1) * starSlotWidth + starSlotWidth / 2;
      domeX.value = reducedMotion
        ? withTiming(targetX, { duration: 0 })
        : withSpring(targetX, LIQUID_SPRING);
    }
  }, [value, maxStars, starSlotWidth, reducedMotion, domeX, activeFlag]);

  const updateRatingFromX = (localX: number) => {
    const clampedX = clampValue(localX, starSlotWidth / 2, rowWidth - starSlotWidth / 2);
    domeX.value = CAPSULE_PAD_H + clampedX;
    const clamped = clampValue(Math.ceil(localX / starSlotWidth), 1, maxStars);
    if (clamped !== lastRatedRef.current) {
      lastRatedRef.current = clamped;
      safeHaptics.selection();
      onChange(clamped);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Let direct taps reach child StarNode onPress so tapping star 5 fills 1..5 immediately.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabled && Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: (evt) => {
          const x = evt.nativeEvent.locationX;
          fingerX.value = x;
          isDragging.value = reducedMotion ? 0 : withSpring(1, LIQUID_SPRING);
          updateRatingFromX(x);
        },
        onPanResponderMove: (evt) => {
          const x = evt.nativeEvent.locationX;
          fingerX.value = x;
          updateRatingFromX(x);
        },
        onPanResponderRelease: () => {
          isDragging.value = reducedMotion
            ? withTiming(0, { duration: 0 })
            : withSpring(0, LIQUID_SPRING);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled, starSlotWidth, maxStars, reducedMotion, rowWidth],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - rowWidth) > 0.5) setRowWidth(w);
  };

  const floatingReadoutStyle = useAnimatedStyle(() => {
    const lift = Math.max(isDragging.value, activeFlag.value * 0.35);
    const visible = isDragging.value > 0.05;
    return {
      opacity: visible ? 1 : 0,
      transform: [
        { translateX: domeX.value - 28 },
        { translateY: -8 * lift },
      ],
    };
  });

  const displayRating = Math.max(1, Math.min(maxStars, Math.round(value || 1)));

  return (
    <View style={[styles.outerWrap, style]}>
      <CompletionOrangeAshes trigger={value} />
      {/* Floating "X / 5" readout tracking active/scrubbed star above the bulging dome */}
      <Animated.View style={[styles.floatingReadoutWrap, floatingReadoutStyle]} pointerEvents="none">
        <Text
          style={[
            styles.floatingReadout,
            { color: isDark ? '#F26A21' : '#E8531E' },
          ]}
          numberOfLines={1}
        >
          {displayRating} / {maxStars}
        </Text>
      </Animated.View>

      <OpticalGlassSurface borderRadius={26} style={styles.surface}>
        <View
          style={styles.container}
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel}
        >
          <View
            style={styles.starsRow}
            onLayout={handleLayout}
            {...panResponder.panHandlers}
          >
            {Array.from({ length: maxStars }).map((_, idx) => (
              <StarNode
                key={idx}
                index={idx}
                starCenterX={idx * starSlotWidth + starSlotWidth / 2}
                active={idx < value}
                fingerX={fingerX}
                isDragging={isDragging}
                disabled={disabled}
                onPress={() => {
                  safeHaptics.selection();
                  onChange(idx + 1);
                }}
              />
            ))}
          </View>
        </View>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    alignSelf: 'stretch',
    paddingTop: 12,
    overflow: 'visible',
    position: 'relative',
  },
  floatingReadoutWrap: {
    position: 'absolute',
    top: 2,
    left: 0,
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  floatingReadout: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  surface: {
    alignSelf: 'stretch',
    zIndex: 2,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: CAPSULE_PAD_H,
    paddingVertical: 6,
    minHeight: 56,
  },
  starsRow: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  starTouch: {
    flex: 1,
    minHeight: 48,
    maxWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlyph: {
    fontSize: 26,
  },
  starActive: {
    color: WARM_LIQUID_PALETTE.warmOrange,
  },
  starInactive: {
    color: WARM_LIQUID_PALETTE.inkSecondary,
  },
});

export default LiquidStarRating;
