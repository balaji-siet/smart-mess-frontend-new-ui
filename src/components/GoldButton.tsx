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
  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled || loading) return;
    safeHaptics.impactLight();
    if (reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled || loading || reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';
  const isDanger = variant === 'danger';

  const containerStyle = [
    styles.base,
    isPrimary && styles.primaryBase,
    isSecondary && styles.secondaryBase,
    isDanger && styles.dangerBase,
    (disabled || loading) && styles.disabled,
    style,
  ];

  const labelStyle = [
    styles.textBase,
    isPrimary && styles.primaryText,
    isSecondary && styles.secondaryText,
    isDanger && styles.dangerText,
    textStyle,
  ];

  const spinnerColor = isSecondary ? '#1A1918' : '#FFFFFF';

  return (
    <TouchableWithoutFeedback
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      <Animated.View style={[containerStyle, { transform: [{ scale: scaleAnim }] }]}>
        {/* Primary Matte Obsidian Specular Top Sheen */}
        {isPrimary && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)', 'transparent']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.6 }}
            style={[StyleSheet.absoluteFill, { height: '60%' }]}
            pointerEvents="none"
          />
        )}

        {/* Secondary Glossy White-Pearl Gradient */}
        {isSecondary && (
          <LinearGradient
            colors={['#FFFFFF', '#F5F2EE']}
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
            {title ? <Text style={labelStyle}>{title}</Text> : null}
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
    paddingHorizontal: 20,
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
    zIndex: 2,
  },
  iconWrap: {
    marginRight: 8,
  },
  primaryBase: {
    backgroundColor: '#242426',
    borderWidth: 1.2,
    borderTopColor: 'rgba(255, 255, 255, 0.22)',
    borderLeftColor: 'rgba(255, 255, 255, 0.14)',
    borderRightColor: 'rgba(26, 25, 24, 0.30)',
    borderBottomColor: 'rgba(26, 25, 24, 0.45)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  secondaryBase: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.75)',
    borderRightColor: 'rgba(26, 25, 24, 0.08)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
    shadowColor: '#5C2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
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
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondaryText: {
    color: '#1A1918',
  },
  dangerText: {
    color: '#FFFFFF',
  },
});

export default GoldButton;
