import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, Platform } from 'react-native';
import { useAuth, getApiUrl } from '../context/AuthContext';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';

export const ServerConfigScreen = ({ navigation }: any) => {
  const { apiUrl, setCustomApiUrl } = useAuth();
  const [urlInput, setUrlInput] = useState(apiUrl);

  const handleSave = async () => {
    try {
      await setCustomApiUrl(urlInput);
      Alert.alert('Success', 'Server URL updated successfully!');
      if (navigation?.canGoBack && navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update server URL');
    }
  };

  const handleReset = async () => {
    const defaultUrl = getApiUrl();
    setUrlInput(defaultUrl);
    await setCustomApiUrl('');
    Alert.alert('Reset', 'Server URL reset to default.');
  };

  return (
    <View style={styles.screenWrapper}>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>NETWORK ROUTING</Text>
          </View>
          <Text style={styles.headerTitle}>Server Gateway</Text>
          <Text style={styles.headerSubtitle}>
            Configure the base API endpoint used for SMART MESS requests
          </Text>
        </View>

        <View style={styles.mainContent}>
          <View style={[styles.card, shadows.medium]}>
            <Text style={styles.inputLabel}>Backend API Gateway URL</Text>
            <TextInput
              style={styles.roundedInput}
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="https://bava-backend.onrender.com/api"
              placeholderTextColor="#9EA6AB"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.hintText}>
              Default: {getApiUrl()}
            </Text>

            <PillButton
              label="SAVE CONFIGURATION"
              onPress={handleSave}
              variant="accent"
              size="lg"
              style={{ marginTop: spacing.md }}
            />

            <PillButton
              label="Reset to Default"
              onPress={handleReset}
              variant="dark"
              size="sm"
              style={{ marginTop: spacing.sm }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
  },
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  badgePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    alignSelf: 'flex-start',
    marginBottom: spacing.xs,
  },
  badgePillText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  card: {
    backgroundColor: colors.pureSurface,
    borderRadius: radius.card,
    padding: spacing.xl,
  },
  inputLabel: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginBottom: spacing.xs,
  },
  roundedInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  hintText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 6,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});

export default ServerConfigScreen;
