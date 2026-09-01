import React, { useEffect } from 'react';
import { View, Platform, StatusBar, ImageBackground, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';

import { SocketProvider } from './src/context/SocketContext';
import AppNavigator from './src/navigation/AppNavigator';
import { NetworkStatusBanner } from './src/components/NetworkStatusBanner';
import { offlineSyncService } from './src/services/offlineSyncService';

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
    offlineSyncService.init().catch((err) => {
      console.warn('[App] OfflineSyncService init error:', err);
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
        background-color: #272E37 !important;
        background-image: radial-gradient(circle at 12% 16%, rgba(241, 255, 0, 0.03), transparent 35%), linear-gradient(135deg, #272E37 0%, #1E252B 100%) !important;
        min-height: 100vh;
      }
    `;
    document.head.appendChild(style);
  }, []);

  const AppContent = (
    <NavigationContainer theme={navTheme}>
      <AuthProvider>
        <SocketProvider>
          <NetworkStatusBanner />
          <AppNavigator />
        </SocketProvider>
      </AuthProvider>
    </NavigationContainer>
  );

  if (Platform.OS === 'web') {
    return (
      <ImageBackground 
        source={require('./assets/siet_logo_3d.jpg')} 
        style={webStyles.webContainer}
        resizeMode="contain"
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(39, 46, 55, 0.92)' }}>
          {AppContent}
        </View>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground 
      source={require('./assets/siet_logo_3d.jpg')} 
      style={{ flex: 1, backgroundColor: '#272E37' }}
      resizeMode="contain"
    >
      <StatusBar barStyle="light-content" backgroundColor="#5D666C" />
      <View style={{ flex: 1, backgroundColor: 'rgba(39, 46, 55, 0.92)' }}>
        {AppContent}
      </View>
    </ImageBackground>
  );
}

const appStyles = StyleSheet.create({});

const webStyles = StyleSheet.create({
  webContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
});
