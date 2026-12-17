import React, { useEffect } from 'react';
import { View, Platform, StatusBar, StyleSheet, Text, TextInput } from 'react-native';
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AppInner />
      </ThemeProvider>
    </GestureHandlerRootView>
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
