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
        background-color: #1e2329 !important;
        background-image: radial-gradient(circle at 8% 12%, rgba(56, 189, 248, 0.08), transparent 35%), radial-gradient(circle at 88% 18%, rgba(45, 212, 191, 0.06), transparent 30%), linear-gradient(135deg, #181d23 0%, #1e252e 50%, #151a20 100%) !important;
        background-size: 140% 140%, 120% 120%, 240% 240% !important;
        animation: ssmBgFlow 18s ease-in-out infinite !important;
        min-height: 100vh;
      }
      @keyframes ssmBgFlow {
        0% { background-position: 0% 40%, 100% 10%, 0% 0%; }
        50% { background-position: 100% 60%, 0% 90%, 100% 100%; }
        100% { background-position: 0% 40%, 100% 10%, 0% 0%; }
      }
      @keyframes ssmFloatIn {
        0% { opacity: 0; transform: translateY(18px) scale(.98); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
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
        <View style={{ flex: 1, backgroundColor: 'rgba(30, 35, 41, 0.85)' }}>
          {AppContent}
        </View>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground 
      source={require('./assets/siet_logo_3d.jpg')} 
      style={{ flex: 1, backgroundColor: '#1e2329' }}
      resizeMode="contain"
    >
      <StatusBar barStyle="light-content" backgroundColor="#1e2329" />
      <View style={{ flex: 1, backgroundColor: 'rgba(30, 35, 41, 0.85)' }}>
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
