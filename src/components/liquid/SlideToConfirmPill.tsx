import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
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

const PUCK_SIZE = 50;
const TRACK_PADDING = 5;
const BORDER_WIDTH = 1;
const DEFAULT_TRACK_WIDTH = 280;
const CONFIRM_THRESHOLD = 0.65;

/**
 * 5. SlideToConfirmPill (slide.js)
 * Native RNGH Gesture.Pan() + Reanimated UI-thread crystal lens puck
 * with warm orange caustic wake (smin(track, puck)) and haptic threshold tick.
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
  const [confirmed, setConfirmed] = useState(false);
  const [ashTrigger, setAshTrigger] = useState(0);

  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const trackWidthShared = useSharedValue(DEFAULT_TRACK_WIDTH);
  const disabledShared = useSharedValue(disabled);
  const lockedShared = useSharedValue(false);
  const reducedMotionShared = useSharedValue(Boolean(reducedMotion));
  const crossedThresholdShared = useSharedValue(false);
  const isDraggingShared = useSharedValue(false);

  // Keep latest callbacks in refs so panGesture is created ONCE and NEVER recreated mid-drag.
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;
  const onDragChangeRef = useRef(onDragChange);
  onDragChangeRef.current = onDragChange;
  const resetOnConfirmRef = useRef(resetOnConfirm);
  resetOnConfirmRef.current = resetOnConfirm;

  useEffect(() => {
    disabledShared.value = disabled;
  }, [disabled, disabledShared]);

  useEffect(() => {
    lockedShared.value = confirmed;
  }, [confirmed, lockedShared]);

  useEffect(() => {
    reducedMotionShared.value = Boolean(reducedMotion);
  }, [reducedMotion, reducedMotionShared]);

  const notifyDragChange = useCallback((dragging: boolean) => {
    onDragChangeRef.current?.(dragging);
  }, []);

  const triggerSelectionHaptic = useCallback(() => {
    safeHaptics.selection();
  }, []);

  const triggerStartHaptic = useCallback(() => {
    safeHaptics.impactLight();
  }, []);

  const handleConfirm = useCallback(() => {
    setConfirmed(true);
    setAshTrigger((c) => c + 1);
    safeHaptics.notificationSuccess();
    onConfirmRef.current();
    if (resetOnConfirmRef.current) {
      setTimeout(() => {
        setConfirmed(false);
        lockedShared.value = false;
        crossedThresholdShared.value = false;
        translateX.value = reducedMotionShared.value
          ? withTiming(0, { duration: 0 })
          : withSpring(0, LIQUID_SPRING);
      }, 1100);
    }
  }, [translateX, lockedShared, crossedThresholdShared, reducedMotionShared]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-3, 3])
        .failOffsetY([-60, 60])
        .shouldCancelWhenOutside(false)
        .hitSlop({ top: 24, bottom: 24, left: 20, right: 20 })
        .onStart(() => {
          'worklet';
          if (disabledShared.value || lockedShared.value) return;
          isDraggingShared.value = true;
          startX.value = translateX.value;
          crossedThresholdShared.value = false;
          runOnJS(notifyDragChange)(true);
          runOnJS(triggerStartHaptic)();
        })
        .onUpdate((event) => {
          'worklet';
          if (!isDraggingShared.value || disabledShared.value || lockedShared.value) return;
          const safeTrack = trackWidthShared.value > 0 ? trackWidthShared.value : DEFAULT_TRACK_WIDTH;
          const maxTranslate = Math.max(
            safeTrack - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2,
            1,
          );
          const next = clampValue(startX.value + event.translationX, 0, maxTranslate);
          translateX.value = next;
          const progress = next / maxTranslate;
          if (progress >= CONFIRM_THRESHOLD && !crossedThresholdShared.value) {
            crossedThresholdShared.value = true;
            runOnJS(triggerSelectionHaptic)();
          } else if (progress < CONFIRM_THRESHOLD - 0.05 && crossedThresholdShared.value) {
            crossedThresholdShared.value = false;
          }
        })
        .onEnd(() => {
          'worklet';
          if (!isDraggingShared.value) return;
          isDraggingShared.value = false;
          runOnJS(notifyDragChange)(false);
          if (disabledShared.value || lockedShared.value) return;
          const safeTrack = trackWidthShared.value > 0 ? trackWidthShared.value : DEFAULT_TRACK_WIDTH;
          const maxTranslate = Math.max(
            safeTrack - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2,
            1,
          );
          if (translateX.value / maxTranslate >= CONFIRM_THRESHOLD) {
            lockedShared.value = true;
            translateX.value = reducedMotionShared.value
              ? withTiming(maxTranslate, { duration: 0 })
              : withSpring(maxTranslate, LIQUID_SPRING);
            runOnJS(handleConfirm)();
          } else {
            translateX.value = reducedMotionShared.value
              ? withTiming(0, { duration: 0 })
              : withSpring(0, LIQUID_SPRING);
          }
        })
        .onFinalize(() => {
          'worklet';
          if (isDraggingShared.value) {
            isDraggingShared.value = false;
            runOnJS(notifyDragChange)(false);
          }
          if (!lockedShared.value && translateX.value > 0) {
            const safeTrack = trackWidthShared.value > 0 ? trackWidthShared.value : DEFAULT_TRACK_WIDTH;
            const maxTranslate = Math.max(
              safeTrack - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2,
              1,
            );
            if (translateX.value / maxTranslate < CONFIRM_THRESHOLD) {
              translateX.value = reducedMotionShared.value
                ? withTiming(0, { duration: 0 })
                : withSpring(0, LIQUID_SPRING);
            }
          }
        }),
    [],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthShared.value = w;
    }
  };

  const puckStyle = useAnimatedStyle(() => {
    const safeTrack = trackWidthShared.value > 0 ? trackWidthShared.value : DEFAULT_TRACK_WIDTH;
    const maxTranslate = Math.max(
      safeTrack - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2,
      1,
    );
    return {
      transform: [{ translateX: clampValue(translateX.value, 0, maxTranslate) }],
    };
  });

  const wakeStyle = useAnimatedStyle(() => {
    const safeTrack = trackWidthShared.value > 0 ? trackWidthShared.value : DEFAULT_TRACK_WIDTH;
    const maxTranslate = Math.max(
      safeTrack - PUCK_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2,
      1,
    );
    const innerTrackWidth = Math.max(0, safeTrack - BORDER_WIDTH * 2);
    const clampedX = clampValue(translateX.value, 0, maxTranslate);
    const blendedWidth = smin(clampedX + PUCK_SIZE + 8, innerTrackWidth, 12);
    return {
      width: Math.max(PUCK_SIZE, blendedWidth),
      opacity: translateX.value > 2 ? 1 : 0,
    };
  });

  return (
    <View style={style} pointerEvents="box-none">
      <CompletionOrangeAshes trigger={ashTrigger} />
      <OpticalGlassSurface borderRadius={28} style={styles.surface}>
        <RisingOrangeEmbers active={!disabled} count={4} />
        <GestureDetector gesture={panGesture}>
          <View
            collapsable={false}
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
              style={[styles.puck, puckStyle]}
              pointerEvents="none"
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
        </GestureDetector>
      </OpticalGlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  surface: {
    width: '100%',
    minHeight: 60,
  },
  track: {
    height: 60,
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
