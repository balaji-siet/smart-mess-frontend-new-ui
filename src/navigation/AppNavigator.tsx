import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';
import ReservationScreen from '../screens/ReservationScreen';
import SupervisorDashboardScreen from '../screens/SupervisorDashboardScreen';
import AttendanceScreen from '../screens/AttendanceScreen';
import NfcAttendanceDashboardScreen from '../screens/NfcAttendanceDashboardScreen';
import NonAttendingStudentsScreen from '../screens/NonAttendingStudentsScreen';
import AttendanceReportsScreen from '../screens/AttendanceReportsScreen';
import WasteAnalyticsScreen from '../screens/WasteAnalyticsScreen';
import DiagnosticsScreen from '../screens/DiagnosticsScreen';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Home: undefined;
  Reservation: { bypassWindows?: boolean } | undefined;
  SupervisorDashboard: undefined;
  Attendance: undefined;
  NfcAttendanceDashboard: undefined;
  NonAttendingStudents: undefined;
  AttendanceReports: undefined;
  WasteAnalytics: undefined;
  Diagnostics: undefined;
};


const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const { token, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: '#232931',
        },
        headerTintColor: '#ffffff',
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: 16,
        },
        contentStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
      }}
    >
      {token === null ? (
        // Authentication Stack
        <>
          <Stack.Screen 
            name="Login" 
            component={LoginScreen} 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="Register" 
            component={RegisterScreen} 
            options={{ title: 'Create Student Account' }}
          />
        </>
      ) : (
        // Application Stack
        <>
          {user?.role === 'admin' ? (
            // Supervisor gets the dashboard as initial screen
            <>
              <Stack.Screen 
                name="SupervisorDashboard" 
                component={SupervisorDashboardScreen} 
                options={{ title: 'Supervisor Dashboard', headerBackVisible: false }}
              />
              <Stack.Screen 
                name="Home" 
                component={HomeScreen} 
                options={{ title: 'Student Portal Preview' }}
              />
              <Stack.Screen 
                name="Reservation" 
                component={ReservationScreen} 
                options={{ title: 'Meal Reservation Debug' }}
              />
              <Stack.Screen 
                name="NfcAttendanceDashboard" 
                component={NfcAttendanceDashboardScreen} 
                options={{ title: 'NFC Live Dashboard' }}
              />
              <Stack.Screen 
                name="NonAttendingStudents" 
                component={NonAttendingStudentsScreen} 
                options={{ title: 'No-Show List' }}
              />
              <Stack.Screen 
                name="AttendanceReports" 
                component={AttendanceReportsScreen} 
                options={{ title: 'Mess Reports' }}
              />
              <Stack.Screen 
                name="WasteAnalytics" 
                component={WasteAnalyticsScreen} 
                options={{ title: 'Food Waste Analytics' }}
              />
              <Stack.Screen 
                name="Attendance" 
                component={AttendanceScreen} 
                options={{ title: 'Mess Attendance' }}
              />
            </>
          ) : (
            // Student gets home as initial screen
            <>
              <Stack.Screen 
                name="Home" 
                component={HomeScreen} 
                options={{ title: 'Student Portal', headerBackVisible: false }}
              />
              <Stack.Screen 
                name="Reservation" 
                component={ReservationScreen} 
                options={{ title: 'Meal Reservation' }}
              />
              <Stack.Screen 
                name="Attendance" 
                component={AttendanceScreen} 
                options={{ title: 'NFC Attendance' }}
              />
            </>
          )}
        </>
      )}
      <Stack.Screen 
        name="Diagnostics" 
        component={DiagnosticsScreen} 
        options={{ title: 'Connection Diagnostics' }}
      />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff7ed',
  },
});

export default AppNavigator;
