import React from 'react';
import { StyleSheet, View, Text, ActivityIndicator, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography, shadows } from '../../theme/designTokens';

interface LoadingCardProps {
  message?: string;
  style?: ViewStyle;
}

export const LoadingCard: React.FC<LoadingCardProps> = ({
  message = 'Loading data...',
  style,
}) => {
  return (
    <View style={[styles.card, shadows.subtle, style]}>
      <ActivityIndicator size="small" color={colors.accentYellow} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.smallCard,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
    marginVertical: spacing.md,
  },
  message: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.textOnDarkMuted,
    marginTop: spacing.sm,
    letterSpacing: 0.3,
  },
});

export default LoadingCard;
