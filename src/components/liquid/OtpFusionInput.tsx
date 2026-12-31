import React, { useEffect, useRef } from 'react';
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
  interpolateColor,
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
  CompletionOrangeAshes,
  LIQUID_SPRING,
  OpticalGlassSurface,
  smin,
  WARM_LIQUID_PALETTE,
} from './liquidTheme';

export interface OtpFusionInputProps {
  length?: number;
  value: string;
  onChange: (code: string) => void;
  onComplete?: (code: string) => void;
  verified?: boolean;
  error?: boolean;
  verifiedLabel?: string;
  showCode?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * 2. OtpFusionInput (otp.js)
 * Smoked-glass digit tiles merging via smin into one capsule on completion
 * and morphing into a ✓ Verified warm orange pill.
 */
export const OtpFusionInput: React.FC<OtpFusionInputProps> = ({
  length = 4,
  value,
  onChange,
  onComplete,
  verified = false,
  error = false,
  verifiedLabel = '✓ Verified',
  showCode = true,
  style,
  accessibilityLabel = 'One-time passcode input',
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<TextInput>(null);
  const sanitized = value.replace(/[^0-9]/g, '').slice(0, length);
  const isComplete = sanitized.length === length;

  const fusionProgress = useSharedValue(0);
  const verifiedProgress = useSharedValue(0);

  useEffect(() => {
    const targetFusion = isComplete ? 1 : 0;
    const targetVerified = verified ? 1 : 0;
    if (reducedMotion) {
      fusionProgress.value = withTiming(targetFusion, { duration: 0 });
      verifiedProgress.value = withTiming(targetVerified, { duration: 0 });
    } else {
      fusionProgress.value = withSpring(targetFusion, LIQUID_SPRING);
      verifiedProgress.value = withSpring(targetVerified, LIQUID_SPRING);
    }

    if (verified) {
      safeHaptics.notificationSuccess();
    }
  }, [isComplete, verified, reducedMotion, fusionProgress, verifiedProgress]);

  const handleTextChange = (text: string) => {
    const next = text.replace(/[^0-9]/g, '').slice(0, length);
    if (next.length > sanitized.length) {
      safeHaptics.selection();
    }
    onChange(next);
    if (next.length === length && onComplete) {
      onComplete(next);
    }
  };

  const containerStyle = useAnimatedStyle(() => {
    const gapMerge = smin(6, 6 * (1 - fusionProgress.value), 4);
    const scale = 1 - verifiedProgress.value * 0.02;
    return {
      gap: Math.max(gapMerge, 2),
      transform: [{ scale }],
    };
  });

  const verifiedPillStyle = useAnimatedStyle(() => ({
    opacity: verifiedProgress.value,
    transform: [{ scale: 0.92 + verifiedProgress.value * 0.08 }],
  }));

  const tilesRowStyle = useAnimatedStyle(() => ({
    opacity: 1 - verifiedProgress.value,
  }));

  const fusedBorderStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      verifiedProgress.value,
      [0, 1],
      [
        error ? WARM_LIQUID_PALETTE.vermilionSoft : '#F26A21',
        WARM_LIQUID_PALETTE.warmOrange,
      ],
    );
    return {
      backgroundColor: bg,
      borderRadius: 16 + fusionProgress.value * 12,
    };
  });

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.touchWrap, style]}
    >
      <CompletionOrangeAshes trigger={sanitized.length === length ? 1 : 0} />
      <TextInput
        ref={inputRef}
        value={sanitized}
        onChangeText={handleTextChange}
        keyboardType="number-pad"
        maxLength={length}
        caretHidden
        accessibilityLabel={accessibilityLabel}
        style={styles.hiddenInput}
      />

      <OpticalGlassSurface borderRadius={28} style={styles.surface}>
        <Animated.View style={[styles.innerStage, fusedBorderStyle]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, verifiedPillStyle]}
            pointerEvents="none"
          >
            <LinearGradient
              colors={WARM_LIQUID_PALETTE.ambientOrangeGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View style={[styles.tilesRow, containerStyle, tilesRowStyle]}>
            {Array.from({ length }).map((_, idx) => {
              const digit = sanitized[idx] ?? '';
              const isFocused = !isComplete && idx === sanitized.length;
              return (
                <View
                  key={idx}
                  style={[
                    styles.digitTile,
                    isDark && styles.digitTileDark,
                    isFocused && styles.digitTileFocused,
                    error && styles.digitTileError,
                    isComplete && styles.digitTileFused,
                  ]}
                >
                  <Text style={[styles.digitText, isDark && styles.digitTextDark]}>
                    {digit ? (showCode ? digit : '•') : '•'}
                  </Text>
                </View>
              );
            })}
          </Animated.View>

          <Animated.View
            style={[styles.verifiedOverlay, verifiedPillStyle]}
            pointerEvents="none"
          >
            <Text style={styles.verifiedText}>{verifiedLabel}</Text>
          </Animated.View>
        </Animated.View>
      </OpticalGlassSurface>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  touchWrap: {
    minHeight: 56,
    minWidth: 200,
    alignSelf: 'stretch',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  surface: {
    minHeight: 56,
  },
  innerStage: {
    minHeight: 58,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F26A21',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  tilesRow: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  digitTile: {
    flex: 1,
    minWidth: 0,
    maxWidth: 48,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#0D0D0D',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitTileDark: {
    backgroundColor: '#0D0D0D',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  digitTileFocused: {
    borderColor: '#FFFFFF',
    backgroundColor: '#1A1918',
  },
  digitTileError: {
    borderColor: WARM_LIQUID_PALETTE.vermilion,
    backgroundColor: WARM_LIQUID_PALETTE.vermilionSoft,
  },
  digitTileFused: {
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  digitText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  digitTextDark: {
    color: '#FFFFFF',
  },
  verifiedOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});

export default OtpFusionInput;
