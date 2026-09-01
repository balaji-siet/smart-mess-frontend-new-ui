import React from 'react';
import { StyleSheet, View, Text, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography, shadows } from '../../theme/designTokens';
import { Icon, IconName } from './Icon';

interface EmptyStateCardProps {
  icon?: IconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
  style?: ViewStyle;
}

export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  icon = 'utensils',
  title,
  description,
  action,
  style,
}) => {
  return (
    <View style={[styles.card, shadows.subtle, style]}>
      <View style={styles.iconCircle}>
        <Icon name={icon} size={24} color={colors.accentYellow} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {action ? <View style={styles.actionContainer}>{action}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.card,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
    marginVertical: spacing.md,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(241, 255, 0, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    textAlign: 'center',
  },
  description: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  actionContainer: {
    marginTop: spacing.lg,
  },
});

export default EmptyStateCard;
