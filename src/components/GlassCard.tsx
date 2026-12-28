import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { safeHaptics } from '../utils/haptics';
import { useTheme } from '../context/ThemeContext';

export interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
  delay?: number;
  onPress?: () => void;
  activeOpacity?: number;
  variant?: 'primary' | 'secondary' | 'compact';
  accessibilityLabel?: string;
}

const LAYOUT_KEYS = [
  'padding', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'paddingHorizontal', 'paddingVertical', 'paddingStart', 'paddingEnd',
  'flexDirection', 'alignItems', 'justifyContent', 'gap', 'rowGap', 'columnGap', 'flexWrap',
];

/** Split consumer style: padding/layout go to the content wrapper so the glass
 *  surface (blur + tint) fills the full card instead of an inset inner box. */
export const splitGlassStyle = (style: any) => {
  const flat: any = StyleSheet.flatten(style) || {};
  const outer: any = {};
  const inner: any = {};
  Object.keys(flat).forEach((k) => {
    if (LAYOUT_KEYS.includes(k)) inner[k] = flat[k];
    else outer[k] = flat[k];
  });
  return { outer, inner };
};

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  strong = false,
  delay = 0,
  onPress,
  activeOpacity = 0.85,
  variant,
  accessibilityLabel,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const fadeAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const slideAnim = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;

  useEffect(() => {
    if (reducedMotion) {
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 280,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, delay, reducedMotion]);

  const isStrong = strong || variant === 'primary';
  const isCompact = variant === 'compact';
  const { outer, inner } = splitGlassStyle(style);
  const cardRadius = isCompact ? smartMessGlassTheme.radius.lg : smartMessGlassTheme.radius.card;

  const containerThemeStyle = useMemo<ViewStyle>(
    () =>
      isDark
        ? {
            backgroundColor: 'rgba(16, 14, 13, 0.64)',
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.34)',
            borderLeftColor: 'rgba(255, 255, 255, 0.34)',
            borderRightColor: 'rgba(255, 158, 87, 0.22)',
            borderBottomColor: 'rgba(255, 158, 87, 0.22)',
            shadowColor: '#000000',
            shadowOpacity: isStrong ? 0.42 : 0.34,
            ...(Platform.OS === 'android' ? { shadowOpacity: 0, elevation: 0 } : {}),
          }
        : {
            backgroundColor: 'rgba(255, 255, 255, 0.44)',
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.96)',
            borderLeftColor: 'rgba(255, 255, 255, 0.96)',
            borderRightColor: 'rgba(255, 255, 255, 0.42)',
            borderBottomColor: 'rgba(255, 255, 255, 0.42)',
            shadowColor: '#5C2818',
            shadowOpacity: isStrong ? 0.16 : 0.12,
            ...(Platform.OS === 'android' ? { shadowOpacity: 0, elevation: 0 } : {}),
          },
    [isDark, isStrong]
  );

  const radiusStyle = useMemo<ViewStyle>(() => ({ borderRadius: cardRadius }), [cardRadius]);

  const cardStyle = [
    styles.base,
    radiusStyle,
    containerThemeStyle,
    isStrong ? styles.strongBase : styles.normalBase,
    outer,
  ];

  const snellColors = useMemo<readonly [string, string, string]>(
    () =>
      isDark
        ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 158, 87, 0.10)']
        : ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0.04)', 'rgba(242, 106, 33, 0.10)'],
    [isDark]
  );

  const content = (
    <>
      {/* Single Optical Sheen (diagonal specular glint + faint chromatic prism edge whisper) */}
      <LinearGradient
        colors={snellColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      {/* Card Content (single continuous glass surface, transparent wrapper) */}
      <View
        style={[
          styles.contentWrap,
          { backgroundColor: 'transparent', borderWidth: 0 },
          inner,
          isCompact && { flex: 1 },
        ]}
        pointerEvents="box-none"
      >
        {children}
      </View>
    </>
  );

  if (onPress) {
    return (
      <Animated.View
        style={[
          cardStyle,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            safeHaptics.impactLight();
            onPress();
          }}
          activeOpacity={activeOpacity}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={[styles.touchable, isCompact && { flex: 1 }]}
        >
          {content}
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        cardStyle,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      {content}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1.25,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(242, 106, 33, 0.26)',
    borderBottomColor: 'rgba(255, 255, 255, 0.22)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 0,
    zIndex: 10,
  },
  normalBase: {},
  strongBase: {
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 0,
  },
  topMeniscusSheen: {
    position: 'absolute',
    top: 1,
    left: 20,
    right: 20,
    height: 1.5,
    borderRadius: 1,
  },
  bottomMeniscusSheen: {
    position: 'absolute',
    bottom: 1,
    left: 24,
    right: 24,
    height: 1.5,
    borderRadius: 1,
  },
  contentWrap: {
    width: '100%',
  },
  touchable: {
    width: '100%',
    minHeight: 48,
  },
});

export default GlassCard;
