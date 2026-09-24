import React, { useEffect } from 'react';
import { View, Platform, StatusBar, ImageBackground, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';

import { SocketProvider } from './src/context/SocketContext';
import AppNavigator, { RootStackParamList } from './src/navigation/AppNavigator';
import { NetworkStatusBanner } from './src/components/NetworkStatusBanner';
import { offlineSyncService } from './src/services/offlineSyncService';
import { notificationService } from './src/services/notificationService';
import * as Notifications from 'expo-notifications';

import { AppErrorBoundary } from './src/components/ErrorBoundary';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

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

    // Initialize native notification channels & foreground presentation
    notificationService.initNotificationChannelsAsync().catch((err) => {
      console.warn('[App] NotificationService init error:', err);
    });

    // Listen for notification taps (User taps native Android notification)
    let responseSubscription: any;
    if (Platform.OS !== 'web') {
      responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
        try {
          const data = response.notification.request.content.data as any;
          if (!data || !navigationRef.isReady()) return;

          if (data.type === 'MEAL_REMINDER') {
            navigationRef.navigate('Reservation', {
              targetMeal: data.meal,
              targetDate: data.date
            } as any);
          } else if (data.type === 'SUPERVISOR_DEMAND') {
            navigationRef.navigate('SupervisorDashboard');
          }
        } catch (e) {
          console.warn('[App] Error handling notification response:', e);
        }
      });
    }

    return () => {
      if (responseSubscription) {
        responseSubscription.remove();
      }
    };
  }, []);

  const AppContent = (
    <AppErrorBoundary>
      <NavigationContainer ref={navigationRef} theme={navTheme}>
        <AuthProvider>
          <SocketProvider>
            <NetworkStatusBanner />
            <AppNavigator />
          </SocketProvider>
        </AuthProvider>
      </NavigationContainer>
    </AppErrorBoundary>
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
