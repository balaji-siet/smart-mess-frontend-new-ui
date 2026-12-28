import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { LiquidCopyPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, getApiUrl } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const ServerConfigScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { user, apiUrl, setCustomApiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const [urlInput, setUrlInput] = useState(apiUrl);
  const [saving, setSaving] = useState(false);

  if (user?.role !== 'supervisor') {
    return (
      <GlassBackground style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <GlassCard style={{ padding: 20, width: '100%' }}>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>
              Supervisor Access Required
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 16 }}>
              Server Configuration is restricted to authenticated Mess Supervisors.
            </Text>
            <GoldButton
              title="Go Back"
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : null)}
              variant="primary"
            />
          </GlassCard>
        </View>
      </GlassBackground>
    );
  }

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await setCustomApiUrl(urlInput);
      Alert.alert('Success', 'Server URL updated successfully!');
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update server URL');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const defaultUrl = getApiUrl();
    setUrlInput(defaultUrl);
    await setCustomApiUrl('');
    Alert.alert('Reset', 'Server URL reset to default.');
  };

  return (
    <GlassBackground style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 16, 28),
            paddingBottom: Math.max(insets.bottom + 28, 40),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        overScrollMode="never"
        nestedScrollEnabled={true}
        decelerationRate="normal"
        scrollEventThrottle={16}
      >
        <View style={styles.headerRow}>
          {navigation?.canGoBack?.() ? (
            <TouchableOpacity
              style={[
                styles.backBtn,
                isDark && {
                  backgroundColor: "rgba(16, 14, 13, 0.78)",
                  borderColor: "rgba(255, 255, 255, 0.16)",
                  borderTopColor: "rgba(255, 255, 255, 0.16)",
                  borderLeftColor: "rgba(255, 255, 255, 0.16)",
                  borderRightColor: "rgba(255, 255, 255, 0.16)",
                  borderBottomColor: "rgba(255, 255, 255, 0.16)",
                  borderWidth: 1,
                },
              ]}
              onPress={() => navigation.goBack()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={[styles.backIcon, { color: isDark ? "#FFFFFF" : "#1A1918" }]}>‹</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.backBtnPlaceholder} />
          )}
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.eyebrow, { color: isDark ? "#F26A21" : "#D94514" }]}>NETWORK GATEWAY</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header" numberOfLines={1}>
              Server Configuration
            </Text>
          </View>
          <View style={styles.backBtnPlaceholder} />
        </View>

        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Configure the Backend API base URL used for network requests throughout the SMART MESS application.
        </Text>

        <GlassCard style={styles.configCard} strong>
          <Text style={[styles.label, { color: colors.textMuted }]}>BACKEND API BASE URL</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? "#F26A21" : "#FFFFFF",
                color: isDark ? "#000000" : "#1A1918",
                borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.12)",
              },
            ]}
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="https://bava-backend.onrender.com/api"
            placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            cursorColor={isDark ? "#000000" : smartMessGlassTheme.colors.warmOrange}
            selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
            accessibilityLabel="Backend API Base URL input"
          />

          <View style={styles.defaultRow}>
            <Text style={[styles.hint, { color: colors.textMuted }]} numberOfLines={2}>
              Default: {getApiUrl()}
            </Text>
            <LiquidCopyPill
              valueToCopy={urlInput || getApiUrl()}
              label="Copy URL"
              copiedLabel="✓ Copied"
              onCopy={(val) => setUrlInput(val)}
            />
          </View>

          <GoldButton
            title="Save Configuration"
            onPress={handleSave}
            loading={saving}
            variant="primary"
            style={styles.actionBtn}
            accessibilityLabel="Save server configuration"
          />

          <GoldButton
            title="Reset to Default"
            onPress={handleReset}
            variant="secondary"
            style={styles.resetBtn}
            accessibilityLabel="Reset server URL to default"
          />
        </GlassCard>
      </ScrollView>
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    width: 48,
    height: 48,
    minWidth: 48,
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderLeftColor: 'rgba(255, 255, 255, 0.85)',
    borderRightColor: 'rgba(255, 255, 255, 0.85)',
    borderBottomColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPlaceholder: {
    width: 48,
    height: 48,
  },
  backIcon: {
    fontFamily: 'sans-serif',
    fontSize: 26,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#1A1918',
    fontWeight: '500',
  },
  headerTitleWrap: {
    flex: 1,
    flexShrink: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  eyebrow: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#D94514',
    marginBottom: 2,
  },
  title: {
    fontFamily: 'sans-serif',
    fontSize: 22,
    lineHeight: 28,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    color: '#1A1918',
    flexShrink: 1,
  },
  description: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    color: '#A8A29E',
    marginBottom: 20,
    lineHeight: 20,
    textAlign: 'center',
  },
  configCard: {
    padding: 20,
    marginBottom: 20,
  },
  label: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#A8A29E',
    marginBottom: 8,
  },
  input: {
    ...smartMessGlassTheme.input,
    backgroundColor: '#FFFFFF',
    color: '#1A1918',
    borderWidth: 1,
    borderColor: 'rgba(26, 25, 24, 0.12)',
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 50,
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: 'center',
    marginBottom: 12,
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 20,
  },
  hint: {
    flex: 1,
    flexShrink: 1,
    fontFamily: Platform.select({ android: 'monospace', ios: 'Courier', default: 'monospace' }),
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    color: '#A8A29E',
  },
  actionBtn: {
    marginBottom: 12,
  },
  resetBtn: {
    marginBottom: 0,
  },
});

export default ServerConfigScreen;
