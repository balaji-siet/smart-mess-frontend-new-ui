import React, { useRef } from 'react';
import {
  Text,
  Animated,
  Pressable,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/designTokens';

interface PillButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'accent' | 'dark' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  testID?: string;
}

export const PillButton: React.FC<PillButtonProps> = ({
  label,
  onPress,
  variant = 'accent',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  style,
  textStyle,
  testID,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 30,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 25,
      bounciness: 4,
    }).start();
  };

  const getContainerStyle = () => {
    switch (variant) {
      case 'accent':
        return styles.accentContainer;
      case 'dark':
        return styles.darkContainer;
      case 'outline':
        return styles.outlineContainer;
      case 'danger':
        return styles.dangerContainer;
      case 'ghost':
        return styles.ghostContainer;
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'accent':
        return styles.accentText;
      case 'dark':
        return styles.darkText;
      case 'outline':
        return styles.outlineText;
      case 'danger':
        return styles.dangerText;
      case 'ghost':
        return styles.ghostText;
    }
  };

  const getSizeStyle = () => {
    switch (size) {
      case 'sm':
        return styles.sizeSm;
      case 'lg':
        return styles.sizeLg;
      case 'md':
      default:
        return styles.sizeMd;
    }
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[
          styles.base,
          getContainerStyle(),
          getSizeStyle(),
          disabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'accent' ? colors.primaryDarkText : colors.textOnDark}
          />
        ) : (
          <>
            {icon}
            <Text style={[styles.baseText, getTextStyle(), textStyle]}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44, // Accessibility touch target
    paddingHorizontal: spacing.xl,
  },
  baseText: {
    fontSize: typography.body,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  // Variants
  accentContainer: {
    backgroundColor: colors.accentYellow,
  },
  accentText: {
    color: colors.primaryDarkText,
  },
  darkContainer: {
    backgroundColor: colors.deepDark,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  darkText: {
    color: colors.textOnDark,
  },
  outlineContainer: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.accentYellow,
  },
  outlineText: {
    color: colors.accentYellow,
  },
  dangerContainer: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: colors.error,
  },
  dangerText: {
    color: colors.error,
  },
  ghostContainer: {
    backgroundColor: 'transparent',
  },
  ghostText: {
    color: colors.textOnDarkMuted,
  },
  // Sizes
  sizeSm: {
    minHeight: 38,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  sizeMd: {
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  sizeLg: {
    minHeight: 56,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  disabled: {
    opacity: 0.5,
  },
});

export default PillButton;
