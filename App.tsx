import React, { useEffect, useState } from 'react';
import { View, Platform, StatusBar, StyleSheet, Text, TextInput } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

if (Platform.OS === 'android') {
  Notifications.setNotificationChannelAsync('smart-mess-alerts', {
    name: 'SMART MESS Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    enableVibrate: true,
  }).catch(() => {});
}
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';

import { SocketProvider } from './src/context/SocketContext';
import AppNavigator from './src/navigation/AppNavigator';
import { NetworkStatusBanner } from './src/components/NetworkStatusBanner';
import { offlineSyncService } from './src/services/offlineSyncService';
import { notificationService } from './src/services/notificationService';
import { CANONICAL_RENDER_API_URL } from './src/services/ApiService';
import { UpdateAvailableModal } from './src/components/UpdateAvailableModal';
import { AppErrorBoundary } from './src/components/ErrorBoundary';

// Enforce standard clean sans-serif typography across Android to prevent system cursive fonts
if (Platform.OS === 'android') {
  if ((Text as any).defaultProps == null) {
    (Text as any).defaultProps = {};
  }
  (Text as any).defaultProps.style = { fontFamily: 'sans-serif' };

  if ((TextInput as any).defaultProps == null) {
    (TextInput as any).defaultProps = {};
  }
  (TextInput as any).defaultProps.style = { fontFamily: 'sans-serif' };
}

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
  },
};

function isVersionNewer(candidate: string, current: string): boolean {
  const parse = (v: string) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(candidate);
  const b = parse(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

export default function App() {
  const [updateInfo, setUpdateInfo] = useState<{
    visible: boolean;
    latestVersion: string;
    releaseNotes: string;
    apkUrl: string;
    forceUpdate: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const checkAppVersion = async () => {
      try {
        const res = await fetch(`${CANONICAL_RENDER_API_URL}/app-version`);
        if (!res.ok) return;
        const data = await res.json();
        const latestVersion = typeof data?.latestVersion === 'string' ? data.latestVersion.trim() : '';
        const apkUrl = typeof data?.apkUrl === 'string' ? data.apkUrl.trim() : '';
        const minVersion = typeof data?.minVersion === 'string' ? data.minVersion.trim() : '';
        const releaseNotes = typeof data?.releaseNotes === 'string' ? data.releaseNotes.trim() : '';
        const installedVersion = Constants.expoConfig?.version || '9.0.0';

        if (!cancelled && latestVersion && apkUrl && isVersionNewer(latestVersion, installedVersion)) {
          const forceUpdate = Boolean(minVersion && isVersionNewer(minVersion, installedVersion));
          setUpdateInfo({
            visible: true,
            latestVersion,
            releaseNotes,
            apkUrl,
            forceUpdate,
          });
        }
      } catch {
        // Silent fail when offline or endpoint unavailable
      }
    };
    checkAppVersion();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    // Initialize offline database and sync engine
    offlineSyncService.init().catch((err: any) => {
      console.warn('[App] OfflineSyncService init error:', err);
    });

    // Initialize notification channels
    notificationService.initNotificationChannelsAsync().catch((err: any) => {
      console.warn('[App] NotificationService init error:', err);
    });

    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const styleId = 'ssm-colorful-motion';
    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      body {
        margin: 0;
        background-color: #F7F4F0 !important;
        background-image: linear-gradient(180deg, #F7F4F0 0%, #EFECE8 100%) !important;
        min-height: 100vh;
      }
    `;
    document.head.appendChild(style);
  }, []);

  const AppInner = () => {
    const { isDark } = useTheme();
    return (
      <View style={[appStyles.rootContainer, { backgroundColor: isDark ? '#050505' : '#F3F0EC' }]}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={isDark ? '#050505' : '#F3F0EC'}
        />
        <SafeAreaProvider>
          <NavigationContainer theme={navTheme}>
            <AuthProvider>
              <SocketProvider>
                <AppNavigator />
                {updateInfo && (
                  <UpdateAvailableModal
                    visible={updateInfo.visible}
                    latestVersion={updateInfo.latestVersion}
                    releaseNotes={updateInfo.releaseNotes}
                    apkUrl={updateInfo.apkUrl}
                    forceUpdate={updateInfo.forceUpdate}
                    onLater={() =>
                      setUpdateInfo((prev) => (prev ? { ...prev, visible: false } : null))
                    }
                  />
                )}
              </SocketProvider>
            </AuthProvider>
          </NavigationContainer>
        </SafeAreaProvider>
      </View>
    );
  };

  if (Platform.OS === 'web') {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <View style={webStyles.webContainer}>
            <AppInner />
          </View>
        </ThemeProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <AppErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <AppInner />
        </ThemeProvider>
      </GestureHandlerRootView>
    </AppErrorBoundary>
  );
}

const appStyles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#F7F4F0',
  },
});

const webStyles = StyleSheet.create({
  webContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F7F4F0',
  },
});
