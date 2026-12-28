import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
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
  RisingOrangeEmbers,
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface SlideToConfirmPillProps {
  label?: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  resetOnConfirm?: boolean;
  onDragChange?: (dragging: boolean) => void;
  style?: StyleProp<ViewStyle>;
}

const PUCK_SIZE = 48;
const TRACK_PADDING = 4;
const BORDER_WIDTH = 1;

/**
 * 5. SlideToConfirmPill (slide.js)
 * Draggable crystal lens puck with warm orange caustic wake (smin(track, puck))
 * and haptic threshold tick.
 */
export const SlideToConfirmPill: React.FC<SlideToConfirmPillProps> = ({
  label = 'Slide to confirm',
  confirmedLabel = '✓ Confirmed',
  onConfirm,
  disabled = false,
  resetOnConfirm = false,
  onDragChange,
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(280);
  const [confirmed, setConfirmed] = useState(false);
  const [ashTrigger, setAshTrigger] = useState(0);

  const dragX = useSharedValue(0);
  const thresholdCrossedRef = useRef(false);
  const safeTrackWidth = trackWidth > 0 ? trackWidth : 280;
  const maxTravel = Math.max(safeTrackWidth - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2, 1);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled && !confirmed,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabled &&
          !confirmed &&
          Math.abs(gesture.dx) > 6 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          !disabled &&
          !confirmed &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          thresholdCrossedRef.current = false;
          onDragChange?.(true);
          safeHaptics.impactLight();
        },
        onPanResponderMove: (_, gesture) => {
          const next = clampValue(gesture.dx, 0, maxTravel);
          dragX.value = next;
          const progress = next / maxTravel;
          if (progress >= 0.85 && !thresholdCrossedRef.current) {
            thresholdCrossedRef.current = true;
            safeHaptics.selection();
          } else if (progress < 0.8 && thresholdCrossedRef.current) {
            thresholdCrossedRef.current = false;
          }
        },
        onPanResponderRelease: (_, gesture) => {
          onDragChange?.(false);
          const next = clampValue(gesture.dx, 0, maxTravel);
          if (next / maxTravel >= 0.85) {
            dragX.value = reducedMotion
              ? withTiming(maxTravel, { duration: 0 })
              : withSpring(maxTravel, LIQUID_SPRING);
            setConfirmed(true);
            setAshTrigger((c) => c + 1);
            safeHaptics.notificationSuccess();
            onConfirm();
            if (resetOnConfirm) {
              setTimeout(() => {
                setConfirmed(false);
                dragX.value = reducedMotion
                  ? withTiming(0, { duration: 0 })
                  : withSpring(0, LIQUID_SPRING);
              }, 1100);
            }
          } else {
            dragX.value = reducedMotion
              ? withTiming(0, { duration: 0 })
              : withSpring(0, LIQUID_SPRING);
          }
        },
        onPanResponderTerminate: () => {
          onDragChange?.(false);
          dragX.value = reducedMotion
            ? withTiming(0, { duration: 0 })
            : withSpring(0, LIQUID_SPRING);
        },
      }),
    [disabled, confirmed, maxTravel, reducedMotion, dragX, onConfirm, resetOnConfirm, onDragChange],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - trackWidth) > 0.5) setTrackWidth(w);
  };

  const puckStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: clampValue(dragX.value, 0, maxTravel) }],
  }));

  const wakeStyle = useAnimatedStyle(() => {
    const innerTrackWidth = Math.max(0, trackWidth - BORDER_WIDTH * 2);
    const blendedWidth = smin(
      clampValue(dragX.value, 0, maxTravel) + PUCK_SIZE + 8,
      innerTrackWidth,
      12,
    );
    return {
      width: Math.max(PUCK_SIZE, blendedWidth),
      opacity: dragX.value > 2 ? 1 : 0,
    };
  });

  return (
    <View style={style}>
      <CompletionOrangeAshes trigger={ashTrigger} />
      <OpticalGlassSurface borderRadius={28} style={styles.surface}>
      <RisingOrangeEmbers active={!disabled} count={4} />
      <View
        style={styles.track}
        onLayout={handleLayout}
        accessibilityRole="adjustable"
        accessibilityLabel={confirmed ? confirmedLabel : label}
        accessibilityState={{ disabled }}
      >
        <Animated.View style={[styles.wake, wakeStyle]} pointerEvents="none">
          <LinearGradient
            colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <Text
          style={[
            styles.label,
            isDark && { color: '#E7E5E4' },
            confirmed && styles.labelConfirmed,
          ]}
          pointerEvents="none"
        >
          {confirmed ? confirmedLabel : label}
        </Text>

        <Animated.View
          {...panResponder.panHandlers}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={[styles.puck, puckStyle]}
          accessibilityRole="button"
          accessibilityLabel="Slide handle"
        >
          <LinearGradient
            colors={['#FFFFFF', '#FDE8D8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.puckGradient}
          >
            <Text style={styles.puckArrow}>{confirmed ? '✓' : '→'}</Text>
          </LinearGradient>
        </Animated.View>
      </View>
    </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  surface: {
    width: '100%',
    minHeight: 56,
  },
  track: {
    height: 56,
    padding: TRACK_PADDING,
    justifyContent: 'center',
    position: 'relative',
  },
  wake: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: 24,
    overflow: 'hidden',
  },
  label: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: WARM_LIQUID_PALETTE.inkSecondary,
    letterSpacing: 0.2,
  },
  labelConfirmed: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  puck: {
    position: 'absolute',
    left: TRACK_PADDING,
    width: PUCK_SIZE,
    height: PUCK_SIZE,
    borderRadius: PUCK_SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    shadowColor: WARM_LIQUID_PALETTE.shadowWarm,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  puckGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puckArrow: {
    fontSize: 18,
    fontWeight: '800',
    color: '#D94514',
  },
});

export default SlideToConfirmPill;
