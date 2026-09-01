import React from 'react';
import { StyleSheet, View, Text, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography, shadows } from '../../theme/designTokens';

interface MetricCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  accentColor?: string;
  variant?: 'light' | 'dark';
  style?: ViewStyle;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subValue,
  accentColor = colors.accentYellow,
  variant = 'light',
  style,
}) => {
  const isDark = variant === 'dark';

  return (
    <View
      style={[
        styles.card,
        isDark ? styles.cardDark : styles.cardLight,
        shadows.subtle,
        style,
      ]}
    >
      <Text style={[styles.label, isDark ? styles.labelDark : styles.labelLight]}>
        {label.toUpperCase()}
      </Text>
      <Text
        style={[
          styles.value,
          { color: isDark ? colors.textOnDark : colors.primaryDarkText },
        ]}
      >
        {value}
      </Text>
      {subValue ? (
        <Text style={[styles.subValue, { color: accentColor }]}>
          {subValue}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.smallCard,
    padding: spacing.md,
    minHeight: 88,
    justifyContent: 'center',
    borderWidth: 1,
  },
  cardLight: {
    backgroundColor: colors.pureSurface,
    borderColor: colors.subtleBorderLight,
  },
  cardDark: {
    backgroundColor: colors.deepDark,
    borderColor: colors.subtleBorderDark,
  },
  label: {
    fontSize: typography.micro,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  labelLight: {
    color: colors.secondaryDarkText,
  },
  labelDark: {
    color: colors.textOnDarkMuted,
  },
  value: {
    fontSize: typography.metric,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  subValue: {
    fontSize: typography.caption,
    fontWeight: '700',
    marginTop: 2,
  },
});

export default MetricCard;
