import React, { useState, useEffect } from 'react';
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
  RefreshControl
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { networkService, NetworkState } from '../services/networkService';
import { offlineSyncService } from '../services/offlineSyncService';
import { addOperation, getPendingOperations } from '../services/offlineOperationRepository';
import { saveReservationCache, getReservationCache } from '../repositories/reservationCacheRepository';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { formatWindowSchedule, MealWindowInfo } from '../utils/scheduleUtils';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill, StatusPillType } from '../components/ui/StatusPill';

type MealStatus = 'CONFIRMED' | 'NOT_RESERVED' | 'PENDING_SYNC' | 'CANCELLATION_PENDING' | 'SYNC_FAILED';

export const ReservationScreen: React.FC = () => {
  const { apiUrl, user } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
  const [windowDetails, setWindowDetails] = useState<Record<'breakfast' | 'lunch' | 'dinner', MealWindowInfo>>({
    breakfast: {},
    lunch: {},
    dinner: {}
  });
  const [mealStatuses, setMealStatuses] = useState<{ breakfast: MealStatus; lunch: MealStatus; dinner: MealStatus }>({
    breakfast: 'NOT_RESERVED',
    lunch: 'NOT_RESERVED',
    dinner: 'NOT_RESERVED'
  });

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
    return d.toISOString().split('T')[0];
  };

  const targetDate = getDateString(activeTab);

  const fetchReservations = async (silent = false) => {
    if (!silent) setLoading(true);
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedReservations();
      if (!silent) setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${apiUrl}/reservations/today`, {
        params: {
          date: targetDate,
          bypass: devBypass ? 'true' : 'false'
        }
      });
      
      const res = response.data.reservations;
      setReservations(res);
      setWindows(response.data.windows || { breakfast: false, lunch: false, dinner: false });
      if (response.data.windowDetails) {
        setWindowDetails(response.data.windowDetails);
      } else if (response.data.settings) {
        setWindowDetails(response.data.settings);
      }
      setServerTime(response.data.serverTime);
      setIsOfflineMode(false);
      const now = new Date().toISOString();
      setLastSyncTime(now);

      setMealStatuses({
        breakfast: res.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
        lunch: res.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
        dinner: res.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
      });

      // Save to SQLite Cache with full window & settings metadata
      if (user?.roll_number) {
        saveReservationCache({
          id: `res_${user.roll_number}_${targetDate}`,
          roll_number: user.roll_number,
          reservation_date: targetDate,
          meal_type: 'all',
          status: 'CONFIRMED',
          payload: {
            reservations: res,
            windows: response.data.windows,
            windowDetails: response.data.windowDetails,
            settings: response.data.settings
          },
        }).catch(() => {});
      }
    } catch (err: any) {
      console.warn('Network fetch reservations failed, reading SQLite cache:', err?.message || err);
      setIsOfflineMode(true);
      await loadCachedReservations();
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadCachedReservations = async () => {
    if (!user?.roll_number) return;
    try {
      const cached = await getReservationCache(user.roll_number, targetDate);
      if (cached && cached.payload_json) {
        const payload = cached.payload_json;
        const resData = payload.reservations || (payload.breakfast !== undefined ? payload : null);
        if (resData) setReservations(resData);
        if (payload.windows) setWindows(payload.windows);
        if (payload.windowDetails) setWindowDetails(payload.windowDetails);
        else if (payload.settings) setWindowDetails(payload.settings);
        setLastSyncTime(cached.updated_at || null);

        setMealStatuses({
          breakfast: resData?.breakfast ? 'CONFIRMED' : 'NOT_RESERVED',
          lunch: resData?.lunch ? 'CONFIRMED' : 'NOT_RESERVED',
          dinner: resData?.dinner ? 'CONFIRMED' : 'NOT_RESERVED',
        });
      }

      // Check pending offline operations to overlay state
      const pendingOps = await getPendingOperations();
      const relevant = pendingOps.filter(
        op => op.payload_json?.date === targetDate && op.user_identifier === user.roll_number
      );

      if (relevant.length > 0) {
        const lastOp = relevant[relevant.length - 1];
        if (lastOp.operation_type === 'RESERVE_MEAL' && lastOp.payload_json) {
          setReservations({
            breakfast: Boolean(lastOp.payload_json.breakfast),
            lunch: Boolean(lastOp.payload_json.lunch),
            dinner: Boolean(lastOp.payload_json.dinner),
          });
          setMealStatuses({
            breakfast: lastOp.payload_json.breakfast ? 'PENDING_SYNC' : 'NOT_RESERVED',
            lunch: lastOp.payload_json.lunch ? 'PENDING_SYNC' : 'NOT_RESERVED',
            dinner: lastOp.payload_json.dinner ? 'PENDING_SYNC' : 'NOT_RESERVED',
          });
        } else if (lastOp.operation_type === 'CANCEL_RESERVATION') {
          setReservations({ breakfast: false, lunch: false, dinner: false });
          setMealStatuses({
            breakfast: 'CANCELLATION_PENDING',
            lunch: 'CANCELLATION_PENDING',
            dinner: 'CANCELLATION_PENDING',
          });
        }
      }
    } catch (e) {
      console.warn('Error reading SQLite reservation cache:', e);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchReservations(false);
    }, [activeTab, devBypass, apiUrl])
  );

  useEffect(() => {
    fetchReservations(true);
    // Interval check every 30s to flip window status dynamically as time changes
    const interval = setInterval(() => {
      fetchReservations(true);
    }, 30000);

    const unsubscribeNet = networkService.on('change', () => fetchReservations(true));
    const unsubscribeSync = offlineSyncService.on('stateChange', () => fetchReservations(true));
    return () => {
      clearInterval(interval);
      networkService.off('change', fetchReservations);
      offlineSyncService.off('stateChange', fetchReservations);
    };
  }, [activeTab, devBypass]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReservations(true);
    setRefreshing(false);
  };

  const handleToggle = (meal: 'breakfast' | 'lunch' | 'dinner') => {
    setReservations(prev => ({
      ...prev,
      [meal]: !prev[meal]
    }));
  };

  const handleSaveReservations = async () => {
    setSaving(true);

    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    const studentRoll = user?.roll_number || 'UNKNOWN';

    if (isOffline) {
      try {
        const hasAnyReservation = reservations.breakfast || reservations.lunch || reservations.dinner;

        if (hasAnyReservation) {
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

    try {
      const headers: Record<string, string> = {};
      if (devBypass) {
        headers['x-bypass-windows'] = 'shakthi_mess_supervisor_token_xyz';
      }

      await axios.post(`${apiUrl}/reservations`, {
        date: targetDate,
        breakfast: reservations.breakfast,
        lunch: reservations.lunch,
        dinner: reservations.dinner
      }, { headers });

      Alert.alert('Success', 'Your reservations have been saved.');
      fetchReservations(false);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to submit reservations.';
      Alert.alert('Reservation Denied', errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const getStatusPillInfo = (status: MealStatus): { label: string; type: StatusPillType } => {
    switch (status) {
      case 'CONFIRMED':
        return { label: 'CONFIRMED', type: 'reserved' };
      case 'PENDING_SYNC':
        return { label: 'PENDING SYNC', type: 'pending' };
      case 'CANCELLATION_PENDING':
        return { label: 'CANCEL PENDING', type: 'pending' };
      case 'SYNC_FAILED':
        return { label: 'SYNC FAILED', type: 'failed' };
      case 'NOT_RESERVED':
      default:
        return { label: 'NOT RESERVED', type: 'not_reserved' };
    }
  };

  const renderMealCard = (
    meal: 'breakfast' | 'lunch' | 'dinner',
    title: string,
    hoursInfo: string,
    icon: string
  ) => {
    const isReserved = reservations[meal];
    const isOpen = devBypass || windows[meal] || isOfflineMode;
    const currentStatus = mealStatuses[meal];
    const statusPill = getStatusPillInfo(currentStatus);

    return (
      <View style={[styles.mealCard, shadows.medium]}>
        <View style={styles.mealCardTop}>
          <View style={styles.mealTitleRow}>
            <View style={styles.mealIconCircle}>
              <Text style={styles.mealEmoji}>{icon}</Text>
            </View>
            <View style={{ marginLeft: spacing.sm, flex: 1 }}>
              <Text style={styles.mealCardTitle}>{title}</Text>
              <Text style={styles.mealCardSubtitle}>{hoursInfo}</Text>
            </View>
          </View>
          <StatusPill
            label={isOpen ? (isOfflineMode ? 'OFFLINE READY' : 'WINDOW OPEN') : 'CLOSED'}
            type={isOpen ? 'reserved' : 'failed'}
            size="sm"
          />
        </View>

        <View style={styles.mealCardBottom}>
          <View>
            <Text style={styles.statusLabelText}>Status</Text>
            <StatusPill
              label={statusPill.label}
              type={statusPill.type}
              size="sm"
              style={{ marginTop: 2 }}
            />
          </View>

          <View style={styles.switchWrapper}>
            <Text style={[styles.switchStateText, isReserved ? styles.switchOn : styles.switchOff]}>
              {isReserved ? 'RESERVE' : 'SKIP'}
            </Text>
            <Switch
              value={isReserved}
              onValueChange={() => handleToggle(meal)}
              disabled={saving || (!isOpen && !isOfflineMode)}
              trackColor={{ false: colors.inputBorder, true: colors.accentYellow }}
              thumbColor={isReserved ? colors.primaryDarkText : '#889299'}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screenWrapper}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentYellow}
          />
        }
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <Text style={styles.headerTitle}>Meal Reservation</Text>
          <Text style={styles.headerSubtitle}>
            Reserve upcoming meals to build mess sustainability
          </Text>

          {/* OFFLINE STATUS PILL */}
          {isOfflineMode && (
            <View style={styles.offlineNotice}>
              <Text style={styles.offlineNoticeText}>
                OFFLINE MODE • Showing cached reservations ({formatSyncTimestamp(lastSyncTime)})
              </Text>
            </View>
          )}

          {/* TAB SELECTOR: TODAY VS TOMORROW */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'today' ? styles.tabButtonActive : styles.tabButtonInactive]}
              onPress={() => setActiveTab('today')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'today' }}
            >
              <Text style={[styles.tabText, activeTab === 'today' ? styles.tabTextActive : styles.tabTextInactive]}>
                Today ({getDateString('today')})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'tomorrow' ? styles.tabButtonActive : styles.tabButtonInactive]}
              onPress={() => setActiveTab('tomorrow')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'tomorrow' }}
            >
              <Text style={[styles.tabText, activeTab === 'tomorrow' ? styles.tabTextActive : styles.tabTextInactive]}>
                Tomorrow ({getDateString('tomorrow')})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* MEAL CARDS LIST */}
        <View style={styles.cardsListContainer}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.accentYellow} />
              <Text style={styles.loadingText}>Fetching meal schedules...</Text>
            </View>
          ) : (
            <>
              {renderMealCard(
                'breakfast',
                'Breakfast',
                formatWindowSchedule(windowDetails.breakfast, targetDate, 'breakfast'),
                '🍳'
              )}
              {renderMealCard(
                'lunch',
                'Lunch',
                formatWindowSchedule(windowDetails.lunch, targetDate, 'lunch'),
                '🍛'
              )}
              {renderMealCard(
                'dinner',
                'Dinner',
                formatWindowSchedule(windowDetails.dinner, targetDate, 'dinner'),
                '🍲'
              )}
            </>
          )}
        </View>

        {/* PRIMARY SAVE CTA */}
        <View style={styles.ctaContainer}>
          <PillButton
            label="SAVE RESERVATIONS"
            onPress={handleSaveReservations}
            variant="accent"
            size="lg"
            loading={saving}
          />
        </View>

        {/* CUTOFF BYPASS DEVELOPER CONTROL */}
        <View style={styles.devBypassBox}>
          <Text style={styles.devBypassLabel}>Developer Cutoff Bypass</Text>
          <Switch
            value={devBypass}
            onValueChange={setDevBypass}
            trackColor={{ false: colors.subtleBorderDark, true: colors.accentYellow }}
            thumbColor={devBypass ? colors.primaryDarkText : '#889299'}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.deepDark,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
  },
  // Top Header
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  offlineNotice: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
    alignSelf: 'flex-start',
  },
  offlineNoticeText: {
    fontSize: typography.micro,
    color: colors.error,
    fontWeight: '700',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    padding: 4,
    marginTop: spacing.lg,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.accentYellow,
  },
  tabButtonInactive: {
    backgroundColor: 'transparent',
  },
  tabText: {
    fontSize: typography.caption,
    fontWeight: '700',
  },
  tabTextActive: {
    color: colors.primaryDarkText,
  },
  tabTextInactive: {
    color: colors.textOnDark,
  },
  // Cards List
  cardsListContainer: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  mealCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    borderRadius: radius.card, // 28
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  mealCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  mealIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealEmoji: {
    fontSize: 20,
  },
  mealCardTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  mealCardSubtitle: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  mealCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.inputBorder,
  },
  statusLabelText: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    textTransform: 'uppercase',
  },
  switchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchStateText: {
    fontSize: typography.micro,
    fontWeight: '800',
    marginRight: spacing.xs,
    letterSpacing: 0.5,
  },
  switchOn: {
    color: colors.primaryDarkText,
  },
  switchOff: {
    color: colors.secondaryDarkText,
  },
  ctaContainer: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  devBypassBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.xl,
    padding: spacing.md,
    backgroundColor: colors.deepDark,
    borderRadius: radius.smallCard,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  devBypassLabel: {
    fontSize: typography.caption,
    fontWeight: '600',
    color: colors.textOnDarkMuted,
  },
  loadingContainer: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textOnDarkMuted,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
});

export default ReservationScreen;
