import { safeHaptics } from "../utils/haptics";
import { GlassCard } from "../components/GlassCard";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { GoldButton } from "../components/GoldButton";
import { LiquidSegmentedTabs } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  Switch,
  RefreshControl,
  Modal
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import ApiService, { isQaBuild } from "../services/ApiService";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../navigation/AppNavigator";

import { saveMealSettingsCache, getMealSettingsCacheByDate } from "../repositories/mealSettingsCacheRepository";
import { networkService, NetworkState } from "../services/networkService";
import { parseMealCount } from "../utils/countUtils";
import {
  formatSyncTimestamp,
  formatDisplayDate,
  parseDateToCanonical,
  dateStringToDate,
  getTodayDateString,
  getTomorrowDateString,
  formatDisplayTime,
  parseTimeToCanonical,
  timeStringToDate
} from "../utils/dateUtils";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "ReservationSchedule">;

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
  snacks: MealWindow;
  dinner: MealWindow;
}

const MEAL_CUTOFF_HINTS: Record<"breakfast" | "lunch" | "snacks" | "dinner", string> = {
  breakfast: "Cutoff 22:00 prev day",
  lunch: "Cutoff 09:00",
  snacks: "Cutoff 15:00",
  dinner: "Cutoff 18:00",
};

const DEFAULT_SCHEDULE: ScheduleState = {
  date: new Date().toISOString().split("T")[0],
  breakfast: { open_time: "06:00", close_time: "09:30", enabled: true },
  lunch: { open_time: "10:30", close_time: "13:00", enabled: true },
  snacks: { open_time: "13:00", close_time: "15:00", enabled: true },
  dinner: { open_time: "17:00", close_time: "20:00", enabled: true }
};

const ReservationScheduleScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, user } = useAuth();
  const { isDark, colors } = useTheme();
  const darkGlassPill = isDark
    ? { backgroundColor: "rgba(16, 14, 13, 0.78)", borderColor: "rgba(255, 255, 255, 0.16)", borderWidth: 1 }
    : undefined;
  const darkHeading = isDark ? { color: "#FF9E57" } : undefined;
  const darkText = isDark ? { color: "#FFFFFF" } : undefined;
  const darkSubtext = isDark ? { color: "#E7E5E4" } : undefined;
  const insets = useSafeAreaInsets();

  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [schedule, setSchedule] = useState<ScheduleState>(DEFAULT_SCHEDULE);
  const [reservationCounts, setReservationCounts] = useState<{ breakfast: number; lunch: number; snacks: number; dinner: number; total: number }>({
    breakfast: 0, lunch: 0, snacks: 0, dinner: 0, total: 0
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // SMS Logs Modal / List
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [showLogs, setShowLogs] = useState<boolean>(false);

  // Pickers state
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [activeTimePicker, setActiveTimePicker] = useState<{ meal: "breakfast" | "lunch" | "snacks" | "dinner"; field: "open_time" | "close_time" } | null>(null);

  // In-memory cache for schedule settings by date
  const scheduleCache = React.useRef<Record<string, { schedule: ScheduleState; counts: any }>>({});

  const loadCachedSettings = async (dateStr: string): Promise<boolean> => {
    try {
      const cached = await getMealSettingsCacheByDate(dateStr);
      if (cached && cached.payload_json) {
        const p = cached.payload_json;
        if (p.schedule) setSchedule(p.schedule);
        if (p.counts) setReservationCounts(p.counts);
        setLastSyncTime(cached.updated_at || null);
        return true;
      }
    } catch (e) {
      console.warn("Error loading cached meal settings from SQLite:", e);
    }
    return false;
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

    // If cached in memory, immediately load for 0ms transition
    if (scheduleCache.current[dateStr]) {
      const cached = scheduleCache.current[dateStr];
      setSchedule(cached.schedule);
      setReservationCounts(cached.counts);
      if (!silent) {
        setLoading(false);
      }
    } else {
      loadCachedSettings(dateStr).then(hasCache => {
        if (hasCache && !silent) setLoading(false);
      }).catch(() => {});
      if (!silent) {
        setLoading(true);
      }
    }

    try {
      const res = await ApiService.get(`${apiUrl}/meal-settings/${dateStr}`, { timeout: 10000 });
      if (res.data && res.data.settings) {
        const s = res.data.settings;
        const fetchedSchedule: ScheduleState = {
          date: dateStr,
          breakfast: {
            open_time: s.breakfast?.open_time || "06:00",
            close_time: s.breakfast?.close_time || "09:30",
            enabled: s.breakfast?.enabled ?? true
          },
          lunch: {
            open_time: s.lunch?.open_time || "10:30",
            close_time: s.lunch?.close_time || "13:00",
            enabled: s.lunch?.enabled ?? true
          },
          snacks: {
            open_time: s.snacks?.open_time || "13:00",
            close_time: s.snacks?.close_time || "15:00",
            enabled: s.snacks?.enabled ?? true
          },
          dinner: {
            open_time: s.dinner?.open_time || "17:00",
            close_time: s.dinner?.close_time || "20:00",
            enabled: s.dinner?.enabled ?? true
          }
        };

        const fetchedCounts = res.data.reservationCounts || { breakfast: 0, lunch: 0, snacks: 0, dinner: 0, total: 0 };

        // Save to cache
        scheduleCache.current[dateStr] = {
          schedule: fetchedSchedule,
          counts: fetchedCounts
        };

        setSchedule(fetchedSchedule);
        setReservationCounts(fetchedCounts);
        setIsOfflineMode(false);
        const now = new Date().toISOString();
        setLastSyncTime(now);

        // Save to SQLite
        await saveMealSettingsCache({
          id: `settings_${dateStr}`,
          settings_date: dateStr,
          payload: { schedule: fetchedSchedule, counts: fetchedCounts },
        });
      }
    } catch (err: any) {
      console.warn("[SCHEDULE] Fetch schedule fallback to SQLite:", err.message);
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
      if (Array.isArray(res.data)) {
        setSmsLogs(res.data);
      }
    } catch (err) {
      console.warn("[SMS LOGS] Fetch skipped:", err);
    }
  };

  // Fetch SMS logs once on mount
  useEffect(() => {
    fetchSMSLogs();
  }, []);

  // Fetch schedule on date selection change with immediate SQLite cache check
  useEffect(() => {
    loadCachedSettings(selectedDate).then(hasCache => {
      if (hasCache) setLoading(false);
    }).catch(() => {});
    fetchSchedule(selectedDate);
  }, [selectedDate]);

  const handleSave = async () => {
    // QA read-only guard removed per section 4
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings`, {
        date: selectedDate,
        breakfast: schedule.breakfast,
        lunch: schedule.lunch,
        snacks: schedule.snacks,
        dinner: schedule.dinner
      });
      // Synchronize in-memory cache immediately
      scheduleCache.current[selectedDate] = {
        schedule: { ...schedule, date: selectedDate },
        counts: reservationCounts
      };
      Alert.alert("Schedule Saved!", `Dynamic reservation schedule for ${selectedDate} updated successfully.`);
      fetchSchedule(selectedDate, true);
    } catch (err: any) {
      const errMsg = err.response?.data?.error || "Failed to save schedule.";
      Alert.alert("Error", errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyTomorrow = async () => {
    // QA read-only guard removed per section 4
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings/copy-tomorrow`, {});
      const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split("T")[0];
      setSelectedDate(tomorrowStr);
      Alert.alert("Copied!", "Copied today's timings to tomorrow successfully.");
    } catch (err: any) {
      Alert.alert("Error", "Failed to copy timings to tomorrow.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    // QA read-only guard removed per section 4
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    setSaving(true);
    try {
      await ApiService.post(`${apiUrl}/meal-settings/reset-default`, { date: selectedDate });
      fetchSchedule(selectedDate);
      Alert.alert("Reset Complete", `Timings for ${selectedDate} reset to default mess schedule.`);
    } catch (err: any) {
      Alert.alert("Error", "Failed to reset timings.");
    } finally {
      setSaving(false);
    }
  };

  const updateMealWindow = (meal: "breakfast" | "lunch" | "snacks" | "dinner", field: keyof MealWindow, value: any) => {
    setSchedule(prev => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        [field]: value
      }
    }));
  };

  // Date picker handler
  const handleNativeDateChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") setShowDatePicker(false);
    if (event.type === "set" && date) {
      const canonical = parseDateToCanonical(date);
      setSelectedDate(canonical);
    }
  };

  // Time picker handler
  const handleNativeTimeChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") setActiveTimePicker(null);
    if (event.type === "set" && date && activeTimePicker) {
      const canonical = parseTimeToCanonical(date);
      updateMealWindow(activeTimePicker.meal, activeTimePicker.field, canonical);
    }
  };

  const todayStr = getTodayDateString();
  const tomorrowStr = getTomorrowDateString();

  if (loading) {
    return (
      <GlassBackground style={styles.container}>
        <SafeAreaView style={styles.loadingContainer} edges={["top", "left", "right"]}>
          <ActivityIndicator size="large" color={smartMessGlassTheme.colors.warmOrange} />
          <Text style={styles.loadingText}>Loading reservation schedule...</Text>
        </SafeAreaView>
      </GlassBackground>
    );
  }

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
    <ScrollView
      style={[styles.container, { backgroundColor: "transparent" }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(110, insets.bottom + 96) },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => fetchSchedule(selectedDate)}
          tintColor={smartMessGlassTheme.colors.warmOrange}
        />
      }
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={true}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      nestedScrollEnabled={true}
      decelerationRate="normal"
      scrollEventThrottle={16}
    >
      {/* Top Nav Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={[styles.navCircleBtn, darkGlassPill]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back to Supervisor Dashboard"
        >
          <Text style={[styles.navArrowText, darkText]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.navTitleRow}>
          <Text style={[styles.navTitleText, darkText]} accessibilityRole="header">Meal Cutoffs</Text>
        </View>

        <TouchableOpacity
          style={[styles.navCircleBtn, darkGlassPill]}
          onPress={() => fetchSchedule(selectedDate)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Refresh meal schedule"
        >
          <Text style={[styles.navDotsText, darkText]}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* 1. Floating Hero Control Panel Card */}
      <GlassCard strong style={styles.heroCard}>
        {isOfflineMode && (
          <View style={styles.heroTopRow}>
            <View style={[styles.syncedPill, darkGlassPill]}>
              <View style={[styles.greenHeaderDot, styles.offlineHeaderDot]} />
              <Text style={[styles.syncedText, styles.offlineText]}>Offline</Text>
            </View>
          </View>
        )}

        <Text style={[styles.mainTitle, darkHeading]}>Reservation Schedule Management</Text>
        <Text style={[styles.mainSubTitle, darkSubtext]}>
          Customize daily opening & closing times for Breakfast, Lunch, Snacks & Dinner.
        </Text>

        {isOfflineMode && (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineBoxTitle}>
              📱 Offline – Last synchronized settings ({formatSyncTimestamp(lastSyncTime)})
            </Text>
            <Text style={styles.offlineBoxSub}>
              Schedule modifications are disabled while offline. Reconnect to apply changes.
            </Text>
          </View>
        )}
      </GlassCard>

      {/* Target Schedule Date Card */}
      <GlassCard style={styles.dateCard}>
        <View style={styles.dateCardHeader}>
          <Text style={styles.dateCardIcon}>📅</Text>
          <Text style={styles.dateCardTitle}>TARGET SCHEDULE DATE</Text>
        </View>

        <LiquidSegmentedTabs
          tabs={[
            { key: todayStr, label: "Today" },
            { key: tomorrowStr, label: "Tomorrow" },
          ]}
          activeKey={selectedDate === tomorrowStr ? tomorrowStr : todayStr}
          onChange={(key) => {
            safeHaptics.selection();
            setSelectedDate(key);
          }}
          accessibilityLabel="Select target schedule date"
          style={{ marginBottom: 14 }}
        />

        <Text style={styles.fieldLabel}>TARGET DATE</Text>
        <TouchableOpacity
          style={[styles.dateInputWrap, darkGlassPill]}
          onPress={() => setShowDatePicker(true)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Pick target date, currently ${formatDisplayDate(selectedDate)}`}
        >
          <View style={styles.dateInputLeft}>
            <Text style={styles.dateCalEmoji}>📅</Text>
            <Text style={[styles.dateValueText, darkText]}>{formatDisplayDate(selectedDate)}</Text>
          </View>
          <Text style={styles.pickDateLink}>Pick Date ⌵</Text>
        </TouchableOpacity>
      </GlassCard>

      {/* 3. Floating Live Reservations Summary Card (2x2 Grid) */}
      <GlassCard style={styles.summaryCard}>
        <View style={styles.summaryHeaderRow}>
          <View style={styles.summaryHeaderLeft}>
            <Text style={styles.summaryChartEmoji}>📊</Text>
            <Text style={[styles.summaryTitle, darkHeading]}>LIVE RESERVATIONS ({selectedDate})</Text>
          </View>
          {isOfflineMode && (
            <View style={[styles.syncedPill, darkGlassPill]}>
              <View style={[styles.greenHeaderDot, styles.offlineHeaderDot]} />
              <Text style={[styles.syncedText, styles.offlineText]}>Offline</Text>
            </View>
          )}
        </View>

        <View style={styles.summaryGrid}>
          {[
            { key: "breakfast" as const, label: "Breakfast", emoji: "🍳" },
            { key: "lunch" as const, label: "Lunch", emoji: "🍛" },
            { key: "snacks" as const, label: "Snacks", emoji: "🥪" },
            { key: "dinner" as const, label: "Dinner", emoji: "🍲" },
          ].map((item) => {
            const count = parseMealCount(reservationCounts[item.key], 0) ?? 0;
            return (
              <View
                key={item.key}
                style={[styles.summaryBox, darkGlassPill]}
                accessibilityRole="text"
                accessibilityLabel={`${item.label} reservations: ${count}`}
              >
                <View style={styles.summaryBoxLeft}>
                  <Text style={styles.summaryLabel}>{item.label}</Text>
                  <Text style={[styles.summaryVal, darkText]}>{count}</Text>
                </View>
                <View style={styles.summaryEmojiCircle}>
                  <Text style={styles.summaryEmoji}>{item.emoji}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </GlassCard>

      {/* 4. Floating Meal Window Cutoff Cards (Breakfast, Lunch, Snacks, Dinner) */}
      {(["breakfast", "lunch", "snacks", "dinner"] as const).map((meal) => {
        const title = meal.charAt(0).toUpperCase() + meal.slice(1);
        const emoji = meal === "breakfast" ? "🍳" : meal === "lunch" ? "🍛" : meal === "snacks" ? "🥪" : "🍲";
        const cutoffHint = MEAL_CUTOFF_HINTS[meal];
        const windowData = schedule[meal];

        return (
          <GlassCard key={meal} style={styles.mealCard}>
            {/* Header */}
            <View style={styles.mealHeader}>
              <View style={styles.mealHeaderLeft}>
                <View style={styles.mealIconBox}>
                  <Text style={styles.mealEmoji}>{emoji}</Text>
                </View>
                <View style={styles.mealTitleCol}>
                  <Text style={[styles.mealTitle, darkHeading]}>{title}</Text>
                  <Text style={styles.mealCutoffHint}>{cutoffHint}</Text>
                </View>
              </View>

              <View style={styles.mealHeaderRight}>
                <View style={[styles.enabledBadge, !windowData.enabled && styles.disabledBadge]}>
                  <Text style={[styles.enabledBadgeText, !windowData.enabled && styles.disabledBadgeText]}>
                    {windowData.enabled ? "ENABLED" : "DISABLED"}
                  </Text>
                </View>
                <View style={styles.switchTouchTarget}>
                  <Switch
                    value={windowData.enabled}
                    onValueChange={(val) => {
                      safeHaptics.selection();
                      updateMealWindow(meal, "enabled", val);
                    }}
                    trackColor={{ false: "rgba(209, 59, 28, 0.25)", true: "#E8531E" }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel={`Toggle ${title}`}
                    style={Platform.OS === "ios" ? { transform: [{ scale: 0.85 }] } : {}}
                  />
                </View>
              </View>
            </View>

            {/* Inputs: Opening & Closing Time */}
            <View style={styles.twoColRow}>
              {/* Opening Time */}
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>OPENING TIME</Text>
                <TouchableOpacity
                  style={[styles.timeBox, darkGlassPill]}
                  onPress={() => setActiveTimePicker({ meal, field: "open_time" })}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={`Set ${title} opening time, currently ${formatDisplayTime(windowData.open_time)}`}
                >
                  <Text style={styles.timeClockIcon}>🕐</Text>
                  <Text style={[styles.timeValueText, darkText]}>{formatDisplayTime(windowData.open_time)}</Text>
                </TouchableOpacity>
              </View>

              {/* Closing Time */}
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>CLOSING TIME</Text>
                <TouchableOpacity
                  style={[styles.timeBox, darkGlassPill]}
                  onPress={() => setActiveTimePicker({ meal, field: "close_time" })}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={`Set ${title} closing time, currently ${formatDisplayTime(windowData.close_time)}`}
                >
                  <Text style={styles.timeClockIcon}>🕐</Text>
                  <Text style={[styles.timeValueText, darkText]}>{formatDisplayTime(windowData.close_time)}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </GlassCard>
        );
      })}

      {/* 5. Floating Schedule Actions Card */}
      <GlassCard style={styles.actionsCard}>
        <GoldButton
          title="💾  Save Schedule"
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          variant="primary"
          style={{ minHeight: 52 }}
          accessibilityLabel="Save reservation schedule"
        />

        {/* Secondary Row: Copy to Tomorrow & Reset Defaults */}
        <View style={styles.secondaryRow}>
          <GoldButton
            title="📋  Copy to Tomorrow"
            onPress={handleCopyTomorrow}
            disabled={saving}
            variant="secondary"
            style={{ flex: 1, minHeight: 48 }}
            accessibilityLabel="Copy today's timings to tomorrow"
          />

          <GoldButton
            title="🔄  Reset Defaults"
            onPress={handleResetDefault}
            disabled={saving}
            variant="secondary"
            style={{ flex: 1, minHeight: 48 }}
            accessibilityLabel="Reset meal timings to defaults"
          />
        </View>

        {/* Logs Toggle Link */}
        <TouchableOpacity
          style={styles.logsToggleWrap}
          onPress={() => setShowLogs(!showLogs)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={showLogs ? "Hide SMS dispatch logs" : "View SMS dispatch logs"}
        >
          <Text style={[styles.logsToggleText, darkHeading]}>
            🚨  {showLogs ? "Hide SMS Dispatch Logs" : `View SMS Dispatch Logs (${smsLogs.length})`}
          </Text>
        </TouchableOpacity>
      </GlassCard>

      {/* SMS Logs Section */}
      {showLogs && (
        <GlassCard style={styles.logsCard}>
          <Text style={styles.logsCardTitle}>📩 Automatic SMS Dispatch Logs</Text>
          {smsLogs.length === 0 ? (
            <Text style={styles.emptyLogsText}>No cut-off SMS dispatches recorded yet.</Text>
          ) : (
            smsLogs.map((log, idx) => (
              <View key={idx} style={styles.logItem}>
                <View style={styles.logHeader}>
                  <Text style={[styles.logMeal, darkText]}>{log.meal?.toUpperCase()} ({log.date})</Text>
                  <Text style={[styles.logStatus, log.status === "sent" || log.status === "simulated" ? styles.statusSuccess : styles.statusFail]}>
                    {log.status?.toUpperCase()} ({log.provider})
                  </Text>
                </View>
                <Text style={styles.logDetails}>Reserved: {log.reservation_count} students | Cut-off: {log.cutoff_time} | Sent To: {log.sent_to}</Text>
              </View>
            ))
          )}
        </GlassCard>
      )}

      {/* Date Picker Component */}
      {showDatePicker && Platform.OS !== "web" && (
        <DateTimePicker
          value={dateStringToDate(selectedDate)}
          mode="date"
          display={Platform.OS === "android" ? "calendar" : "spinner"}
          onChange={handleNativeDateChange}
          themeVariant="dark"
        />
      )}

      {/* Time Picker Component */}
      {activeTimePicker && Platform.OS !== "web" && (
        <DateTimePicker
          value={timeStringToDate(schedule[activeTimePicker.meal][activeTimePicker.field])}
          mode="time"
          is24Hour={false}
          display={Platform.OS === "android" ? "clock" : "spinner"}
          onChange={handleNativeTimeChange}
          themeVariant="dark"
        />
      )}

      {/* Web fallback modal for date picker */}
      {showDatePicker && Platform.OS === "web" && (
        <Modal transparent animationType="fade" visible={showDatePicker} onRequestClose={() => setShowDatePicker(false)}>
          <TouchableOpacity
            style={styles.webModalOverlay}
            activeOpacity={1}
            onPress={() => setShowDatePicker(false)}
            accessibilityRole="button"
            accessibilityLabel="Close date picker"
          >
            <View style={[styles.webModalContent, darkGlassPill]}>
              <Text style={[styles.webModalTitle, darkHeading]}>Select Target Date</Text>
              <input
                type="date"
                defaultValue={selectedDate}
                style={{
                  padding: 10,
                  fontSize: 15,
                  borderRadius: 8,
                  border: "1px solid #334155",
                  backgroundColor: "rgba(14, 14, 14, 0.78)",
                  color: "#f8fafc",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box"
                }}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                    setShowDatePicker(false);
                  }
                }}
              />
              <TouchableOpacity
                style={styles.webModalCloseBtn}
                onPress={() => setShowDatePicker(false)}
                accessibilityRole="button"
                accessibilityLabel="Done selecting date"
              >
                <Text style={[styles.webModalCloseText, darkText]}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Web fallback modal for time picker */}
      {activeTimePicker && Platform.OS === "web" && (
        <Modal transparent animationType="fade" visible={!!activeTimePicker} onRequestClose={() => setActiveTimePicker(null)}>
          <TouchableOpacity
            style={styles.webModalOverlay}
            activeOpacity={1}
            onPress={() => setActiveTimePicker(null)}
            accessibilityRole="button"
            accessibilityLabel="Close time picker"
          >
            <View style={[styles.webModalContent, darkGlassPill]}>
              <Text style={[styles.webModalTitle, darkHeading]}>Select {activeTimePicker.field === "open_time" ? "Opening" : "Closing"} Time</Text>
              <input
                type="time"
                defaultValue={schedule[activeTimePicker.meal][activeTimePicker.field]}
                style={{
                  padding: 10,
                  fontSize: 15,
                  borderRadius: 8,
                  border: "1px solid #334155",
                  backgroundColor: "rgba(14, 14, 14, 0.78)",
                  color: "#f8fafc",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box"
                }}
                onChange={(e) => {
                  if (e.target.value && activeTimePicker) {
                    updateMealWindow(activeTimePicker.meal, activeTimePicker.field, e.target.value);
                    setActiveTimePicker(null);
                  }
                }}
              />
              <TouchableOpacity
                style={styles.webModalCloseBtn}
                onPress={() => setActiveTimePicker(null)}
                accessibilityRole="button"
                accessibilityLabel="Done selecting time"
              >
                <Text style={[styles.webModalCloseText, darkText]}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      <View style={{ height: 40 }} />

    </ScrollView>
    </SafeAreaView>
    <GlassBottomNav
      role={user?.role === "supervisor" ? "supervisor" : "student"}
      activeRoute={user?.role === "supervisor" ? "ReservationSchedule" : "Reservation"}
      navigation={navigation}
    />
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  safeArea: {
    flex: 1,
  },
  contentContainer: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600",
  },

  // Nav Bar
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  navCircleBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  navArrowText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    fontWeight: "700",
  },
  navDotsText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 18,
    fontWeight: "800",
  },
  navTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    paddingHorizontal: 8,
  },
  navAccentDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#E8531E",
    marginRight: 8,
  },
  navTitleText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
    flexShrink: 1,
  },

  // Hero Control Panel Card
  heroCard: {
    padding: 20,
    marginBottom: 18,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  orangeHeaderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
  },
  badgeText: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  greenHeaderDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#15803D",
  },
  offlineHeaderDot: {
    backgroundColor: "#D13B1C",
  },
  syncedText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 11,
    fontWeight: "700",
  },
  offlineText: {
    color: "#D13B1C",
  },
  mainTitle: {
    fontFamily: "sans-serif",
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  mainSubTitle: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#1A1918",
    lineHeight: 20,
  },
  offlineBox: {
    marginTop: 10,
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 0,
  },
  offlineBoxTitle: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 12,
    fontWeight: "700",
  },
  offlineBoxSub: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 11,
    marginTop: 2,
    fontStyle: "italic",
  },

  // Target Schedule Date Card
  dateCard: {
    padding: 18,
    marginBottom: 18,
  },
  dateCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  dateCardIcon: {
    fontFamily: "sans-serif",
    fontSize: 14,
    marginRight: 8,
  },
  dateCardTitle: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#E8531E",
    letterSpacing: 0.6,
  },
  fieldLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    color: "#6A6663",
    fontWeight: "800",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  dateInputWrap: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  dateInputLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  dateCalEmoji: {
    fontFamily: "sans-serif",
    fontSize: 14,
    marginRight: 8,
  },
  dateValueText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  pickDateLink: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 12,
    fontWeight: "800",
  },

  // Live Reservations Card
  summaryCard: {
    padding: 18,
    marginBottom: 18,
  },
  summaryHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 24,
    marginBottom: 14,
  },
  summaryHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryChartEmoji: {
    fontFamily: "sans-serif",
    fontSize: 14,
    marginRight: 8,
  },
  summaryTitle: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 8,
    height: 22,
    borderRadius: 8,
  },
  greenDutyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#15803D",
    marginRight: 4,
  },
  liveBadgeText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 10,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  summaryBox: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    borderRadius: 0,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 0,
  },
  summaryBoxLeft: {
    flexDirection: "column",
    gap: 2,
  },
  summaryEmojiCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  summaryEmoji: {
    fontFamily: "sans-serif",
    fontSize: 17,
  },
  summaryVal: {
    fontFamily: "sans-serif",
    fontSize: 22,
    lineHeight: 28,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
    fontVariant: ["tabular-nums"],
  },
  summaryLabel: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#524E4B",
    fontWeight: "700",
  },

  // Meal Timing Cards
  mealCard: {
    padding: 18,
    marginBottom: 16,
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  mealHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: 10,
  },
  mealIconBox: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  mealEmoji: {
    fontFamily: "sans-serif",
    fontSize: 18,
  },
  mealTitleCol: {
    flexDirection: "column",
    gap: 2,
  },
  mealTitle: {
    fontFamily: "sans-serif",
    fontSize: 17,
    lineHeight: 22,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
  },
  mealCutoffHint: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
    color: "#6A6663",
    fontVariant: ["tabular-nums"],
  },
  mealHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  switchTouchTarget: {
    minWidth: 48,
    minHeight: 48,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  enabledBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  disabledBadge: {
    backgroundColor: "transparent",
  },
  enabledBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 13,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#15803D",
    letterSpacing: 0.5,
  },
  disabledBadgeText: {
    color: "#D13B1C",
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  timeBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
    borderRadius: 0,
    minHeight: 52,
    paddingHorizontal: 14,
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  timeClockIcon: {
    fontFamily: "sans-serif",
    fontSize: 15,
    marginRight: 8,
  },
  timeValueText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },

  // Actions Card
  actionsCard: {
    padding: 18,
    gap: 12,
    marginTop: 2,
    marginBottom: 14,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 12,
  },
  logsToggleWrap: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: 4,
    paddingVertical: 8,
  },
  logsToggleText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    fontWeight: "700",
    textDecorationLine: "underline",
  },

  // Logs Card
  logsCard: {
    padding: 18,
    marginBottom: 20,
  },
  logsCardTitle: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 12,
  },
  emptyLogsText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 12,
    fontStyle: "italic",
  },
  logItem: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
  },
  logHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  logMeal: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    fontWeight: "800",
  },
  logStatus: {
    fontFamily: "sans-serif",
    fontSize: 10,
    fontWeight: "800",
  },
  statusSuccess: {
    color: "#15803D",
  },
  statusFail: {
    color: "#D13B1C",
  },
  logDetails: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 11,
    fontVariant: ["tabular-nums"],
  },

  // Web fallback modals
  webModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 25, 24, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  webModalContent: {
    backgroundColor: "rgba(14, 14, 14, 0.85)",
    borderRadius: 24,
    padding: 20,
    width: "100%",
    maxWidth: 290,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
  webModalTitle: {
    fontFamily: "sans-serif",
    fontSize: 14,
    fontWeight: "800",
    color: "#1A1918",
    marginBottom: 14,
    textAlign: "center",
  },
  webModalCloseBtn: {
    marginTop: 14,
    minHeight: 48,
    backgroundColor: "#E8531E",
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  webModalCloseText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontWeight: "800",
    fontSize: 13,
  },
});

export default ReservationScheduleScreen;
