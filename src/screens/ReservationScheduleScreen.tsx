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
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { saveMealSettingsCache, getMealSettingsCacheByDate } from '../repositories/mealSettingsCacheRepository';
import { networkService, NetworkState } from '../services/networkService';
import { formatSyncTimestamp } from '../utils/dateUtils';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';
import { Icon } from '../components/ui/Icon';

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
  date: new Date().toISOString().split('T')[0],
  breakfast: { open_time: '06:00', close_time: '09:30', enabled: true },
  lunch: { open_time: '10:30', close_time: '13:00', enabled: true },
  dinner: { open_time: '17:00', close_time: '20:00', enabled: true }
};

export const ReservationScheduleScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [schedule, setSchedule] = useState<ScheduleState>(DEFAULT_SCHEDULE);
  const [reservationCounts, setReservationCounts] = useState<{ breakfast: number; lunch: number; dinner: number; total: number }>({
    breakfast: 0, lunch: 0, dinner: 0, total: 0
  });
  
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const scheduleCache = React.useRef<Record<string, { schedule: ScheduleState; counts: any }>>({});

  const loadCachedSettings = async (dateStr: string) => {
    try {
      const cached = await getMealSettingsCacheByDate(dateStr);
      if (cached && cached.payload_json) {
        const p = cached.payload_json;
        if (p.schedule) setSchedule(p.schedule);
        if (p.counts) setReservationCounts(p.counts);
        setLastSyncTime(cached.updated_at || null);
      }
    } catch (e) {
      console.warn('Error loading cached meal settings from SQLite:', e);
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

    if (scheduleCache.current[dateStr]) {
      const cached = scheduleCache.current[dateStr];
      setSchedule(cached.schedule);
      setReservationCounts(cached.counts);
      if (!silent) setLoading(false);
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
        
        scheduleCache.current[dateStr] = {
          schedule: fetchedSchedule,
          counts: fetchedCounts
        };

        setSchedule(fetchedSchedule);
        setReservationCounts(fetchedCounts);
        setIsOfflineMode(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        saveMealSettingsCache({
          id: `settings_${dateStr}`,
          settings_date: dateStr,
          payload: { schedule: fetchedSchedule, counts: fetchedCounts },
        }).catch(() => {});
      }
    } catch (err: any) {
      console.warn('Network error loading meal schedules, falling back to cache:', err);
      setIsOfflineMode(true);
      await loadCachedSettings(dateStr);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSchedule(selectedDate);
    const unsubscribe = networkService.on('change', () => fetchSchedule(selectedDate, true));
    return () => {
      networkService.off('change', () => fetchSchedule(selectedDate, true));
    };
  }, [selectedDate]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchSchedule(selectedDate);
  };

  const handleTimeChange = (meal: 'breakfast' | 'lunch' | 'dinner', field: 'open_time' | 'close_time', val: string) => {
    setSchedule(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: val
      }
    }));
  };

  const handleToggleMeal = (meal: 'breakfast' | 'lunch' | 'dinner', val: boolean) => {
    setSchedule(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        enabled: val
      }
    }));
  };

  const handleSave = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert('Offline Mode', 'This action requires connection to the SMART MESS server.');
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings`, schedule);
      Alert.alert('Success', 'Meal timings and cutoff schedule saved successfully.');
      fetchSchedule(selectedDate, true);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to save meal settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyToTomorrow = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert('Offline Mode', 'This action requires connection to the SMART MESS server.');
      return;
    }

    const tomorrow = new Date(selectedDate);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings`, {
        ...schedule,
        date: tomorrowStr
      });
      Alert.alert('Success', `Schedule copied to tomorrow (${tomorrowStr}).`);
      setSelectedDate(tomorrowStr);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to copy schedule.');
    } finally {
      setSaving(false);
    }
  };

  const changeDateByDays = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const renderMealTimingCard = (
    meal: 'breakfast' | 'lunch' | 'dinner',
    title: string,
    count: number,
    icon: string
  ) => {
    const config = schedule[meal];

    return (
      <View style={[styles.mealCard, shadows.medium]}>
        <View style={styles.mealCardHeader}>
          <View style={styles.mealTitleRow}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconEmoji}>{icon}</Text>
            </View>
            <View style={{ marginLeft: spacing.sm, flex: 1 }}>
              <Text style={styles.mealTitleText}>{title}</Text>
              <Text style={styles.mealCountText}>{count} confirmed bookings</Text>
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, config.enabled ? styles.switchLabelOn : styles.switchLabelOff]}>
              {config.enabled ? 'ACTIVE' : 'OFF'}
            </Text>
            <Switch
              value={config.enabled}
              onValueChange={(val) => handleToggleMeal(meal, val)}
              trackColor={{ false: colors.inputBorder, true: colors.accentYellow }}
              thumbColor={config.enabled ? colors.primaryDarkText : '#889299'}
            />
          </View>
        </View>

        {/* TIME INPUTS ROW */}
        <View style={styles.timeInputsRow}>
          <View style={{ flex: 1, marginRight: spacing.xs }}>
            <Text style={styles.timeInputLabel}>Opening Time</Text>
            <TextInput
              style={styles.timeInput}
              value={config.open_time}
              onChangeText={(val) => handleTimeChange(meal, 'open_time', val)}
              placeholder="06:00"
              placeholderTextColor="#9EA6AB"
            />
          </View>

          <View style={{ flex: 1, marginLeft: spacing.xs }}>
            <Text style={styles.timeInputLabel}>Cutoff Time</Text>
            <TextInput
              style={styles.timeInput}
              value={config.close_time}
              onChangeText={(val) => handleTimeChange(meal, 'close_time', val)}
              placeholder="09:30"
              placeholderTextColor="#9EA6AB"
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
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>SCHEDULE & CUTOFFS</Text>
          </View>
          <Text style={styles.headerTitle}>Meal Timings</Text>
          <Text style={styles.headerSubtitle}>
            Configure booking cutoff hours and meal availability
          </Text>

          {/* OFFLINE STATUS PILL */}
          {isOfflineMode && (
            <View style={styles.offlineNotice}>
              <Text style={styles.offlineNoticeText}>
                OFFLINE READ-ONLY • Showing cached schedules ({formatSyncTimestamp(lastSyncTime)})
              </Text>
            </View>
          )}

          {/* DATE SELECTOR ROW */}
          <View style={styles.dateSelectorRow}>
            <TouchableOpacity
              style={styles.dateNavBtn}
              onPress={() => changeDateByDays(-1)}
              accessibilityRole="button"
              accessibilityLabel="Previous Day"
            >
              <Text style={styles.dateNavBtnText}>◀ Prev</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateTodayBtn}
              onPress={() => setSelectedDate(new Date().toISOString().split('T')[0])}
            >
              <Text style={styles.dateTodayText}>📅 {selectedDate}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateNavBtn}
              onPress={() => changeDateByDays(1)}
              accessibilityRole="button"
              accessibilityLabel="Next Day"
            >
              <Text style={styles.dateNavBtnText}>Next ▶</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* TIMING CARDS */}
        <View style={styles.mainContent}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.accentYellow} />
              <Text style={styles.loadingText}>Fetching meal schedules...</Text>
            </View>
          ) : (
            <>
              {renderMealTimingCard('breakfast', 'Breakfast', reservationCounts.breakfast, '🍳')}
              {renderMealTimingCard('lunch', 'Lunch', reservationCounts.lunch, '🍛')}
              {renderMealTimingCard('dinner', 'Dinner', reservationCounts.dinner, '🍲')}

              {/* ACTION BUTTONS */}
              <View style={styles.actionsContainer}>
                <PillButton
                  label="SAVE SCHEDULE CHANGES"
                  onPress={handleSave}
                  variant="accent"
                  size="lg"
                  loading={saving}
                />

                <View style={styles.secondaryActionsRow}>
                  <PillButton
                    label="Copy to Tomorrow"
                    onPress={handleCopyToTomorrow}
                    variant="dark"
                    size="sm"
                    style={{ flex: 1, marginRight: spacing.xs }}
                  />
                  <PillButton
                    label="Reset Defaults"
                    onPress={() => setSchedule(DEFAULT_SCHEDULE)}
                    variant="dark"
                    size="sm"
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </>
          )}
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
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  badgePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    alignSelf: 'flex-start',
    marginBottom: spacing.xs,
  },
  badgePillText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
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
  dateSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  dateNavBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  dateNavBtnText: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  dateTodayBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.lg,
  },
  dateTodayText: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.accentYellow,
  },
  mainContent: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  loadingBox: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textOnDarkMuted,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  mealCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    borderRadius: radius.card, // 28
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  mealCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: {
    fontSize: 18,
  },
  mealTitleText: {
    fontSize: typography.cardTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
  },
  mealCountText: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: typography.micro,
    fontWeight: '800',
    marginRight: spacing.xs,
  },
  switchLabelOn: {
    color: colors.primaryDarkText,
  },
  switchLabelOff: {
    color: colors.secondaryDarkText,
  },
  timeInputsRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
  timeInputLabel: {
    fontSize: typography.micro,
    fontWeight: '700',
    color: colors.secondaryDarkText,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  timeInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 46,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.primaryDarkText,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  actionsContainer: {
    marginTop: spacing.sm,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
});

export default ReservationScheduleScreen;
