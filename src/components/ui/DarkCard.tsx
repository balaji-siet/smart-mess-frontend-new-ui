import React from 'react';
import { StyleSheet, View, Text, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography, shadows } from '../../theme/designTokens';

interface DarkCardProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  style?: ViewStyle;
}

export const DarkCard: React.FC<DarkCardProps> = ({
  children,
  title,
  subtitle,
  headerRight,
  style,
}) => {
  return (
    <View style={[styles.card, shadows.medium, style]}>
      {title || headerRight ? (
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {headerRight}
        </View>
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.deepDark, // #272E37
    borderRadius: radius.card, // 28
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '600',
  },
});

export default DarkCard;
