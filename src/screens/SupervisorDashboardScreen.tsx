import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  ActivityIndicator, 
  Alert,
  TextInput,
  Platform,
  Switch
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

import CacheService from '../services/CacheService';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp, getTodayDateString } from '../utils/dateUtils';
import DatePickerField from '../components/DatePickerField';
import TimePickerField from '../components/TimePickerField';
import { perfLogger } from '../services/performanceLogger';
import { notificationService } from '../services/notificationService';

interface Forecast {
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  predicted_count: number;
}

interface HistoryRecord {
  date: string;
  breakfast_count: number;
  lunch_count: number;
  dinner_count: number;
}

type SupervisorDashboardNavigationProp = NativeStackNavigationProp<RootStackParamList, 'SupervisorDashboard'>;

interface Props {
  navigation: SupervisorDashboardNavigationProp;
}

const SupervisorDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, logout, user, token } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [todayCounts, setTodayCounts] = useState({ breakfast_count: 0, lunch_count: 0, dinner_count: 0 });
  const [reservationCounts, setReservationCounts] = useState({ breakfast: 0, lunch: 0, dinner: 0, total: 0 });
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [activeFilter, setActiveFilter] = useState<'Today' | 'Last 7 days' | 'Last month'>('Today');
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // History Range — computed from activeFilter
  const getHistoryRange = (filter: 'Today' | 'Last 7 days' | 'Last month') => {
    const now = new Date();
    const todayStr = getTodayDateString(now);
    if (filter === 'Today') {
      return { start: todayStr, end: todayStr };
    } else if (filter === 'Last 7 days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      return { start: getTodayDateString(d), end: todayStr };
    } else {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      return { start: getTodayDateString(d), end: todayStr };
    }
  };

  const [historyData, setHistoryData] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Trigger Notifications Section
  const [triggerMeal, setTriggerMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  const [triggerDate, setTriggerDate] = useState('2026-07-03');
  const [triggerTime, setTriggerTime] = useState('10:00 PM');
  const [triggerPhone, setTriggerPhone] = useState('8015667502');
  const [triggering, setTriggering] = useState(false);
  const [notificationLog, setNotificationLog] = useState('');

  // Native Push & Demand Notification State
  const [demandPushEnabled, setDemandPushEnabled] = useState(true);
  const [pushRegistered, setPushRegistered] = useState(false);

  const loadCachedDashboard = async () => {
    try {
      const cached = await CacheService.get<any>('SUPERVISOR_DASHBOARD_SNAPSHOT');
      if (cached) {
        if (cached.todayCounts) setTodayCounts(cached.todayCounts);
        if (cached.reservationCounts) setReservationCounts(cached.reservationCounts);
        if (cached.forecasts) setForecasts(cached.forecasts);
        if (cached.historyData) setHistoryData(cached.historyData);
        setLastSyncTime(cached.syncTime || null);
      }
    } catch (e) {
      console.warn('Error reading supervisor cache:', e);
    }
  };

  const fetchData = async () => {
    perfLogger.start('SupervisorDashboard_load');
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedDashboard();
      setLoading(false);
      perfLogger.end('SupervisorDashboard_load', { mode: 'offline' });
      return;
    }

    setLoading(true);
    const today = getTodayDateString();
    try {
      // Execute live queries concurrently
      const [todayResult, countsResult, forecastResult] = await Promise.allSettled([
        axios.get(`${apiUrl}/attendance/today`, { timeout: 10000 }),
        axios.get(`${apiUrl}/reservations/counts`, { params: { date: today }, timeout: 10000 }),
        axios.get(`${apiUrl}/forecasts`, { timeout: 10000 })
      ]);

      let newTodayCounts = todayCounts;
      if (todayResult.status === 'fulfilled' && todayResult.value?.data) {
        newTodayCounts = todayResult.value.data;
        setTodayCounts(newTodayCounts);
      }

      let newReservationCounts = reservationCounts;
      if (countsResult.status === 'fulfilled' && countsResult.value?.data) {
        newReservationCounts = {
          breakfast: countsResult.value.data.breakfast ?? 0,
          lunch: countsResult.value.data.lunch ?? 0,
          dinner: countsResult.value.data.dinner ?? 0,
          total: countsResult.value.data.total ?? 0,
        };
        setReservationCounts(newReservationCounts);
      }

      let newForecasts = forecasts;
      if (forecastResult.status === 'fulfilled' && Array.isArray(forecastResult.value?.data)) {
        newForecasts = forecastResult.value.data;
        setForecasts(newForecasts);
      }

      setIsOfflineMode(false);
      const now = new Date().toISOString();
      setLastSyncTime(now);

      // Cache snapshot
      CacheService.set('SUPERVISOR_DASHBOARD_SNAPSHOT', {
        todayCounts: newTodayCounts,
        reservationCounts: newReservationCounts,
        forecasts: newForecasts,
        historyData,
        syncTime: now,
      }).catch(() => {});

      perfLogger.end('SupervisorDashboard_load', { mode: 'parallel_success' });
    } catch (err: any) {
      console.warn('Supervisor dashboard fetch failed, loading cache:', err?.message || err);
      setIsOfflineMode(true);
      await loadCachedDashboard();
      perfLogger.end('SupervisorDashboard_load', { mode: 'cache_fallback' });
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) return;

    setHistoryLoading(true);
    const { start, end } = getHistoryRange(activeFilter);
    try {
      const res = await axios.get(`${apiUrl}/attendance/history`, {
        params: { start, end }
      });
      setHistoryData(res.data);
    } catch (err: any) {
      console.warn('Failed to fetch history range:', err?.message || err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const triggerNotification = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setTriggering(true);
    setNotificationLog('');
    try {
      const res = await axios.post(`${apiUrl}/debug/trigger-notification`, {
        mealType: triggerMeal,
        date: triggerDate,
        time: triggerTime,
        phoneNumber: triggerPhone
      });
      
      const text = `Notification successfully triggered for ${triggerMeal} on ${triggerDate} at ${triggerTime}!\nSent to: ${triggerPhone}\nConfirmed Attendance Count: ${res.data.count}\nCheck the backend console output to read the generated SMS log.`;
      setNotificationLog(text);
      Alert.alert('Notification Dispatched', 'Summary cutoff trigger executed.');
      fetchData(); // Refresh counts
    } catch (err: any) {
      Alert.alert('Trigger Error', err.response?.data?.error || 'Failed to trigger notification.');
    } finally {
      setTriggering(false);
    }
  };

  const dispatchLiveTestPush = async () => {
    if (!token) return;
    setTriggering(true);
    try {
      const res = await axios.post(
        `${apiUrl}/notifications/test-supervisor-demand`,
        {
          mealType: triggerMeal,
          targetDate: triggerDate,
          kind: 'TEST'
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 10000
        }
      );

      const count = res.data.result?.count ?? 0;
      const recipients = res.data.result?.recipientCount ?? 0;
      const msg = `Dispatched native push notification for ${triggerMeal.toUpperCase()}!\nLive Demand: ${count} students.\nSent to ${recipients} supervisor device(s).`;
      setNotificationLog(msg);
      Alert.alert('Push Dispatched', `Live demand push sent (${count} students).`);
    } catch (err: any) {
      Alert.alert('Push Error', err.response?.data?.error || 'Failed to dispatch push notification.');
    } finally {
      setTriggering(false);
    }
  };

  useEffect(() => {
    loadCachedDashboard().then(() => {
      fetchData();
      fetchHistory();
    });

    // Register supervisor push token in background (non-blocking)
    if (token) {
      notificationService.registerSupervisorPushTokenAsync(apiUrl, token, 'supervisor')
        .then(success => setPushRegistered(success))
        .catch(() => setPushRegistered(false));
    }
  }, [token, apiUrl]);


  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchData();
      fetchHistory();
    });
    return unsubscribe;
  }, [navigation, activeFilter]);
  // Re-fetch history when filter changes
  useEffect(() => {
    fetchHistory();
  }, [activeFilter]);

  // Compute real week-over-week occupancy delta from historyData
  const computeOccupancyDelta = (): string => {
    if (historyData.length < 7) return 'N/A';
    const lastWeek = historyData.slice(-7);
    const prevWeek = historyData.slice(-14, -7);
    if (prevWeek.length === 0) return 'N/A';
    const sumWeek = (arr: HistoryRecord[]) =>
      arr.reduce((acc, d) => acc + d.breakfast_count + d.lunch_count + d.dinner_count, 0);
    const thisTotal = sumWeek(lastWeek);
    const prevTotal = sumWeek(prevWeek);
    if (prevTotal === 0) return 'N/A';
    const delta = Math.round(((thisTotal - prevTotal) / prevTotal) * 100);
    return delta >= 0 ? `+${delta}% occupancy this week` : `${delta}% occupancy this week`;
  };
  const occupancyDeltaText = computeOccupancyDelta();

  const totalConfirmedToday = reservationCounts.total;
  // Calculate matched ratio/score out of a target (e.g. base expected demand = 150 meals per day)
  const maxTarget = forecasts.length > 0 ? forecasts.reduce((acc, f) => acc + f.predicted_count, 0) : 240;
  const matchScore = maxTarget > 0 ? Math.min(10, Math.round((totalConfirmedToday / maxTarget) * 10)) : 7;
  const scoreText = matchScore >= 8 ? 'OPTIMAL' : matchScore >= 5 ? 'GOOD' : 'UNDERFLOW';

  const renderHistoryChart = () => {
    if (historyData.length === 0) {
      return (
        <View style={styles.chartPlaceholder}>
          <Text style={styles.placeholderText}>No history data within range.</Text>
        </View>
      );
    }

    const visibleData = historyData.slice(-7);
    const maxVal = Math.max(
      ...visibleData.map(d => Math.max(d.breakfast_count, d.lunch_count, d.dinner_count)),
      50
    );
    const heightScale = 100 / maxVal;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartLegendTitle}>History Analysis (Daily Scans)</Text>
        <View style={styles.barsContainer}>
          {visibleData.map((d, index) => {
            const dateParts = d.date.split('-');
            const shortDate = `${dateParts[1]}/${dateParts[2]}`;
            
            return (
              <View key={index} style={styles.barGroup}>
                <View style={styles.barsRow}>
                  <View style={[styles.bar, { height: Math.max(5, d.breakfast_count * heightScale), backgroundColor: '#38bdf8' }]} />
                  <View style={[styles.bar, { height: Math.max(5, d.lunch_count * heightScale), backgroundColor: '#2dd4bf' }]} />
                  <View style={[styles.bar, { height: Math.max(5, d.dinner_count * heightScale), backgroundColor: '#edf96b' }]} />
                </View>
                <Text style={styles.barLabel}>{shortDate}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#38bdf8' }]} />
            <Text style={styles.legendText}>Breakfast</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2dd4bf' }]} />
            <Text style={styles.legendText}>Lunch</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#edf96b' }]} />
            <Text style={styles.legendText}>Dinner</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Top Header Row */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.welcomeText}>System Panel</Text>
          <Text style={styles.nameText}>Dashboard</Text>
        </View>
        <AnimatedButton style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </AnimatedButton>
      </View>

      {/* Offline Status Badge */}
      {isOfflineMode && (
        <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)', borderRadius: 12, padding: 10, marginBottom: 16 }}>
          <Text style={{ color: '#fca5a5', fontSize: 12, fontWeight: '700' }}>
            📱 OFFLINE DATA • Last synchronized: {formatSyncTimestamp(lastSyncTime)}
          </Text>
          <Text style={{ color: '#fca5a5', fontSize: 11, marginTop: 2 }}>
            Viewing last synchronized snapshot. Supervisor write operations are disabled offline.
          </Text>
        </View>
      )}


      {/* Pill Filter Row styled exactly like the Center screen */}
      <View style={styles.filterRow}>
        {(['Today', 'Last 7 days', 'Last month'] as const).map((filter) => (
          <AnimatedButton
            key={filter}
            style={[styles.filterPill, activeFilter === filter ? styles.filterPillActive : {}]}
            onPress={() => setActiveFilter(filter)}
          >
            <Text style={[styles.filterText, activeFilter === filter ? styles.filterTextActive : {}]}>{filter}</Text>
          </AnimatedButton>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" style={{ marginVertical: 40 }} />
      ) : (
        <>
          {/* Wellness Score Circular Gauge Card */}
          <AnimatedCard style={styles.gaugeCard} delay={100}>
            <Text style={styles.gaugeHeader}>Mess Activity Score</Text>
            <View style={styles.gaugeSubHeaderRow}>
              <Text style={styles.gaugeSubHeaderSymbol}>📈</Text>
            <Text style={styles.gaugeSubHeaderText}>{occupancyDeltaText !== 'N/A' ? occupancyDeltaText : 'Week trend: no historical data'}</Text>
            </View>

            {/* Circular Gauge Ring */}
            <View style={styles.gaugeOuter}>
              <View style={styles.gaugeArc}>
                <View style={styles.gaugeCenterTextWrapper}>
                  <Text style={styles.gaugeValue}>{matchScore} <Text style={styles.gaugeDenominator}>/ 10</Text></Text>
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>{scoreText}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Profile Row beneath gauge */}
            <View style={styles.profileRow}>
              <View style={styles.profileAvatarPlaceholder}>
                <Text style={styles.profileAvatarText}>👨‍✈️</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{user?.name || 'Mess Master'}</Text>
                <Text style={styles.profileRole}>Logged as {user?.role || 'supervisor'}</Text>
              </View>
            </View>
          </AnimatedCard>

          {/* Grid Stats Cards (Heart Rate / Calories layout style) */}
          <View style={styles.statsGrid}>
            <AnimatedCard style={styles.statCard} delay={120}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Breakfast Bookings</Text>
                <Text style={styles.statIcon}>☕</Text>
              </View>
              <Text style={styles.statNumber}>{reservationCounts.breakfast}</Text>
              <Text style={styles.statSubText}>Reserved today</Text>
            </AnimatedCard>

            <AnimatedCard style={styles.statCard} delay={140}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Lunch Bookings</Text>
                <Text style={styles.statIcon}>☀️</Text>
              </View>
              <Text style={styles.statNumber}>{reservationCounts.lunch}</Text>
              <Text style={styles.statSubText}>Reserved today</Text>
            </AnimatedCard>

            <AnimatedCard style={styles.statCard} delay={160}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Dinner Bookings</Text>
                <Text style={styles.statIcon}>🌙</Text>
              </View>
              <Text style={styles.statNumber}>{reservationCounts.dinner}</Text>
              <Text style={styles.statSubText}>Reserved today</Text>
            </AnimatedCard>
          </View>

          <View style={[styles.statsGrid, { marginTop: 16 }]}>
            <AnimatedCard style={[styles.statCard, { minWidth: '100%' }]} delay={200}>
              <View style={styles.statCardHeader}>
                <Text style={styles.statLabel}>Expected AI Demand</Text>
                <Text style={styles.statIcon}>🤖</Text>
              </View>
              <Text style={styles.statNumber}>{maxTarget}</Text>
              <Text style={styles.statSubText}>Based on predictive model</Text>
            </AnimatedCard>
          </View>
        </>
      )}

      {/* Supervisor Navigation Quick Actions Grid */}
      <Text style={styles.sectionTitle}>Supervisor Management Tools</Text>
      <View style={styles.nfcShortcutsGrid}>
        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#edf96b' }]} 
          onPress={() => navigation.navigate('MenuManagement')}
        >
          <Text style={styles.shortcutEmoji}>🍽️</Text>
          <Text style={styles.shortcutTitle}>Menu Management</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#38bdf8' }]} 
          onPress={() => navigation.navigate('ReservationSchedule')}
        >
          <Text style={styles.shortcutEmoji}>⏰</Text>
          <Text style={styles.shortcutTitle}>Meal Timings & Cutoffs</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#6366f1' }]} 
          onPress={() => navigation.navigate('NfcAttendanceDashboard')}
        >
          <Text style={styles.shortcutEmoji}>⚡</Text>
          <Text style={styles.shortcutTitle}>Live Attendance Feed</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#ef4444' }]} 
          onPress={() => navigation.navigate('NonAttendingStudents')}
        >
          <Text style={styles.shortcutEmoji}>📋</Text>
          <Text style={styles.shortcutTitle}>No-Show Tracking</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#10b981' }]} 
          onPress={() => navigation.navigate('AttendanceReports')}
        >
          <Text style={styles.shortcutEmoji}>📊</Text>
          <Text style={styles.shortcutTitle}>Mess Reports</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#2dd4bf' }]} 
          onPress={() => navigation.navigate('WasteAnalytics')}
        >
          <Text style={styles.shortcutEmoji}>🤖</Text>
          <Text style={styles.shortcutTitle}>Waste Analytics</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#f59e0b' }]} 
          onPress={() => navigation.navigate('StudentManagement')}
        >
          <Text style={styles.shortcutEmoji}>👥</Text>
          <Text style={styles.shortcutTitle}>Student Directory</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#edf96b' }]} 
          onPress={() => navigation.navigate('Leaderboard')}
        >
          <Text style={styles.shortcutEmoji}>🏆</Text>
          <Text style={styles.shortcutTitle}>Hostel XP Board</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#06b6d4' }]} 
          onPress={() => navigation.navigate('Attendance')}
        >
          <Text style={styles.shortcutEmoji}>📱</Text>
          <Text style={styles.shortcutTitle}>Mess Scanner</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#a855f7' }]} 
          onPress={() => navigation.navigate('Diagnostics')}
        >
          <Text style={styles.shortcutEmoji}>🛠️</Text>
          <Text style={styles.shortcutTitle}>Diagnostics</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.shortcutCard, { borderLeftColor: '#e2e8f0' }]} 
          onPress={() => navigation.navigate('Home')}
        >
          <Text style={styles.shortcutEmoji}>👁️</Text>
          <Text style={styles.shortcutTitle}>Student Portal</Text>
        </AnimatedButton>
      </View>

      {/* History Section */}
      <Text style={styles.sectionTitle}>Daily Attendance History</Text>
      <AnimatedCard style={styles.historyCard} delay={250}>
        <View style={styles.dateInputsRow}>
          <View style={styles.dateInputGroup}>
            <Text style={styles.inputLabel}>Date Range</Text>
            <View style={[styles.dateInput, { justifyContent: 'center' }]}>
              <Text style={{ color: '#94a3b8', fontSize: 13 }}>
                {(() => { const r = getHistoryRange(activeFilter); return `${r.start}  →  ${r.end}`; })()}
              </Text>
            </View>
          </View>
        </View>

        <AnimatedButton style={styles.fetchBtn} onPress={fetchHistory}>
          {historyLoading ? <ActivityIndicator color="#111827" /> : <Text style={styles.fetchBtnText}>Fetch History & Chart</Text>}
        </AnimatedButton>

        {historyLoading ? (
          <ActivityIndicator size="small" color="#38bdf8" style={{ marginTop: 20 }} />
        ) : (
          renderHistoryChart()
        )}
      </AnimatedCard>

      {/* Cutoff Notification / SMS Simulator Section */}
      <Text style={styles.sectionTitle}>Cutoff Notification Simulator</Text>
      <AnimatedCard style={styles.debugCard} delay={300}>
        <Text style={styles.debugIntro}>
          Simulate a dynamic meal cut-off trigger to compile meal attendance, dispatch SMS notifications, and output the log.
        </Text>

        <Text style={styles.inputLabel}>Select Meal Window</Text>
        <View style={styles.mealSelectorRow}>
          {(['breakfast', 'lunch', 'dinner'] as const).map((m) => (
            <AnimatedButton
              key={m}
              style={[styles.mealSelectBtn, triggerMeal === m ? styles.mealSelectBtnActive : {}]}
              onPress={() => setTriggerMeal(m)}
            >
              <Text style={[styles.mealSelectText, triggerMeal === m ? styles.mealSelectTextActive : {}]}>
                {m.toUpperCase()}
              </Text>
            </AnimatedButton>
          ))}
        </View>

        <View style={[styles.dateInputsRow, { marginTop: 14 }]}>
          <View style={styles.dateInputGroup}>
            <DatePickerField
              label="Simulated Date"
              value={triggerDate}
              onChange={(canonical) => setTriggerDate(canonical)}
            />
          </View>
          <View style={styles.dateInputGroup}>
            <TimePickerField
              label="Cutoff Time"
              value={triggerTime}
              onChange={(canonical, display) => setTriggerTime(display)}
            />
          </View>
        </View>

        <Text style={[styles.inputLabel, { marginTop: 14 }]}>Target Phone Number</Text>
        <TextInput
          style={[styles.dateInput, { marginBottom: 14 }]}
          value={triggerPhone}
          onChangeText={setTriggerPhone}
          placeholder="10-digit mobile number"
          placeholderTextColor="#64748b"
          keyboardType="phone-pad"
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          <AnimatedButton 
            style={[styles.triggerBtn, { flex: 1, backgroundColor: '#38bdf8' }]} 
            onPress={dispatchLiveTestPush} 
            disabled={triggering}
          >
            {triggering ? (
              <ActivityIndicator color="#1a1f26" />
            ) : (
              <Text style={[styles.triggerBtnText, { color: '#0f172a' }]}>📲 Dispatch Native Push</Text>
            )}
          </AnimatedButton>
          <AnimatedButton 
            style={[styles.triggerBtn, { flex: 1 }]} 
            onPress={triggerNotification} 
            disabled={triggering}
          >
            {triggering ? (
              <ActivityIndicator color="#1a1f26" />
            ) : (
              <Text style={styles.triggerBtnText}>⚡ SMS Simulator</Text>
            )}
          </AnimatedButton>
        </View>

        {notificationLog ? (
          <View style={styles.logBox}>
            <Text style={styles.logText}>{notificationLog}</Text>
          </View>
        ) : null}
      </AnimatedCard>

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeText: {
    color: '#64748b',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  nameText: {
    color: '#edf96b',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderWidth: 1,
    borderColor: '#edf96b',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  logoutText: {
    color: '#edf96b',
    fontWeight: '800',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 18,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 14,
  },
  filterPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#edf96b',
  },
  gaugeCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 36,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  gaugeHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 2,
  },
  gaugeSubHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  gaugeSubHeaderSymbol: {
    fontSize: 12,
    marginRight: 4,
  },
  gaugeSubHeaderText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  gaugeOuter: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  gaugeArc: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 12,
    borderColor: '#1a1f26',
    borderTopColor: '#38bdf8',
    borderRightColor: '#38bdf8',
    transform: [{ rotate: '45deg' }],
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  gaugeCenterTextWrapper: {
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
  },
  gaugeValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#edf96b',
  },
  gaugeDenominator: {
    fontSize: 16,
    color: '#64748b',
  },
  badgeContainer: {
    backgroundColor: '#edf96b',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
  },
  badgeText: {
    color: '#1a1f26',
    fontSize: 9,
    fontWeight: '800',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(35, 41, 49, 0.35)',
    borderRadius: 20,
    padding: 12,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  profileAvatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  profileAvatarText: {
    fontSize: 18,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
  },
  profileRole: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  statIcon: {
    fontSize: 16,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: '#edf96b',
    marginBottom: 4,
  },
  statSubText: {
    fontSize: 10,
    color: '#94a3b8',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 16,
    marginBottom: 12,
    paddingLeft: 4,
  },
  nfcShortcutsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  shortcutCard: {
    flex: 1,
    minWidth: 120,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderLeftWidth: 4,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  shortcutEmoji: {
    fontSize: 20,
    marginBottom: 6,
  },
  shortcutTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#edf96b',
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 24,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  dateInputsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateInputGroup: {
    flex: 1,
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateInput: {
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  fetchBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  fetchBtnText: {
    color: '#111827',
    fontWeight: '800',
    fontSize: 13,
  },
  chartContainer: {
    marginTop: 10,
    backgroundColor: 'rgba(26, 31, 38, 0.45)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  chartLegendTitle: {
    color: '#edf96b',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 16,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
    borderBottomWidth: 1,
    borderBottomColor: '#2e3640',
    paddingBottom: 6,
  },
  barGroup: {
    alignItems: 'center',
    flex: 1,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginBottom: 4,
  },
  bar: {
    width: 5,
    borderRadius: 3,
  },
  barLabel: {
    color: '#64748b',
    fontSize: 9,
    marginTop: 4,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  legendText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  chartPlaceholder: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  placeholderText: {
    color: '#64748b',
    fontSize: 12,
  },
  debugCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1.5,
    borderRadius: 28,
    padding: 20,
    marginBottom: 40,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  debugIntro: {
    color: '#94a3b8',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 16,
  },
  mealSelectorRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  mealSelectBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  mealSelectBtnActive: {
    backgroundColor: '#edf96b',
  },
  mealSelectText: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '800',
  },
  mealSelectTextActive: {
    color: '#1a1f26',
  },
  triggerBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  triggerBtnText: {
    color: '#1a1f26',
    fontWeight: '800',
    fontSize: 13,
  },
  logBox: {
    marginTop: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  logText: {
    color: '#2dd4bf',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    lineHeight: 15,
  }
});

export default SupervisorDashboardScreen;
