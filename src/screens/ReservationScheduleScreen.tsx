import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  Switch,
  RefreshControl
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import { saveMealSettingsCache, getMealSettingsCacheByDate } from '../repositories/mealSettingsCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp, getTodayDateString, getTomorrowDateString } from '../utils/dateUtils';
import DatePickerField from '../components/DatePickerField';
import TimePickerField from '../components/TimePickerField';
import DemoBadge from '../components/DemoBadge';
import { getDisplayData } from '../config/demoConfig';
import {
  DEMO_MEAL_SCHEDULE,
  DEMO_SMS_LOGS,
  DEMO_SUPERVISOR_RESERVATIONS
} from '../data/demoData';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'ReservationSchedule'>;

interface Props {
  navigation: NavigationProp;
}

interface MealWindow {
  open_time: string;
  close_time: string;
  enabled: boolean;
  sms_sent?: boolean;
}

interface ScheduleState {
  date: string;
  breakfast: MealWindow;
  lunch: MealWindow;
  dinner: MealWindow;
}

const DEFAULT_SCHEDULE: ScheduleState = {
  date: getTodayDateString(),
  breakfast: { open_time: '06:00', close_time: '09:30', enabled: true },
  lunch: { open_time: '10:30', close_time: '13:00', enabled: true },
  dinner: { open_time: '17:00', close_time: '20:00', enabled: true }
};

const createDemoSchedule = (date: string): ScheduleState => ({
  ...DEMO_MEAL_SCHEDULE,
  date
});

const ReservationScheduleScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [schedule, setSchedule] = useState<ScheduleState>(DEFAULT_SCHEDULE);
  const [reservationCounts, setReservationCounts] = useState<{ breakfast: number; lunch: number; dinner: number; total: number }>({
    breakfast: 0, lunch: 0, dinner: 0, total: 0
  });
  
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [isDemoSchedule, setIsDemoSchedule] = useState<boolean>(false);
  const [isDemoSmsLogs, setIsDemoSmsLogs] = useState<boolean>(false);

  // SMS Logs Modal / List
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [showLogs, setShowLogs] = useState<boolean>(false);

  // In-memory cache for schedule settings by date
  const scheduleCache = React.useRef<Record<string, { schedule: ScheduleState; counts: any }>>({});

  const loadCachedSettings = async (dateStr: string) => {
    try {
      const cached = await getMealSettingsCacheByDate(dateStr);
      if (cached && cached.payload_json) {
        const p = cached.payload_json;
        if (p.schedule) setSchedule(p.schedule);
        if (p.counts) setReservationCounts(p.counts);
        setLastSyncTime(cached.updated_at || null);
        setIsDemoSchedule(false);
      } else {
        const scheduleDisplay = getDisplayData<ScheduleState>(null, createDemoSchedule(dateStr));
        const countsDisplay = getDisplayData(null, DEMO_SUPERVISOR_RESERVATIONS);
        setSchedule(scheduleDisplay.data);
        setReservationCounts(countsDisplay.data);
        setIsDemoSchedule(scheduleDisplay.isDemo || countsDisplay.isDemo);
      }
    } catch (e) {
      console.warn('Error loading cached meal settings from SQLite:', e);
      const scheduleDisplay = getDisplayData<ScheduleState>(null, createDemoSchedule(dateStr));
      const countsDisplay = getDisplayData(null, DEMO_SUPERVISOR_RESERVATIONS);
      setSchedule(scheduleDisplay.data);
      setReservationCounts(countsDisplay.data);
      setIsDemoSchedule(scheduleDisplay.isDemo || countsDisplay.isDemo);
    }
  };

  const fetchSchedule = async (dateStr: string, silent = false) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedSettings(dateStr);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // If cached and not silent, immediately load from cache for 0ms transition
    if (scheduleCache.current[dateStr]) {
      const cached = scheduleCache.current[dateStr];
      setSchedule(cached.schedule);
      setReservationCounts(cached.counts);
      if (!silent) {
        setLoading(false);
      }
    } else if (!silent) {
      setLoading(true);
    }

    try {
      const res = await ApiService.get(`${apiUrl}/meal-settings/${dateStr}`, { timeout: 10000 });
      if (res.data && res.data.settings) {
        const s = res.data.settings;
        const fetchedSchedule: ScheduleState = {
          date: dateStr,
          breakfast: {
            open_time: s.breakfast?.open_time || '06:00',
            close_time: s.breakfast?.close_time || '09:30',
            enabled: s.breakfast?.enabled ?? true
          },
          lunch: {
            open_time: s.lunch?.open_time || '10:30',
            close_time: s.lunch?.close_time || '13:00',
            enabled: s.lunch?.enabled ?? true
          },
          dinner: {
            open_time: s.dinner?.open_time || '17:00',
            close_time: s.dinner?.close_time || '20:00',
            enabled: s.dinner?.enabled ?? true
          }
        };

        const fetchedCounts = res.data.reservationCounts || { breakfast: 0, lunch: 0, dinner: 0, total: 0 };
        
        // Save to cache
        scheduleCache.current[dateStr] = {
          schedule: fetchedSchedule,
          counts: fetchedCounts
        };

        setSchedule(fetchedSchedule);
        setReservationCounts(fetchedCounts);
        setIsOfflineMode(false);
        setIsDemoSchedule(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        // Save to SQLite
        await saveMealSettingsCache({
          id: `settings_${dateStr}`,
          settings_date: dateStr,
          payload: { schedule: fetchedSchedule, counts: fetchedCounts },
        });
      } else {
        const scheduleDisplay = getDisplayData<ScheduleState>(null, createDemoSchedule(dateStr));
        const countsDisplay = getDisplayData(null, DEMO_SUPERVISOR_RESERVATIONS);
        setSchedule(scheduleDisplay.data);
        setReservationCounts(countsDisplay.data);
        setIsDemoSchedule(scheduleDisplay.isDemo || countsDisplay.isDemo);
        setIsOfflineMode(false);
      }
    } catch (err: any) {
      console.warn('[SCHEDULE] Fetch schedule fallback to SQLite:', err.message);
      setIsOfflineMode(true);
      await loadCachedSettings(dateStr);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchSMSLogs = async () => {
    try {
      const res = await ApiService.get(`${apiUrl}/sms/logs`, { timeout: 10000 });
      const logsDisplay = getDisplayData(
        res.data,
        DEMO_SMS_LOGS,
        (logs) => Array.isArray(logs) && logs.length > 0
      );
      setSmsLogs(logsDisplay.data);
      setIsDemoSmsLogs(logsDisplay.isDemo);
    } catch (err) {
      console.warn('[SMS LOGS] Fetch skipped:', err);
      const logsDisplay = getDisplayData(null, DEMO_SMS_LOGS);
      setSmsLogs(logsDisplay.data);
      setIsDemoSmsLogs(logsDisplay.isDemo);
    }
  };

  // Fetch SMS logs once on mount
  useEffect(() => {
    fetchSMSLogs();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => fetchSchedule(selectedDate, true));
    return unsubscribe;
  }, [navigation, selectedDate]);

  // Fetch schedule on date selection change
  useEffect(() => {
    fetchSchedule(selectedDate);
  }, [selectedDate]);

  const handleSave = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setSaving(true);
    try {
      if (isDemoSchedule) {
        Alert.alert('Demo Data', 'Sample schedule data is display-only. Edit a timing or load real settings before saving.');
        return;
      }

      await ApiService.post(`${apiUrl}/meal-settings`, {
        date: selectedDate,
        breakfast: schedule.breakfast,
        lunch: schedule.lunch,
        dinner: schedule.dinner
      });
      // Synchronize in-memory cache immediately
      scheduleCache.current[selectedDate] = {
        schedule: { ...schedule, date: selectedDate },
        counts: reservationCounts
      };
      Alert.alert('Schedule Saved!', `Dynamic reservation schedule for ${selectedDate} updated successfully.`);
      fetchSchedule(selectedDate, true);
    } catch (err: any) {
      const errMsg = err.response?.data?.error || 'Failed to save schedule.';
      Alert.alert('Error', errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyTomorrow = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings/copy-tomorrow`, {});
      const tomorrowStr = getTomorrowDateString();
      setSelectedDate(tomorrowStr);
      Alert.alert('Copied!', "Copied today's timings to tomorrow successfully.");
    } catch (err: any) {
      Alert.alert('Error', 'Failed to copy timings to tomorrow.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Action Blocked Offline',
        'This action requires connection to the SMART MESS server.'
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings/reset-default`, { date: selectedDate });
      fetchSchedule(selectedDate);
      Alert.alert('Reset Complete', `Timings for ${selectedDate} reset to default mess schedule.`);
    } catch (err: any) {
      Alert.alert('Error', 'Failed to reset timings.');
    } finally {
      setSaving(false);
    }
  };


  const updateMealWindow = (meal: 'breakfast' | 'lunch' | 'dinner', field: keyof MealWindow, value: any) => {
    setSchedule(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: value
      }
    }));
    setIsDemoSchedule(false);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#edf96b" />
        <Text style={styles.loadingText}>Loading reservation schedule...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchSchedule(selectedDate)} tintColor="#edf96b" />}
    >
      <AnimatedCard style={styles.headerCard} delay={0}>
        <Text style={styles.welcomeText}>Supervisor Control Panel</Text>
        <View style={styles.titleRow}>
          <Text style={styles.nameText}>Reservation Schedule Management</Text>
          {isDemoSchedule && <DemoBadge label="SAMPLE SCHEDULE" />}
        </View>
        <Text style={styles.taglineText}>Customize daily opening and reservation cutoff times for Breakfast, Lunch, and Dinner.</Text>

        {isOfflineMode && (
          <View style={{ marginTop: 10, backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)', padding: 8, borderRadius: 8 }}>
            <Text style={{ color: '#fca5a5', fontSize: 11, fontWeight: '700' }}>
              📱 Offline – Last synchronized settings ({formatSyncTimestamp(lastSyncTime)})
            </Text>
            <Text style={{ color: '#fca5a5', fontSize: 10, marginTop: 2, fontStyle: 'italic' }}>
              Schedule modifications are disabled while offline. Reconnect to apply changes.
            </Text>
          </View>
        )}
      </AnimatedCard>


      {/* Date Selector Row */}
      <AnimatedCard style={styles.dateCard} delay={50}>
        <Text style={styles.sectionTitle}>📅 Target Schedule Date</Text>
        <View style={styles.dateRow}>
          <TouchableOpacity
            style={[styles.dateTab, selectedDate === getTodayDateString() && styles.activeDateTab]}
            onPress={() => setSelectedDate(getTodayDateString())}
          >
            <Text style={[styles.dateTabText, selectedDate === getTodayDateString() && styles.activeDateTabText]}>Today</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dateTab, selectedDate === getTomorrowDateString() && styles.activeDateTab]}
            onPress={() => setSelectedDate(getTomorrowDateString())}
          >
            <Text style={[styles.dateTabText, selectedDate === getTomorrowDateString() && styles.activeDateTabText]}>Tomorrow</Text>
          </TouchableOpacity>
        </View>

        <DatePickerField
          label="Schedule Date"
          value={selectedDate}
          onChange={(canonical) => setSelectedDate(canonical)}
          disabled={isOfflineMode}
        />
      </AnimatedCard>

      {/* Real-time Reservation Summary */}
      <AnimatedCard style={styles.summaryCard} delay={100}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>📊 Live Reservations ({selectedDate})</Text>
          {isDemoSchedule && <DemoBadge label="SAMPLE COUNTS" />}
        </View>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryEmoji}>🍳</Text>
            <Text style={styles.summaryVal}>{reservationCounts.breakfast}</Text>
            <Text style={styles.summaryLabel}>Breakfast</Text>
          </View>

          <View style={styles.summaryBox}>
            <Text style={styles.summaryEmoji}>🍛</Text>
            <Text style={styles.summaryVal}>{reservationCounts.lunch}</Text>
            <Text style={styles.summaryLabel}>Lunch</Text>
          </View>

          <View style={styles.summaryBox}>
            <Text style={styles.summaryEmoji}>🍲</Text>
            <Text style={styles.summaryVal}>{reservationCounts.dinner}</Text>
            <Text style={styles.summaryLabel}>Dinner</Text>
          </View>
        </View>
      </AnimatedCard>

      {/* Meal Timing Config Cards */}
      {(['breakfast', 'lunch', 'dinner'] as const).map((meal, index) => {
        const title = meal.charAt(0).toUpperCase() + meal.slice(1);
        const emoji = meal === 'breakfast' ? '🍳' : meal === 'lunch' ? '🍛' : '🍲';
        const windowData = schedule[meal];

        return (
          <AnimatedCard key={meal} style={styles.mealCard} delay={150 + index * 50}>
            <View style={styles.mealHeader}>
              <Text style={styles.mealTitle}>{emoji} {title}</Text>
              <View style={styles.enableRow}>
                <Text style={styles.enableLabel}>{windowData.enabled ? 'ENABLED' : 'DISABLED'}</Text>
                <Switch
                  value={windowData.enabled}
                  onValueChange={(val) => updateMealWindow(meal, 'enabled', val)}
                  trackColor={{ false: '#334155', true: '#38bdf8' }}
                  thumbColor={windowData.enabled ? '#edf96b' : '#94a3b8'}
                />
              </View>
            </View>

            <View style={styles.inputGrid}>
              <View style={styles.inputGroup}>
                <TimePickerField
                  label="Reservation Opens"
                  value={windowData.open_time}
                  onChange={(canonical) => updateMealWindow(meal, 'open_time', canonical)}
                  disabled={isOfflineMode || !windowData.enabled}
                />
              </View>

              <View style={styles.inputGroup}>
                <TimePickerField
                  label="Reservation Cutoff"
                  value={windowData.close_time}
                  onChange={(canonical) => updateMealWindow(meal, 'close_time', canonical)}
                  disabled={isOfflineMode || !windowData.enabled}
                />
              </View>
            </View>
          </AnimatedCard>
        );
      })}

      {/* Supervisor Actions */}
      <View style={styles.actionsContainer}>
        <AnimatedButton style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#1e2329" /> : <Text style={styles.saveBtnText}>💾 Save Schedule</Text>}
        </AnimatedButton>

        <View style={styles.secondaryBtnRow}>
          <TouchableOpacity style={styles.secBtn} onPress={handleCopyTomorrow} disabled={saving}>
            <Text style={styles.secBtnText}>📋 Copy to Tomorrow</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secBtn} onPress={handleResetDefault} disabled={saving}>
            <Text style={styles.secBtnText}>🔄 Reset Defaults</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logsToggleBtn} onPress={() => setShowLogs(!showLogs)}>
          <Text style={styles.logsToggleText}>{showLogs ? 'Hide SMS Audit Logs' : '📩 View SMS Dispatch Logs (' + smsLogs.length + ')'}</Text>
        </TouchableOpacity>
      </View>

      {/* SMS Logs Modal / Section */}
      {showLogs && (
        <AnimatedCard style={styles.logsCard} delay={300}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>📩 Automatic SMS Dispatch Logs</Text>
            {isDemoSmsLogs && <DemoBadge label="SAMPLE LOGS" />}
          </View>
          {smsLogs.length === 0 ? (
            <Text style={styles.emptyLogsText}>No cut-off SMS dispatches recorded yet.</Text>
          ) : (
            smsLogs.map((log, idx) => (
              <View key={idx} style={styles.logItem}>
                <View style={styles.logHeader}>
                  <Text style={styles.logMeal}>{log.meal?.toUpperCase()} ({log.date})</Text>
                  <Text style={[styles.logStatus, log.status === 'sent' || log.status === 'simulated' ? styles.statusSuccess : styles.statusFail]}>
                    {log.status?.toUpperCase()} ({log.provider})
                  </Text>
                </View>
                <Text style={styles.logDetails}>Reserved: {log.reservation_count} students | Cut-off: {log.cutoff_time} | Sent To: {log.sent_to}</Text>
              </View>
            ))
          )}
        </AnimatedCard>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  contentContainer: { width: '100%', maxWidth: 800, alignSelf: 'center', padding: 24, paddingBottom: 60 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 13 },
  headerCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 28, padding: 24, marginBottom: 20,
    borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)'
  },
  welcomeText: { fontSize: 12, color: '#64748b', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  nameText: { fontSize: 24, fontWeight: '800', color: '#edf96b', marginTop: 4, marginBottom: 6 },
  taglineText: { fontSize: 13, color: '#94a3b8', lineHeight: 18 },
  dateCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginBottom: 20, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#edf96b', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  dateRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  dateTab: { flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: 'rgba(15, 23, 42, 0.4)', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)' },
  activeDateTab: { backgroundColor: '#edf96b', borderColor: '#edf96b' },
  dateTabText: { color: '#94a3b8', fontSize: 12, fontWeight: '800' },
  activeDateTabText: { color: '#1e2329' },
  dateInput: { height: 42, backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: 12, paddingHorizontal: 14, color: '#ffffff', fontWeight: '700', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  summaryCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginBottom: 20, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  summaryGrid: { flexDirection: 'row', gap: 12 },
  summaryBox: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: 16, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)' },
  summaryEmoji: { fontSize: 22, marginBottom: 4 },
  summaryVal: { fontSize: 20, fontWeight: '800', color: '#edf96b' },
  summaryLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontWeight: '700' },
  mealCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginBottom: 16, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  mealTitle: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  enableRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  enableLabel: { fontSize: 11, fontWeight: '800', color: '#38bdf8' },
  inputGrid: { flexDirection: 'row', gap: 14 },
  inputGroup: { flex: 1 },
  inputLabel: { fontSize: 11, color: '#94a3b8', fontWeight: '700', marginBottom: 6 },
  timeInput: { height: 42, backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: 12, paddingHorizontal: 12, color: '#ffffff', fontWeight: '700', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  actionsContainer: { gap: 12, marginTop: 10 },
  saveBtn: { backgroundColor: '#edf96b', borderRadius: 20, paddingVertical: 14, alignItems: 'center' },
  saveBtnText: { color: '#1e2329', fontSize: 14, fontWeight: '800' },
  secondaryBtnRow: { flexDirection: 'row', gap: 12 },
  secBtn: { flex: 1, backgroundColor: 'rgba(56, 189, 248, 0.15)', borderRadius: 16, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#38bdf8' },
  secBtnText: { color: '#38bdf8', fontSize: 12, fontWeight: '800' },
  logsToggleBtn: { paddingVertical: 12, alignItems: 'center' },
  logsToggleText: { color: '#edf96b', fontSize: 12, fontWeight: '800' },
  logsCard: { backgroundColor: 'rgba(35, 41, 49, 0.45)', borderRadius: 24, padding: 20, marginTop: 14, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)' },
  emptyLogsText: { color: '#64748b', fontSize: 12 },
  logItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#1a1f26' },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  logMeal: { color: '#edf96b', fontSize: 12, fontWeight: '800' },
  logStatus: { fontSize: 10, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  statusSuccess: { color: '#4ade80', backgroundColor: 'rgba(74, 222, 128, 0.12)' },
  statusFail: { color: '#f43f5e', backgroundColor: 'rgba(244, 63, 94, 0.12)' },
  logDetails: { color: '#94a3b8', fontSize: 11 }
});

export default ReservationScheduleScreen;
