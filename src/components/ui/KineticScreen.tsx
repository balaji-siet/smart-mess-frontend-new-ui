import React from 'react';
import { 
  StyleSheet, 
  View, 
  ScrollView, 
  SafeAreaView, 
  StatusBar, 
  Platform, 
  TouchableOpacity, 
  Text,
  ViewStyle 
} from 'react-native';
import { colors, radius, spacing, typography, shadows } from '../../theme/designTokens';
import { Icon, IconName } from './Icon';

interface KineticScreenProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  onBack?: () => void;
  scrollable?: boolean;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
}

export const KineticScreen: React.FC<KineticScreenProps> = ({
  children,
  title,
  subtitle,
  headerRight,
  onBack,
  scrollable = true,
  style,
  contentContainerStyle,
}) => {
  const showHeader = Boolean(title || onBack || headerRight);

  const headerContent = showHeader ? (
    <View style={styles.headerContainer}>
      <View style={styles.headerTopRow}>
        {onBack ? (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go Back"
          >
            <Icon name="arrow-left" size={18} color={colors.textOnDark} />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerPlaceholder} />
        )}

        {headerRight ? (
          <View style={styles.headerRightContainer}>{headerRight}</View>
        ) : (
          <View style={styles.headerPlaceholder} />
        )}
      </View>

      {title ? (
        <View style={styles.titleWrapper}>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <SafeAreaView style={[styles.safeArea, style]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primarySlate} />
      {headerContent}
      {scrollable ? (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flexOne, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.deepDark,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  flexOne: {
    flex: 1,
  },
  headerContainer: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 12 : 24,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPlaceholder: {
    width: 38,
    height: 38,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleWrapper: {
    marginTop: spacing.md,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.accentYellow,
    marginTop: 2,
  },
});

export default KineticScreen;
