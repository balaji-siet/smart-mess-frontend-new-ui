import React, { useRef } from 'react';
import {
  Animated,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableWithoutFeedback,
  StyleProp,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { safeHaptics } from '../utils/haptics';
import { useTheme } from '../context/ThemeContext';

export type GoldButtonVariant = 'primary' | 'secondary' | 'danger';

interface GoldButtonProps {
  title?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  variant?: GoldButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
  activeOpacity?: number;
  accessibilityLabel?: string;
}

export const GoldButton: React.FC<GoldButtonProps> = ({
  title,
  children,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon,
  accessibilityLabel,
}) => {
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled || loading) return;
    safeHaptics.impactLight();
    if (reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      damping: 20,
      stiffness: 400,
      mass: 0.5,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled || loading || reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      damping: 20,
      stiffness: 400,
      mass: 0.5,
    }).start();
  };

  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';
  const isDanger = variant === 'danger';

  const containerStyle = [
    styles.base,
    isPrimary && styles.primaryBase,
    isSecondary && [
      styles.secondaryBase,
      {
        backgroundColor: isDark ? 'rgba(18, 18, 20, 0.82)' : 'rgba(255, 255, 255, 0.72)',
        borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.85)',
      },
    ],
    isDanger && styles.dangerBase,
    (disabled || loading) && styles.disabled,
    style,
  ];

  const labelStyle = [
    styles.textBase,
    isPrimary && styles.primaryText,
    isSecondary && [
      styles.secondaryText,
      { color: isDark ? '#FFFFFF' : '#D94514' },
    ],
    isDanger && styles.dangerText,
    textStyle,
  ];

  const spinnerColor = '#FFFFFF';

  return (
    <TouchableWithoutFeedback
      delayPressIn={0}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      pressRetentionOffset={{ top: 16, bottom: 16, left: 16, right: 16 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      <Animated.View style={[containerStyle, { transform: [{ scale: scaleAnim }] }]}>
        {/* Primary Warm Ambient Orange Gradient + Specular Top Sheen */}
        {isPrimary && (
          <>
            <LinearGradient
              colors={['#D94514', '#E8531E', '#F26A21']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0.02)', 'transparent']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.6 }}
              style={[StyleSheet.absoluteFill, { height: '60%' }]}
              pointerEvents="none"
            />
          </>
        )}

        {/* Secondary Crystal-Clear Smoked Glass Gradient */}
        {isSecondary && (
          <LinearGradient
            colors={
              isDark
                ? ['rgba(28, 28, 32, 0.85)', 'rgba(18, 18, 20, 0.90)']
                : ['rgba(255, 255, 255, 0.82)', 'rgba(255, 255, 255, 0.68)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}

        {/* Danger Vermilion Specular Sheen */}
        {isDanger && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0.02)', 'transparent']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.6 }}
            style={[StyleSheet.absoluteFill, { height: '60%' }]}
            pointerEvents="none"
          />
        )}

        {loading ? (
          <ActivityIndicator size="small" color={spinnerColor} />
        ) : (
          <View style={styles.contentRow}>
            {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
            {title ? (
              <Text style={labelStyle} numberOfLines={1} ellipsizeMode="tail">
                {title}
              </Text>
            ) : null}
            {children}
          </View>
        )}
      </Animated.View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: smartMessGlassTheme.radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    overflow: 'hidden',
    position: 'relative',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    zIndex: 2,
  },
  iconWrap: {
    marginRight: 8,
  },
  primaryBase: {
    backgroundColor: '#E8531E',
    borderWidth: 1.2,
    borderTopColor: 'rgba(255, 255, 255, 0.28)',
    borderLeftColor: 'rgba(255, 255, 255, 0.18)',
    borderRightColor: 'rgba(217, 69, 20, 0.35)',
    borderBottomColor: 'rgba(217, 69, 20, 0.50)',
    shadowColor: '#D94514',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 6,
  },
  secondaryBase: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  dangerBase: {
    backgroundColor: '#D13B1C',
    borderWidth: 1.2,
    borderTopColor: 'rgba(255, 255, 255, 0.35)',
    borderLeftColor: 'rgba(255, 255, 255, 0.20)',
    borderRightColor: 'rgba(153, 27, 27, 0.45)',
    borderBottomColor: 'rgba(153, 27, 27, 0.55)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  disabled: {
    opacity: 0.5,
  },
  textBase: {
    fontFamily: 'sans-serif',
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondaryText: {
    color: '#D94514',
    fontWeight: '700',
  },
  dangerText: {
    color: '#FFFFFF',
  },
});

export default GoldButton;
