import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, shadows } from '../../theme/designTokens';

interface PremiumCardProps {
  children: React.ReactNode;
  variant?: 'light' | 'pure' | 'dark' | 'deepest';
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  noPadding?: boolean;
}

export const PremiumCard: React.FC<PremiumCardProps> = ({
  children,
  variant = 'pure',
  style,
  contentStyle,
  noPadding = false,
}) => {
  const getCardStyle = () => {
    switch (variant) {
      case 'light':
        return {
          backgroundColor: colors.lightSurface,
          borderColor: colors.subtleBorderLight,
          borderWidth: 1,
        };
      case 'dark':
        return {
          backgroundColor: colors.deepDark,
          borderColor: colors.subtleBorderDark,
          borderWidth: 1,
        };
      case 'deepest':
        return {
          backgroundColor: colors.deepestDark,
          borderColor: colors.subtleBorderDark,
          borderWidth: 1,
        };
      case 'pure':
      default:
        return {
          backgroundColor: colors.pureSurface,
          borderColor: colors.subtleBorderLight,
          borderWidth: 1,
        };
    }
  };

  return (
    <View
      style={[
        styles.base,
        getCardStyle(),
        shadows.subtle,
        !noPadding && styles.defaultPadding,
        style,
      ]}
    >
      <View style={contentStyle}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.card, // 28
    overflow: 'hidden',
  },
  defaultPadding: {
    padding: spacing.xl, // 28
  },
});

export default PremiumCard;
