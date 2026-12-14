import React, { useMemo, useRef, useState } from 'react';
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
import {
  clampValue,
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
        <Text style={[styles.starGlyph, active ? styles.starActive : styles.starInactive]}>
          {active ? '★' : '☆'}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

/**
 * 6. LiquidStarRating (rate.js)
 * Pan-gesture Gaussian dome wave (lift * Math.exp(-(dx * dx) / 900))
 * raising stars smoothly under the user's finger.
 */
export const LiquidStarRating: React.FC<LiquidStarRatingProps> = ({
  value,
  onChange,
  maxStars = 5,
  disabled = false,
  style,
  accessibilityLabel = 'Meal rating',
}) => {
  const reducedMotion = useReducedMotion();
  const [rowWidth, setRowWidth] = useState(240);
  const lastRatedRef = useRef(value);

  const fingerX = useSharedValue(-999);
  const isDragging = useSharedValue(0);

  const starSlotWidth = rowWidth / Math.max(maxStars, 1);

  const updateRatingFromX = (localX: number) => {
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
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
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
    [disabled, starSlotWidth, maxStars, reducedMotion],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setRowWidth(w);
  };

  return (
    <OpticalGlassSurface borderRadius={26} style={[styles.surface, style]}>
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
        <Text style={styles.readout}>
          {value.toFixed(1)} / {maxStars}
        </Text>
      </View>
    </OpticalGlassSurface>
  );
};

const styles = StyleSheet.create({
  surface: {
    alignSelf: 'stretch',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 56,
  },
  starsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  starTouch: {
    minWidth: 48,
    minHeight: 48,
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
  readout: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
});

export default LiquidStarRating;
