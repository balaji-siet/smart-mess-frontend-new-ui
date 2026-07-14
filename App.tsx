import React, { useEffect } from 'react';
import { View, Platform, StatusBar, Image, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';

import { SocketProvider } from './src/context/SocketContext';
import AppNavigator from './src/navigation/AppNavigator';

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
  },
};

export default function App() {
  useEffect(() => {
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
        background-color: #1e2329 !important;
        margin: 0;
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
          <AppNavigator />
        </SocketProvider>
      </AuthProvider>
    </NavigationContainer>
  );


  if (Platform.OS === 'web') {
    return (
      <View style={webStyles.webContainer}>
        <Image 
          source={require('./assets/siet_logo_3d.png')} 
          style={appStyles.bgCollegeLogo}
          resizeMode="cover"
        />
        {AppContent}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#1e2329' }}>
      <StatusBar barStyle="light-content" backgroundColor="#1e2329" />
      <Image 
        source={require('./assets/siet_logo_3d.png')} 
        style={appStyles.bgCollegeLogo}
        resizeMode="cover"
      />
      {AppContent}
    </View>
  );
}

const appStyles = StyleSheet.create({
  bgCollegeLogo: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
    opacity: 0.25,
    zIndex: -9999,
  }
});

const webStyles: Record<string, any> = Platform.OS === 'web' ? {
  webContainer: {
    flex: 1,
    minHeight: '100vh',
    width: '100%',
    backgroundColor: '#1e2329',
    backgroundImage: 'radial-gradient(circle at 8% 12%, rgba(56, 189, 248, 0.08), transparent 35%), radial-gradient(circle at 88% 18%, rgba(45, 212, 191, 0.06), transparent 30%), linear-gradient(135deg, #181d23 0%, #1e252e 50%, #151a20 100%)',
    backgroundSize: '140% 140%, 120% 120%, 240% 240%',
    animation: 'ssmBgFlow 18s ease-in-out infinite',
  },
} : {};
