import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View, StyleSheet, Text } from 'react-native';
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
import MenuManagementScreen from '../screens/MenuManagementScreen';
import ReservationScheduleScreen from '../screens/ReservationScheduleScreen';
import StudentManagementScreen from '../screens/StudentManagementScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Home: undefined;
  Reservation: { bypassWindows?: boolean; targetMeal?: string; targetDate?: string } | undefined;
  SupervisorDashboard: undefined;
  Attendance: undefined;
  NfcAttendanceDashboard: undefined;
  NonAttendingStudents: undefined;
  AttendanceReports: undefined;
  WasteAnalytics: undefined;
  Diagnostics: undefined;
  MenuManagement: undefined;
  ReservationSchedule: undefined;
  StudentManagement: undefined;
  Leaderboard: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const { token, isLoading, user, isSupervisor, isStudent } = useAuth();

  // If initial authentication restore is in progress, or token exists but user state hasn't resolved yet
  if (isLoading || (token !== null && user === null)) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>Loading SMART MESS...</Text>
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
        // ----------------------------------------------------------------
        // 1. AUTHENTICATION STACK (Unauthenticated)
        // ----------------------------------------------------------------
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
      ) : isSupervisor ? (
        // ----------------------------------------------------------------
        // 2. SUPERVISOR APPLICATION STACK (Supervisor / Admin Only)
        // ----------------------------------------------------------------
        <>
          <Stack.Screen 
            name="SupervisorDashboard" 
            component={SupervisorDashboardScreen} 
            options={{ title: 'Supervisor Dashboard', headerBackVisible: false }}
          />
          <Stack.Screen 
            name="MenuManagement" 
            component={MenuManagementScreen} 
            options={{ title: 'Menu Management' }}
          />
          <Stack.Screen 
            name="ReservationSchedule" 
            component={ReservationScheduleScreen} 
            options={{ title: 'Meal Timings & Cutoffs' }}
          />
          <Stack.Screen 
            name="NfcAttendanceDashboard" 
            component={NfcAttendanceDashboardScreen} 
            options={{ title: 'Live Attendance Dashboard' }}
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
            name="StudentManagement" 
            component={StudentManagementScreen} 
            options={{ title: 'Student Directory' }}
          />
          <Stack.Screen 
            name="Leaderboard" 
            component={LeaderboardScreen} 
            options={{ title: 'Hostel XP Leaderboard' }}
          />
          <Stack.Screen 
            name="Attendance" 
            component={AttendanceScreen} 
            options={{ title: 'Mess Attendance' }}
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
        </>
      ) : isStudent ? (
        // ----------------------------------------------------------------
        // 3. STUDENT APPLICATION STACK (Student Only)
        // ----------------------------------------------------------------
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
            name="Leaderboard" 
            component={LeaderboardScreen} 
            options={{ title: 'Hostel XP Leaderboard' }}
          />
        </>
      ) : (
        // ----------------------------------------------------------------
        // 4. UNKNOWN / CORRUPTED ROLE FALLBACK -> SAFE LOGIN RESET
        // ----------------------------------------------------------------
        <Stack.Screen 
          name="Login" 
          component={LoginScreen} 
          options={{ headerShown: false }}
        />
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
    backgroundColor: '#1a1f26',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  }
});

export default AppNavigator;
