import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Switch,
  ActivityIndicator, 
  ScrollView, 
  Alert,
  Platform,
  TouchableOpacity,
  Modal,
  TextInput
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService, SyncState } from '../services/offlineSyncService';
import { addOperation, getPendingOperations, deleteOperation } from '../services/offlineOperationRepository';
import { saveReservationCache, getReservationCache } from '../repositories/reservationCacheRepository';
import { saveMealSettingsCache, getMealSettingsCacheByDate } from '../repositories/mealSettingsCacheRepository';
import { formatDisplayTime, formatSyncTimestamp, getTodayDateString, getTomorrowDateString, formatDisplayDate } from '../utils/dateUtils';
import { ensureReservationDeviceToken, getDeviceTokenHeader, getReservationAuthRequirement, getReservationBindingErrorMessage, MEAL_PASSWORD_HEADER, verifyFingerprintForReservation } from '../services/reservationDeviceBinding';
import { perfLogger } from '../services/performanceLogger';
import { notificationService } from '../services/notificationService';
import { RouteProp, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';

type MealStatus = 'CONFIRMED' | 'NOT_RESERVED' | 'PENDING_SYNC' | 'CANCELLATION_PENDING' | 'SYNC_FAILED';
type Meal = 'breakfast' | 'lunch' | 'dinner';
type WindowStatus = 'NOT_OPEN_YET' | 'OPEN' | 'CLOSED' | 'DISABLED' | 'UNAVAILABLE';

interface MealWindow {
  open_time: string;
  close_time: string;
  enabled?: boolean;
}

interface ScheduleData {
  date: string;
  breakfast?: MealWindow;
  lunch?: MealWindow;
  dinner?: MealWindow;
}

interface WindowDetail {
  open: boolean;
  status: WindowStatus;
  code?: string;
}

const ReservationScreen: React.FC = () => {
  const { apiUrl, user } = useAuth();
  const route = useRoute<RouteProp<RootStackParamList, 'Reservation'>>();
  
  const initialTab = (route.params?.targetDate && route.params.targetDate === getTomorrowDateString()) ? 'tomorrow' : 'today';
  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>(initialTab);
  const [highlightMeal, setHighlightMeal] = useState<string | null>(route.params?.targetMeal || null);
  const [loading, setLoading] = useState(false);
  const [refreshingServer, setRefreshingServer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverTime, setServerTime] = useState<string>('');
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  
  // Developer Bypass state
  const [devBypass, setDevBypass] = useState(false);
  
  // State for the reservations and their window status
  const [reservations, setReservations] = useState<{ breakfast: boolean; lunch: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    dinner: false
  });
  const [windows, setWindows] = useState<{ breakfast: boolean; lunch: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    dinner: false
  });
  const [scheduleData, setScheduleData] = useState<ScheduleData | null>(null);
  const [windowDetails, setWindowDetails] = useState<Record<Meal, WindowDetail> | null>(null);
  const [scheduleUnavailable, setScheduleUnavailable] = useState(false);
  const [mealStatuses, setMealStatuses] = useState<{ breakfast: MealStatus; lunch: MealStatus; dinner: MealStatus }>({
    breakfast: 'NOT_RESERVED',
    lunch: 'NOT_RESERVED',
    dinner: 'NOT_RESERVED'
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  
  // Display counts returned from successful submits
  const [counts, setCounts] = useState<{ breakfast: number; lunch: number; dinner: number } | null>(null);
  const [mealPassword, setMealPassword] = useState('');
  const [passwordPromptVisible, setPasswordPromptVisible] = useState(false);
  const [passwordPromptAction, setPasswordPromptAction] = useState<'reserve' | 'cancel'>('reserve');
  const passwordPromptResolver = useRef<((password: string | null) => void) | null>(null);

  // Helper to format date strings for the backend
  const getDateString = (type: 'today' | 'tomorrow') => {
    const d = new Date();
    if (serverTime) {
      const sTime = new Date(serverTime);
      d.setTime(sTime.getTime());
    }
    if (type === 'tomorrow') {
      d.setDate(d.getDate() + 1);
    }
    return getTodayDateString(d);
  };

  const targetDate = getDateString(activeTab);
  const requestMealPassword = (action: 'reserve' | 'cancel'): Promise<string | null> => {
    setMealPassword('');
    setPasswordPromptAction(action);
    setPasswordPromptVisible(true);
    return new Promise(resolve => {
      passwordPromptResolver.current = resolve;
    });
  };

  const closePasswordPrompt = (password: string | null) => {
    const resolver = passwordPromptResolver.current;
    passwordPromptResolver.current = null;
    setPasswordPromptVisible(false);
    setMealPassword('');
    resolver?.(password);
  };

  // Fetch reservations for the selected date with Cache-First + Stale-While-Revalidate
  const fetchReservations = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    // 1. Cache-First: Always render cached SQLite reservation & window state immediately (<20ms)
    const cacheStart = Date.now();
    await loadCachedReservations();
    perfLogger.record('PERF_RESERVATION_LOAD', Date.now() - cacheStart, { phase: 'cache_render' });

    if (isOffline) {
      setIsOfflineMode(true);
      setLoading(false);
      return;
    }

    // 2. Background Revalidation: Fetch fresh data without blanking the screen
    setRefreshingServer(true);
    const netStart = Date.now();
    try {
      const response = await axios.get(`${apiUrl}/reservations/today`, {
        params: {
          date: targetDate,
          bypass: devBypass ? 'true' : 'false'
        },
        timeout: 8000
      });
      
      perfLogger.record('PERF_RESERVATION_LOAD', Date.now() - netStart, { phase: 'server_revalidate' });

      const res = response.data.reservations;
      setReservations(res);
      setWindows(response.data.windows);
      setScheduleData(response.data.settings || null);
      setWindowDetails(response.data.windowDetails || null);
      setScheduleUnavailable(!response.data.settings);
      setServerTime(response.data.serverTime);
      setIsOfflineMode(false);
      const now = new Date().toISOString();
      setLastSyncTime(now);

      setMealStatuses({
        breakfast: res.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
        lunch: res.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
        dinner: res.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
      });

      // Save fresh data to SQLite Cache
      if (user?.roll_number) {
        saveReservationCache({
          id: `res_${user.roll_number}_${targetDate}`,
          roll_number: user.roll_number,
          reservation_date: targetDate,
          meal_type: 'all',
          status: 'CONFIRMED',
          payload: { reservations: res, windows: response.data.windows, settings: response.data.settings, windowDetails: response.data.windowDetails },
        }).catch(() => {});
        if (response.data.settings) {
          saveMealSettingsCache({
            id: `settings_${targetDate}`,
            settings_date: targetDate,
            payload: { schedule: response.data.settings, windowDetails: response.data.windowDetails },
          }).catch(() => {});

          // Refresh student native meal reminders for this date
          notificationService.scheduleStudentMealReminders(
            { date: targetDate, ...response.data.settings },
            res,
            30
          ).catch((e) => console.warn('[Reservation] Reminder scheduling error:', e));
        }
      }
    } catch (err: any) {
      console.warn('Network fetch reservations failed, retained SQLite cache:', err?.message || err);
      setIsOfflineMode(true);
    } finally {
      setLoading(false);
      setRefreshingServer(false);
    }
  };

  const loadCachedReservations = async () => {
    if (!user?.roll_number) return;
    try {
      const cached = await getReservationCache(user.roll_number, targetDate);
      if (cached && cached.payload_json) {
        const payload = cached.payload_json;
        if (payload.reservations) {
          setReservations(payload.reservations);
          setMealStatuses({
            breakfast: payload.reservations.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
            lunch: payload.reservations.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
            dinner: payload.reservations.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
          });
        }
        if (payload.windows) {
          setWindows(payload.windows);
        }
        if (payload.settings) {
          setScheduleData(payload.settings);
          setScheduleUnavailable(false);
        }
        if (payload.windowDetails) {
          setWindowDetails(payload.windowDetails);
        }
        setLastSyncTime(cached.updated_at || null);
      }

      const cachedSettings = await getMealSettingsCacheByDate(targetDate);
      if (cachedSettings?.payload_json?.schedule) {
        const schedule = cachedSettings.payload_json.schedule;
        const details = cachedSettings.payload_json.windowDetails || null;
        setScheduleData(schedule);
        setWindowDetails(details);
        if (details) {
          setWindows({
            breakfast: Boolean(details.breakfast?.open),
            lunch: Boolean(details.lunch?.open),
            dinner: Boolean(details.dinner?.open),
          });
        }
        setScheduleUnavailable(false);
        setLastSyncTime(cachedSettings.updated_at || null);
      } else if (!cached) {
        setScheduleData(null);
        setWindowDetails(null);
        setWindows({ breakfast: false, lunch: false, dinner: false });
        setScheduleUnavailable(true);
      }

      // Check for pending offline operations for this date
      const pendingOps = await getPendingOperations();
      for (const op of pendingOps) {
        const p = typeof op.payload_json === 'string' ? JSON.parse(op.payload_json) : op.payload_json;
        if (p.date === targetDate) {
          if (op.operation_type === 'RESERVE_MEAL') {
            setMealStatuses(prev => ({
              ...prev,
              breakfast: p.breakfast ? 'PENDING_SYNC' : prev.breakfast,
              lunch: p.lunch ? 'PENDING_SYNC' : prev.lunch,
              dinner: p.dinner ? 'PENDING_SYNC' : prev.dinner,
            }));
            setReservations(prev => ({
              ...prev,
              breakfast: p.breakfast !== undefined ? p.breakfast : prev.breakfast,
              lunch: p.lunch !== undefined ? p.lunch : prev.lunch,
              dinner: p.dinner !== undefined ? p.dinner : prev.dinner,
            }));
          } else if (op.operation_type === 'CANCEL_RESERVATION') {
            const meal = p.meal_type as 'breakfast' | 'lunch' | 'dinner';
            if (meal) {
              setMealStatuses(prev => ({ ...prev, [meal]: 'CANCELLATION_PENDING' }));
              setReservations(prev => ({ ...prev, [meal]: false }));
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error loading cached reservations:', e);
    }
  };

  useEffect(() => {
    fetchReservations();

    const onNetChange = () => {
      fetchReservations();
    };
    networkService.on('change', onNetChange);

    const onSyncChange = (state: SyncState) => {
      if (state.status === 'SUCCESS') {
        setStatusMessage('Offline changes synchronized successfully.');
        fetchReservations();
        setTimeout(() => setStatusMessage(null), 4000);
      } else if (state.status === 'ERROR') {
        if (state.lastError && (state.lastError.includes('cutoff') || state.lastError.includes('expired'))) {
          setStatusMessage('Reservation could not be confirmed because the reservation period has closed.');
        }
      }
    };
    offlineSyncService.on('stateChange', onSyncChange);

    return () => {
      networkService.off('change', onNetChange);
      offlineSyncService.off('stateChange', onSyncChange);
    };
  }, [activeTab, devBypass]);

  const handleToggle = (meal: 'breakfast' | 'lunch' | 'dinner') => {
    setReservations(prev => ({
      ...prev,
      [meal]: !prev[meal]
    }));
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    const anyReservedForAction = reservations.breakfast || reservations.lunch || reservations.dinner;
    const actionType: 'reserve' | 'cancel' = anyReservedForAction ? 'reserve' : 'cancel';
    const closedSelectedMeal = (['breakfast', 'lunch', 'dinner'] as Meal[]).find(meal => reservations[meal] && !windows[meal]);
    if (closedSelectedMeal) {
      Alert.alert(
        'Reservation Closed',
        scheduleUnavailable
          ? 'Reservation schedule unavailable. Connect to the server before reserving.'
          : `${closedSelectedMeal.charAt(0).toUpperCase() + closedSelectedMeal.slice(1)} reservation is not open for this meal date.`
      );
      setSaving(false);
      return;
    }

    let mealActionPassword: string | null = null;

    try {
      const authRequirement = await getReservationAuthRequirement();
      if (authRequirement.mode === 'blocked') {
        Alert.alert('Fingerprint Required', authRequirement.message || 'Fingerprint is required for meal reservations on this phone.');
        setSaving(false);
        return;
      }

      if (authRequirement.mode === 'fingerprint') {
        const biometricOk = await verifyFingerprintForReservation(actionType);
        if (!biometricOk) {
          setSaving(false);
          return;
        }
      } else {
        if (isOffline) {
          Alert.alert('Internet Required', 'Internet connection is required to verify your password on this device.');
          setSaving(false);
          return;
        }
        const enteredPassword = await requestMealPassword(actionType);
        if (!enteredPassword) {
          setSaving(false);
          return;
        }
        mealActionPassword = enteredPassword;
      }
    } catch (err: any) {
      Alert.alert('Reservation Authentication Required', err?.message || 'Reservation authentication could not be completed.');
      setSaving(false);
      return;
    }
if (isOffline) {
      // Offline Reservation / Cancellation Handling
      try {
        const studentRoll = user?.roll_number || 'UNKNOWN';
        const deviceHeaders = await getDeviceTokenHeader(user?.roll_number);
        if (!deviceHeaders['X-SmartMess-Device-Token']) {
          Alert.alert('Reservation Device Required', 'This device is not registered for meal reservations. Connect to the server and contact the mess supervisor if this account was registered on another device.');
          setSaving(false);
          return;
        }

        // Check if previously queued pending operation exists for this date and collapse safely
        const pendingOps = await getPendingOperations();
        for (const op of pendingOps) {
          const p = typeof op.payload_json === 'string' ? JSON.parse(op.payload_json) : op.payload_json;
          if (p.date === targetDate) {
            await deleteOperation(op.operation_id);
          }
        }

        // Determine if any meal is reserved
        const anyReserved = reservations.breakfast || reservations.lunch || reservations.dinner;

        if (anyReserved) {
          await addOperation({
            user_identifier: studentRoll,
            user_role: 'student',
            operation_type: 'RESERVE_MEAL',
            payload_json: {
              date: targetDate,
              breakfast: reservations.breakfast,
              lunch: reservations.lunch,
              dinner: reservations.dinner,
              roll_number: studentRoll,
            },
          });

          setMealStatuses({
            breakfast: reservations.breakfast ? 'PENDING_SYNC' : 'NOT_RESERVED',
            lunch: reservations.lunch ? 'PENDING_SYNC' : 'NOT_RESERVED',
            dinner: reservations.dinner ? 'PENDING_SYNC' : 'NOT_RESERVED',
          });

          Alert.alert(
            'Saved Offline',
            'Reservation saved offline. It will be synchronized when connection is restored.'
          );
        } else {
          // All unreserved -> queue CANCEL_RESERVATION
          await addOperation({
            user_identifier: studentRoll,
            user_role: 'student',
            operation_type: 'CANCEL_RESERVATION',
            payload_json: {
              date: targetDate,
              roll_number: studentRoll,
            },
          });

          setMealStatuses({
            breakfast: 'CANCELLATION_PENDING',
            lunch: 'CANCELLATION_PENDING',
            dinner: 'CANCELLATION_PENDING',
          });

          Alert.alert(
            'Cancellation Saved Offline',
            'Cancellation saved offline and will synchronize when connection returns.'
          );
        }

        await offlineSyncService.updatePendingCount();
      } catch (err: any) {
        Alert.alert('Error', 'Failed to save offline reservation');
      } finally {
        setSaving(false);
      }
      return;
    }

    const actionStart = Date.now();
    try {
      const deviceToken = await ensureReservationDeviceToken(apiUrl, user?.roll_number);
      const headers: Record<string, string> = { 'X-SmartMess-Device-Token': deviceToken };
      if (mealActionPassword) {
        headers[MEAL_PASSWORD_HEADER] = mealActionPassword;
      }
      const response = await axios.post(`${apiUrl}/reservations`, {
        date: targetDate,
        breakfast: reservations.breakfast,
        lunch: reservations.lunch,
        dinner: reservations.dinner
      }, { headers, timeout: 10000 });

      perfLogger.record(anyReservedForAction ? 'PERF_RESERVE_ACTION' : 'PERF_CANCEL_ACTION', Date.now() - actionStart);

      const savedRes = response.data.reservation || {
        breakfast: reservations.breakfast,
        lunch: reservations.lunch,
        dinner: reservations.dinner
      };
      setReservations({
        breakfast: Boolean(savedRes.breakfast),
        lunch: Boolean(savedRes.lunch),
        dinner: Boolean(savedRes.dinner)
      });
      setMealStatuses({
        breakfast: savedRes.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
        lunch: savedRes.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
        dinner: savedRes.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
      });

      if (user?.roll_number) {
        saveReservationCache({
          id: `res_${user.roll_number}_${targetDate}`,
          roll_number: user.roll_number,
          reservation_date: targetDate,
          meal_type: 'all',
          status: 'CONFIRMED',
          payload: { reservations: savedRes, windows, settings: scheduleData, windowDetails },
        }).catch(() => {});
      }

      // CRITICAL RULE: For each meal:
      // If reserved -> cancel reminder immediately
      // If cancelled -> re-schedule if cutoff is in future
      const mealsToCheck: Array<'breakfast' | 'lunch' | 'dinner'> = ['breakfast', 'lunch', 'dinner'];
      for (const m of mealsToCheck) {
        if (savedRes[m]) {
          notificationService.onMealReserved(targetDate, m).catch(() => {});
        } else if (scheduleData) {
          notificationService.onMealReservationCancelled(targetDate, m, { ...scheduleData, date: targetDate }).catch(() => {});
        }
      }

      setCounts(response.data.attendance || null);
      Alert.alert('Success', 'Your reservations have been saved.');
    } catch (err: any) {
      const errorMsg = getReservationBindingErrorMessage(err) || 'Failed to submit reservations.';
      Alert.alert('Reservation Denied', errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const getStatusDisplay = (status: MealStatus) => {
    switch (status) {
      case 'CONFIRMED':
        return { text: 'Reserved (Confirmed)', style: styles.statusYes };
      case 'PENDING_SYNC':
        return { text: 'Pending Synchronization', style: styles.statusPending };
      case 'CANCELLATION_PENDING':
        return { text: 'Cancellation Pending', style: styles.statusCancelling };
      case 'SYNC_FAILED':
        return { text: 'Sync Failed', style: styles.statusFailed };
      default:
        return { text: 'Not Reserved', style: styles.statusNo };
    }
  };

  const renderMealItem = (
    meal: Meal,
    title: string,
    hoursInfo: string,
    emoji: string
  ) => {
    const isReserved = reservations[meal];
    const isOpen = windows[meal];
    const currentStatus = mealStatuses[meal];
    const statusInfo = getStatusDisplay(currentStatus);
    const mealWindow = scheduleData?.[meal];
    const detail = windowDetails?.[meal];
    const mealInfo = mealWindow
      ? `Meal Date: ${formatDisplayDate(scheduleData?.date || targetDate)} • Opens: ${formatDisplayTime(mealWindow.open_time)} • Cutoff: ${formatDisplayTime(mealWindow.close_time)}`
      : 'Reservation schedule unavailable';
    const timingStatus = detail?.status === 'NOT_OPEN_YET'
      ? `Reservation opens at ${formatDisplayTime(mealWindow?.open_time)}`
      : detail?.status === 'OPEN'
        ? 'OPEN'
        : detail?.status === 'CLOSED'
          ? 'Reservation closed'
          : 'Reservation schedule unavailable';
    
    // Choose border color accent depending on the meal
    const borderAccentStyle = meal === 'breakfast' 
      ? { borderLeftColor: '#f97316' } 
      : meal === 'lunch' 
        ? { borderLeftColor: '#2dd4bf' } 
        : { borderLeftColor: '#edf96b' };

    const badgeStyle = meal === 'breakfast' 
      ? { backgroundColor: 'rgba(249, 115, 22, 0.15)' } 
      : meal === 'lunch' 
        ? { backgroundColor: 'rgba(45, 212, 191, 0.15)' } 
        : { backgroundColor: 'rgba(237, 249, 107, 0.15)' };

    return (
      <View style={[styles.mealCard, borderAccentStyle, !isOpen ? styles.mealCardClosed : {}]}>
        <View style={styles.mealHeader}>
          <View style={styles.mealMeta}>
            <View style={[styles.mealBadge, badgeStyle]}>
              <Text style={styles.mealBadgeText}>{emoji}</Text>
            </View>
            <View>
              <Text style={styles.mealTitle}>{title}</Text>
              <Text style={styles.mealHours}>{mealInfo}</Text>
              <Text style={styles.mealWindowStatus}>{timingStatus}</Text>
            </View>
          </View>
          <View style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeClosed]}>
            <Text style={[styles.badgeText, isOpen ? styles.badgeTextOpen : styles.badgeTextClosed]}>
              {isOpen ? 'WINDOW OPEN' : (detail?.status === 'NOT_OPEN_YET' ? 'NOT OPEN YET' : 'CLOSED')}
            </Text>
          </View>
        </View>

        <View style={styles.mealActions}>
          <View>
            <Text style={styles.statusLabel}>Reservation Status:</Text>
            <Text style={[styles.statusValue, statusInfo.style]}>
              {statusInfo.text}
            </Text>
          </View>
          <Switch 
            value={isReserved}
            onValueChange={() => handleToggle(meal)}
            disabled={saving || !isOpen}
            trackColor={{ false: '#1a1f26', true: '#38bdf8' }}
            thumbColor={isReserved ? '#ffffff' : '#64748b'}
          />
        </View>
      </View>
    );
  };


  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Offline Status Badge */}
      {isOfflineMode && (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineNoticeText}>
            📱 OFFLINE MODE • Showing last synchronized reservations and schedule ({formatSyncTimestamp(lastSyncTime)})
          </Text>
        </View>
      )}

      {/* Sync / Status Alert Card */}
      {statusMessage && (
        <AnimatedCard style={styles.statusAlertCard} delay={0}>
          <Text style={styles.statusAlertText}>{statusMessage}</Text>
        </AnimatedCard>
      )}

      {/* Tab Selector */}
      <View style={styles.tabsContainer}>
        <AnimatedButton 
          style={[styles.tabButton, activeTab === 'today' ? styles.activeTabButton : {}]}
          onPress={() => {
            setCounts(null);
            setActiveTab('today');
          }}
        >
          <Text style={[styles.tabText, activeTab === 'today' ? styles.activeTabText : {}]}>
            Today ({formatDisplayDate(getDateString('today'))})
          </Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.tabButton, activeTab === 'tomorrow' ? styles.activeTabButton : {}]}
          onPress={() => {
            setCounts(null);
            setActiveTab('tomorrow');
          }}
        >
          <Text style={[styles.tabText, activeTab === 'tomorrow' ? styles.activeTabText : {}]}>
            Tomorrow ({formatDisplayDate(getDateString('tomorrow'))})
          </Text>
        </AnimatedButton>
      </View>

      {/* Loading state */}
      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" style={{ marginVertical: 35 }} />
      ) : (
        <View style={styles.cardsList}>
          {renderMealItem('breakfast', 'Breakfast', 'Opens previous evening 6:00 PM - 10:00 PM', '🍳')}
          {renderMealItem('lunch', 'Lunch', 'Opens same day 6:00 AM - 10:00 AM', '🍛')}
          {renderMealItem('dinner', 'Dinner', 'Opens same day 12:00 PM - 4:00 PM', '🍲')}
        </View>
      )}

      {/* Submission Counts Preview */}
      {counts && (
        <AnimatedCard style={styles.countsCard} delay={100}>
          <Text style={styles.countsTitle}>Live Total Attendance Counts for {targetDate}</Text>
          <View style={styles.countsRow}>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.breakfast}</Text>
              <Text style={styles.countLabel}>Breakfast</Text>
            </View>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.lunch}</Text>
              <Text style={styles.countLabel}>Lunch</Text>
            </View>
            <View style={styles.countItem}>
              <Text style={styles.countNumber}>{counts.dinner}</Text>
              <Text style={styles.countLabel}>Dinner</Text>
            </View>
          </View>
        </AnimatedCard>
      )}

      {/* Submit Button */}
      <AnimatedButton 
        style={[styles.submitButton, saving ? styles.submitButtonDisabled : {}]}
        onPress={handleSubmit}
      >
        {saving ? (
          <ActivityIndicator color="#111827" />
        ) : (
          <Text style={styles.submitButtonText}>Submit Reservations</Text>
        )}
      </AnimatedButton>
      <Modal
        visible={passwordPromptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => closePasswordPrompt(null)}
      >
        <View style={styles.passwordOverlay}>
          <View style={styles.passwordDialog}>
            <Text style={styles.passwordTitle}>{passwordPromptAction === 'reserve' ? 'Verify & Reserve' : 'Verify & Cancel'}</Text>
            <Text style={styles.passwordSubtitle}>Enter your student account password to continue on this registered device.</Text>
            <TextInput
              style={styles.passwordInput}
              value={mealPassword}
              onChangeText={setMealPassword}
              placeholder="Student account password"
              placeholderTextColor="#64748b"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.passwordActions}>
              <AnimatedButton style={styles.passwordCancelButton} onPress={() => closePasswordPrompt(null)}>
                <Text style={styles.passwordCancelText}>Cancel</Text>
              </AnimatedButton>
              <AnimatedButton
                style={[styles.passwordSubmitButton, !mealPassword ? styles.submitButtonDisabled : {}]}
                onPress={() => mealPassword ? closePasswordPrompt(mealPassword) : undefined}
              >
                <Text style={styles.passwordSubmitText}>{passwordPromptAction === 'reserve' ? 'Verify & Reserve' : 'Verify & Cancel'}</Text>
              </AnimatedButton>
            </View>
          </View>
        </View>
      </Modal>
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
    maxWidth: 600,
    alignSelf: 'center',
    padding: 24,
    alignItems: 'stretch',
  },
  devPanel: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 20,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  devRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  devTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  devDesc: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2,
  },
  timeInfo: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 8,
    fontStyle: 'italic',
  },
  tabsContainer: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 18,
    padding: 4,
    marginBottom: 20,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 14,
  },
  activeTabButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  activeTabText: {
    color: '#ffffff',
  },
  cardsList: {
    width: '100%',
    gap: 16,
  },
  mealCard: {
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderLeftWidth: 5,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  mealCardClosed: {
    opacity: 0.6,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1f26',
    paddingBottom: 12,
    marginBottom: 16,
  },
  mealMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mealBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  mealBadgeText: {
    fontSize: 18,
  },
  mealTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  mealHours: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  mealWindowStatus: {
    fontSize: 10,
    color: '#edf96b',
    marginTop: 2,
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeOpen: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
  },
  badgeClosed: {
    backgroundColor: 'rgba(237, 249, 107, 0.15)',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  badgeTextOpen: {
    color: '#2dd4bf',
  },
  badgeTextClosed: {
    color: '#edf96b',
  },
  mealActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  statusYes: {
    color: '#38bdf8',
  },
  statusNo: {
    color: '#64748b',
  },
  statusPending: {
    color: '#eab308',
  },
  statusCancelling: {
    color: '#f97316',
  },
  statusFailed: {
    color: '#ef4444',
  },
  offlineNotice: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
    alignItems: 'center',
  },
  offlineNoticeText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusAlertCard: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    alignItems: 'center',
  },
  statusAlertText: {
    color: '#bae6fd',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  countsCard: {

    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 24,
    padding: 20,
    marginTop: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  countsTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  countsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  countItem: {
    alignItems: 'center',
  },
  countNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#38bdf8',
  },
  countLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  submitButton: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
  passwordOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    padding: 24,
  },
  passwordDialog: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: '#232931',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 18,
  },
  passwordTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  passwordSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
    marginBottom: 14,
  },
  passwordInput: {
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 14,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  passwordCancelButton: {
    flex: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  passwordSubmitButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  passwordCancelText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '800',
  },
  passwordSubmitText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '800',
  },
});

export default ReservationScreen;
