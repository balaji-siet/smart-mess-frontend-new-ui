import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { LiquidCopyPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, getApiUrl } from '../context/AuthContext';

const ServerConfigScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { apiUrl, setCustomApiUrl } = useAuth();
  const [urlInput, setUrlInput] = useState(apiUrl);
  const [saving, setSaving] = useState(false);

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
      >
        <View style={styles.headerRow}>
          {navigation?.canGoBack?.() ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backIcon}>‹</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.backBtnPlaceholder} />
          )}
          <View style={styles.headerTitleWrap}>
            <Text style={styles.eyebrow}>NETWORK GATEWAY</Text>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              Server Configuration
            </Text>
          </View>
          <View style={styles.backBtnPlaceholder} />
        </View>

        <Text style={styles.description}>
          Configure the Backend API base URL used for network requests throughout the SMART MESS application.
        </Text>

        <GlassCard style={styles.configCard} strong>
          <Text style={styles.label}>BACKEND API BASE URL</Text>
          <TextInput
            style={styles.input}
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="https://bava-backend.onrender.com/api"
            placeholderTextColor={smartMessGlassTheme.colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            cursorColor={smartMessGlassTheme.colors.warmOrange}
            selectionColor="rgba(232, 83, 30, 0.25)"
            accessibilityLabel="Backend API Base URL input"
          />

          <View style={styles.defaultRow}>
            <Text style={styles.hint} numberOfLines={2}>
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
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.92)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomColor: 'rgba(217, 119, 69, 0.18)',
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
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#E8531E',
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
    color: '#6A6663',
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
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#6A6663',
    marginBottom: 8,
  },
  input: {
    ...smartMessGlassTheme.input,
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
    fontSize: 11,
    lineHeight: 16,
    includeFontPadding: false,
    color: '#6A6663',
  },
  actionBtn: {
    marginBottom: 12,
  },
  resetBtn: {
    marginBottom: 0,
  },
});

export default ServerConfigScreen;
