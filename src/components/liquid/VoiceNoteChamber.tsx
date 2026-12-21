import React, { useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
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
  clampValue,
  LIQUID_SPRING,
  OpticalGlassSurface,
  RisingOrangeEmbers,
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface VoiceNoteChamberProps {
  recording: boolean;
  durationSec?: number;
  audioLevel?: number;
  onToggleRecord: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

const BAR_WEIGHTS = [0.45, 0.85, 0.6, 1, 0.72, 0.5, 0.88];

/**
 * 15. VoiceNoteChamber (voice.js)
 * Audio-reactive breathing acoustic capsule (pulse = smin(body, pulse, 20))
 * with live waveform bars for student voice grievances/feedback.
 */
export const VoiceNoteChamber: React.FC<VoiceNoteChamberProps> = ({
  recording,
  durationSec = 0,
  audioLevel = 0.5,
  onToggleRecord,
  label = 'Voice Feedback',
  style,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const level = useSharedValue(clampValue(audioLevel, 0, 1));

  useEffect(() => {
    const target = recording ? clampValue(audioLevel, 0.1, 1) : 0;
    level.value = reducedMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, LIQUID_SPRING);
  }, [recording, audioLevel, reducedMotion, level]);

  const capsuleStyle = useAnimatedStyle(() => {
    const breath = smin(1.06, 1 + level.value * 0.08, 20);
    return {
      transform: [{ scale: breath }],
    };
  });

  const mins = Math.floor(durationSec / 60);
  const secs = Math.floor(durationSec % 60);
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <Animated.View style={[capsuleStyle, style]}>
      <OpticalGlassSurface
        borderRadius={28}
        tone={recording ? 'vermilion' : 'porcelain'}
      >
        <RisingOrangeEmbers active={recording} count={5} />
        <View style={styles.row}>
          <Pressable
            onPress={() => {
              safeHaptics.impactMedium();
              onToggleRecord();
            }}
            accessibilityRole="button"
            accessibilityLabel={recording ? `Stop ${label}` : `Start ${label}`}
            accessibilityState={{ selected: recording }}
            style={[styles.micBtn, recording && styles.micBtnActive]}
          >
            <Text style={styles.micGlyph}>{recording ? '■' : '●'}</Text>
          </Pressable>

          <View style={styles.waveContainer} accessibilityElementsHidden>
            {BAR_WEIGHTS.map((weight, idx) => (
              <View
                key={idx}
                style={[
                  styles.waveBar,
                  {
                    height: recording
                      ? Math.max(6, 24 * weight * clampValue(audioLevel, 0.25, 1))
                      : 6,
                    backgroundColor: recording
                      ? WARM_LIQUID_PALETTE.vermilion
                      : isDark
                        ? '#E7E5E4'
                        : WARM_LIQUID_PALETTE.inkSecondary,
                  },
                ]}
              />
            ))}
          </View>

          <Text style={[styles.timer, isDark && { color: '#FFFFFF' }]}>{formattedTime}</Text>
        </View>
      </OpticalGlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 58,
    gap: 12,
  },
  micBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: WARM_LIQUID_PALETTE.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: WARM_LIQUID_PALETTE.vermilion,
  },
  micGlyph: {
    color: WARM_LIQUID_PALETTE.porcelain,
    fontSize: 16,
    fontWeight: '800',
  },
  waveContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    height: 28,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
  },
  timer: {
    marginRight: 8,
    fontSize: 14,
    fontWeight: '800',
    color: WARM_LIQUID_PALETTE.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
});

export default VoiceNoteChamber;
