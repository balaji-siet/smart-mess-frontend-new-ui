import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/designTokens';

export type StatusPillType = 
  | 'online'
  | 'local'
  | 'offline'
  | 'unavailable'
  | 'pending'
  | 'syncing'
  | 'reserved'
  | 'not_reserved'
  | 'failed'
  | 'neutral';

interface StatusPillProps {
  label: string;
  type?: StatusPillType;
  size?: 'sm' | 'md';
  pulse?: boolean;
  style?: ViewStyle;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  type = 'neutral',
  size = 'md',
  style,
}) => {
  const getTheme = () => {
    switch (type) {
      case 'online':
        return {
          bg: colors.successBg,
          text: colors.success,
          dot: colors.success,
        };
      case 'local':
        return {
          bg: colors.accentYellowDim,
          text: colors.primaryDarkText === '#1E252B' ? '#9EA800' : colors.accentYellow,
          dot: colors.accentYellow,
        };
      case 'reserved':
        return {
          bg: colors.accentYellowDim,
          text: '#98A300',
          dot: colors.accentYellow,
        };
      case 'pending':
      case 'syncing':
        return {
          bg: colors.warningBg,
          text: colors.warning,
          dot: colors.warning,
        };
      case 'offline':
      case 'unavailable':
      case 'failed':
        return {
          bg: colors.errorBg,
          text: colors.error,
          dot: colors.error,
        };
      case 'not_reserved':
      case 'neutral':
      default:
        return {
          bg: 'rgba(148, 156, 161, 0.16)',
          text: colors.secondaryDarkText,
          dot: colors.textOnDarkMuted,
        };
    }
  };

  const theme = getTheme();

  return (
    <View
      style={[
        styles.container,
        size === 'sm' ? styles.sizeSm : styles.sizeMd,
        { backgroundColor: theme.bg },
        style,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: theme.dot }]} />
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: theme.text },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  sizeSm: {
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
  },
  sizeMd: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  textSm: {
    fontSize: typography.micro,
  },
  textMd: {
    fontSize: typography.caption,
  },
});

export default StatusPill;
