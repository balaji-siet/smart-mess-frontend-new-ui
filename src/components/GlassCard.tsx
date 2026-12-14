import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { safeHaptics } from '../utils/haptics';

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

  const cardStyle = [
    styles.base,
    { borderRadius: cardRadius },
    isStrong ? styles.strongBase : styles.normalBase,
    outer,
  ];

  const content = (
    <>
      {/* 1. Native Light BlurView */}
      <BlurView
        intensity={Platform.OS === 'android' ? (isStrong ? 50 : 36) : (isStrong ? 60 : 42)}
        tint="light"
        style={StyleSheet.absoluteFill}
      />

      {/* 2. Translucent Frosted-Porcelain Core */}
      <View
        style={[
          StyleSheet.absoluteFill,
          isStrong ? styles.strongTint : styles.normalTint,
        ]}
        pointerEvents="none"
      />

      {/* 3. Inner Top Highlight + Warm Peach Bottom Refraction Bevel */}
      <LinearGradient
        colors={[
          'rgba(255, 255, 255, 0.55)',
          'rgba(255, 255, 255, 0.06)',
          'rgba(217, 119, 69, 0.18)',
        ]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* 4. 1.5px Snell Specular Rim (IOR 1.50) */}
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.92)', 'rgba(255, 255, 255, 0.18)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.snellRimOuter, { borderRadius: cardRadius }]}
        pointerEvents="none"
      >
        <View
          style={[
            styles.snellRimMask,
            { borderRadius: Math.max(0, cardRadius - 1.5) },
          ]}
        />
      </LinearGradient>

      {/* 5. Warm Peach Inner Bottom Bevel Line */}
      <View style={styles.bottomPeachBevel} pointerEvents="none" />

      {/* 6. Card Content */}
      <View style={[styles.contentWrap, inner, isCompact && { flex: 1 }]}>{children}</View>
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
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
    zIndex: 10,
  },
  normalBase: {},
  strongBase: {
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 28,
    elevation: 8,
  },
  normalTint: {
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
  },
  strongTint: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  snellRimOuter: {
    ...StyleSheet.absoluteFillObject,
    padding: 1.5,
    opacity: 0.55,
  },
  snellRimMask: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  bottomPeachBevel: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: 'rgba(217, 119, 69, 0.18)',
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
