import React, { useEffect } from 'react';
import { View, Platform, StatusBar, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';

import { SocketProvider } from './src/context/SocketContext';
import AppNavigator from './src/navigation/AppNavigator';
import { NetworkStatusBanner } from './src/components/NetworkStatusBanner';
import { offlineSyncService } from './src/services/offlineSyncService';
import { notificationService } from './src/services/notificationService';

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

export default function App() {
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
        background-image: linear-gradient(180deg, #EFECE8 0%, #F7F4F0 100%) !important;
        min-height: 100vh;
      }
    `;
    document.head.appendChild(style);
  }, []);

  const AppContent = (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <AuthProvider>
          <SocketProvider>
            {Platform.OS !== 'web' && <NetworkStatusBanner />}
            <AppNavigator />
          </SocketProvider>
        </AuthProvider>
      </NavigationContainer>
    </SafeAreaProvider>
  );

  if (Platform.OS === 'web') {
    return (
      <View style={webStyles.webContainer}>
        {AppContent}
      </View>
    );
  }

  return (
    <View style={appStyles.rootContainer}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F4F0" />
      {AppContent}
    </View>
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
