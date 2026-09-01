import React, { useRef } from 'react';
import {
  StyleSheet,
  Text,
  Animated,
  Pressable,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/designTokens';

interface MealPillProps {
  label: string;
  count?: number | string;
  status?: string;
  isSelected: boolean;
  onPress: () => void;
  style?: ViewStyle;
}

export const MealPill: React.FC<MealPillProps> = ({
  label,
  count,
  status,
  isSelected,
  onPress,
  style,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 30,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        style={[
          styles.container,
          isSelected ? styles.selectedContainer : styles.unselectedContainer,
        ]}
      >
        <Text
          style={[
            styles.labelText,
            isSelected ? styles.selectedLabelText : styles.unselectedLabelText,
          ]}
        >
          {label}
        </Text>

        {count !== undefined && (
          <View
            style={[
              styles.badge,
              isSelected ? styles.selectedBadge : styles.unselectedBadge,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                isSelected ? styles.selectedBadgeText : styles.unselectedBadgeText,
              ]}
            >
              {count}
            </Text>
          </View>
        )}

        {status && (
          <Text
            style={[
              styles.statusText,
              isSelected ? styles.selectedStatusText : styles.unselectedStatusText,
            ]}
          >
            {status}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderWidth: 1,
  },
  selectedContainer: {
    backgroundColor: colors.accentYellow,
    borderColor: colors.accentYellow,
  },
  unselectedContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: colors.subtleBorderDark,
  },
  labelText: {
    fontSize: typography.body,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  selectedLabelText: {
    color: colors.primaryDarkText,
  },
  unselectedLabelText: {
    color: colors.textOnDark,
  },
  badge: {
    marginLeft: spacing.xs,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  selectedBadge: {
    backgroundColor: 'rgba(30, 37, 43, 0.12)',
  },
  unselectedBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  badgeText: {
    fontSize: typography.caption,
    fontWeight: '800',
  },
  selectedBadgeText: {
    color: colors.primaryDarkText,
  },
  unselectedBadgeText: {
    color: colors.textOnDark,
  },
  statusText: {
    marginLeft: spacing.xs,
    fontSize: typography.micro,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  selectedStatusText: {
    color: colors.primaryDarkText,
  },
  unselectedStatusText: {
    color: colors.textOnDarkMuted,
  },
});

export default MealPill;
