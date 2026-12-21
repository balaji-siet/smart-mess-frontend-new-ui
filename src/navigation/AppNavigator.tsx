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
import FeedbackReviewScreen from '../screens/FeedbackReviewScreen';
import StudentComplaintHistoryScreen from '../screens/StudentComplaintHistoryScreen';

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
  MenuManagement: undefined;
  ReservationSchedule: undefined;
  StudentManagement: undefined;
  Leaderboard: undefined;
  FeedbackReview: undefined;
  StudentComplaintHistory: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const { token, isLoading, user, isSupervisor, isStudent } = useAuth();

  // If initial authentication restore is in progress, or token exists but user state hasn't resolved yet
  if (isLoading || (token !== null && user === null)) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E8531E" />
        <Text style={styles.loadingText}>Loading SMART MESS...</Text>
      </View>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        animationDuration: 180,
        freezeOnBlur: true,
        headerStyle: {
          backgroundColor: '#F7F4F0',
        },
        headerTintColor: '#1A1918',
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
            options={{ headerShown: false }}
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
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="MenuManagement"
            component={MenuManagementScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="FeedbackReview"
            component={FeedbackReviewScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ReservationSchedule"
            component={ReservationScheduleScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="NfcAttendanceDashboard"
            component={NfcAttendanceDashboardScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="NonAttendingStudents"
            component={NonAttendingStudentsScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="AttendanceReports"
            component={AttendanceReportsScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="WasteAnalytics"
            component={WasteAnalyticsScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="StudentManagement"
            component={StudentManagementScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Leaderboard"
            component={LeaderboardScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Attendance"
            component={AttendanceScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Reservation"
            component={ReservationScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="StudentComplaintHistory"
            component={StudentComplaintHistoryScreen}
            options={{ headerShown: false }}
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
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Reservation"
            component={ReservationScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Attendance"
            component={AttendanceScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Leaderboard"
            component={LeaderboardScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="StudentComplaintHistory"
            component={StudentComplaintHistoryScreen}
            options={{ headerShown: false }}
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
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F7F4F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#1A1918',
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  }
});

export default AppNavigator;
