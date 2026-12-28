import {
  parseMealCount,
  calculateDailyTotal,
  computeGaugeState,
  getDateRangeForFilter,
  classifyHistoryState,
  classifyChartBar,
  isLatestRequest,
  validateHistoryResponse,
  isFreshHistoryRequest,
  resolvePhotoUrl,
  validateFeedbackResponse,
  FeedbackItem
} from "../utils/countUtils";
import { GlassCard } from "../components/GlassCard";
import { MotiView } from "moti";
import { useReducedMotion } from "react-native-reanimated";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { GoldButton } from "../components/GoldButton";
import { EclipseModeSwitch, LiquidSegmentedTabs } from "../components/liquid";
import { AccountSettingsModal } from "../components/AccountSettingsModal";
import { useTheme } from "../context/ThemeContext";
import { useSocket } from "../context/SocketContext";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import * as Notifications from "expo-notifications";
import { safeHaptics } from "../utils/haptics";
import { SkeletonCard } from "../components/SkeletonCard";
import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
  Platform,
  TouchableOpacity,
  Image,
  Modal,
  InteractionManager
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { isQaBuild, isProductionBuild } from "../services/ApiService";
import axios from "axios";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import ChangePasswordModal from "../components/ChangePasswordModal";
import { RootStackParamList } from "../navigation/AppNavigator";
import AnimatedButton from "../components/AnimatedButton";
import { DatePickerField } from "../components/DatePickerField";
import { TimePickerField } from "../components/TimePickerField";
import { SupervisorNotificationsModal } from "../components/SupervisorNotificationsModal";

import CacheService from "../services/CacheService";
import { networkService, NetworkState } from "../services/networkService";
import { formatSyncTimestamp, getTodayDateString, getIndiaDisplayTimeString, parseTimeToCanonical } from "../utils/dateUtils";
import { normalizeIndianPhoneNumber } from "../utils/phoneUtils";

interface Forecast {
  date: string;
  meal_type: "breakfast" | "lunch" | "snacks" | "dinner";
  predicted_count: number;
}

interface HistoryRecord {
  date: string;
  breakfast_count: number;
  lunch_count: number;
  snacks_count?: number;
  dinner_count: number;
}

type SupervisorDashboardNavigationProp = NativeStackNavigationProp<RootStackParamList, "SupervisorDashboard">;

interface Props {
  navigation: SupervisorDashboardNavigationProp;
}

interface ToolGridCardProps {
  title: string;
  subtitle: string;
  emoji: string;
  iconBg: string;
  onPress: () => void;
}

const ToolGridCard = React.memo<ToolGridCardProps>(({ title, subtitle, emoji, iconBg, onPress }) => {
  const { isDark } = useTheme();
  return (
    <GlassCard
      style={styles.toolCard}
      onPress={onPress}
      activeOpacity={0.75}
      variant="compact"
    >
      <View style={[styles.toolIconWrap, { backgroundColor: 'transparent', borderWidth: 0 }]}>
        <Text style={styles.toolIconEmoji}>{emoji}</Text>
      </View>
      <View style={styles.toolTextWrap}>
        <Text style={[styles.toolCardTitle, isDark && { color: "#FFFFFF" }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.toolCardSub, isDark && { color: "#E7E5E4" }]} numberOfLines={1}>{subtitle}</Text>
      </View>
    </GlassCard>
  );
});

// Smooth Live Number Transition Component (Phase 11)
const LiveCountDisplay: React.FC<{ value: number | null | undefined; loading?: boolean; style?: any }> = ({ value, loading, style }) => {
  const displayText = loading ? "..." : (value !== null && value !== undefined ? String(value) : "—");
  return (
    <MotiView
      key={displayText}
      from={{ opacity: 0.35, scale: 0.94, translateY: -3 }}
      animate={{ opacity: 1, scale: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: 420 }}
    >
      <Text style={style}>{displayText}</Text>
    </MotiView>
  );
};

// Microchip graphic for Expected In Demand
const ChipGraphic = () => (
  <View style={styles.chipBox}>
    <View style={styles.chipCore}>
      <View style={styles.chipInner} />
    </View>
    <View style={[styles.chipPinH, { top: 6, left: -4 }]} />
    <View style={[styles.chipPinH, { top: 14, left: -4 }]} />
    <View style={[styles.chipPinH, { top: 22, left: -4 }]} />
    <View style={[styles.chipPinH, { top: 6, right: -4 }]} />
    <View style={[styles.chipPinH, { top: 14, right: -4 }]} />
    <View style={[styles.chipPinH, { top: 22, right: -4 }]} />
    <View style={[styles.chipPinV, { left: 6, top: -4 }]} />
    <View style={[styles.chipPinV, { left: 14, top: -4 }]} />
    <View style={[styles.chipPinV, { left: 22, top: -4 }]} />
    <View style={[styles.chipPinV, { left: 6, bottom: -4 }]} />
    <View style={[styles.chipPinV, { left: 14, bottom: -4 }]} />
    <View style={[styles.chipPinV, { left: 22, bottom: -4 }]} />
  </View>
);

const SupervisorDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, logout, user } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    safeHaptics.impactLight();
    await fetchData();
    setRefreshing(false);
  };

  const { socket } = useSocket();

  React.useEffect(() => {
    if (!socket) return;
    const onCutoffSummary = (payload: any) => {
      const meal = String(payload?.mealType || "").toUpperCase();
      const date = String(payload?.targetDate || "");
      const cutoffTime = String(payload?.cutoffTime || "");
      const count = parseMealCount(payload?.reservedCount) ?? 0;
      setNotificationCount(prev => prev + 1);
      Alert.alert(
        `SMART MESS · ${meal} Cutoff Closed`,
        `${date}${cutoffTime ? ` (${cutoffTime} IST)` : ""}\nReserved students: ${count}`
      );
    };
    socket.on("supervisor:cutoff_summary", onCutoffSummary);
    return () => {
      socket.off("supervisor:cutoff_summary", onCutoffSummary);
    };
  }, [socket]);

  React.useEffect(() => {
    if (Platform.OS === "web") return;
    (async () => {
      try {
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== "granted") return;
        const tokenData = await Notifications.getExpoPushTokenAsync();
        const pushToken = tokenData?.data;
        if (pushToken && pushToken.startsWith("ExponentPushToken[")) {
          await axios.post(`${apiUrl}/notifications/push-token`, { pushToken });
        }
      } catch {
        // Gracefully no-op on simulator or network error
      }
    })();
  }, [apiUrl]);
  const [todayCounts, setTodayCounts] = useState<{
    breakfast_count: number | null;
    lunch_count: number | null;
    snacks_count: number | null;
    dinner_count: number | null;
  }>({ breakfast_count: null, lunch_count: null, snacks_count: null, dinner_count: null });
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [activeFilter, setActiveFilter] = useState<"Today" | "Last 7 days" | "Last month">("Today");
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // History Range
  const initialRange = getDateRangeForFilter("Today");
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [historyData, setHistoryData] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [isHistoryOffline, setIsHistoryOffline] = useState<boolean>(false);
  const historyReqIdRef = React.useRef(0);
  const historyActiveRangeRef = React.useRef({ start: initialRange.start, end: initialRange.end });

  // Trigger Notifications Section
  const [triggerMeal, setTriggerMeal] = useState<"breakfast" | "lunch" | "snacks" | "dinner">("lunch");
  const [triggerDate, setTriggerDate] = useState<string>(() => getTodayDateString());
  const [triggerTime, setTriggerTime] = useState<string>(() => getIndiaDisplayTimeString());
  const [triggerPhone, setTriggerPhone] = useState("");
  const [hasCustomSimulatorDate, setHasCustomSimulatorDate] = useState<boolean>(false);
  const [hasCustomSimulatorTime, setHasCustomSimulatorTime] = useState<boolean>(false);
  const [triggering, setTriggering] = useState(false);
  const [notificationLog, setNotificationLog] = useState("");
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);

  const isAuthorizedRole = !user?.role || user.role === "supervisor" || user.role === "admin";
  const canUseCutoffSimulator = (__DEV__ || isQaBuild() || !isProductionBuild()) && isAuthorizedRole;
// Live API totals and inline feedback moved to dedicated modules

  // Student Feedback & Photo Reviews

  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    studentName: string;
    rollNumber: string;
    mealType: string;
    rating: number;
    comment: string;
    createdAt: string;
  } | null>(null);
  const [photoErrorMap, setPhotoErrorMap] = useState<Record<string, boolean>>({});


  const loadCachedDashboard = async () => {
    try {
      const cached = await CacheService.get<any>("SUPERVISOR_DASHBOARD_SNAPSHOT");
      if (cached) {
        if (cached.todayCounts) setTodayCounts(cached.todayCounts);
        if (cached.forecasts) setForecasts(cached.forecasts);
        // Only rehydrate cached history if on default Today filter and not currently loading a user range
        if (cached.historyData && activeFilter === "Today" && !historyLoading) {
          setHistoryData(cached.historyData);
        }
        setLastSyncTime(cached.syncTime || null);
        return true;
      }
    } catch (e) {
      console.warn("Error reading supervisor cache:", e);
    }
    return false;
  };

  // Load system totals once when appropriate and refresh through an independent, less frequent mechanism
  const isFetchingRef = React.useRef(false);

  const fetchData = async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedDashboard();
      setLoading(false);
      isFetchingRef.current = false;
      return;
    }

    if (!todayCounts) setLoading(true);

    // Refresh history using the currently active range and unified freshness policy
    const shouldFetchHistory = !historyLoading;
    const historyReqId = shouldFetchHistory ? ++historyReqIdRef.current : 0;
    const historyReqRange = shouldFetchHistory ? { ...historyActiveRangeRef.current } : null;

    try {
      const historyPromise = shouldFetchHistory && historyReqRange
        ? axios.get(`${apiUrl}/attendance/history`, {
            params: { start: historyReqRange.start, end: historyReqRange.end },
            timeout: 8000
          })
        : Promise.resolve(null);

      // Parallelize operational dashboard requests
      const [todayRes, forecastRes, notifRes, historyRes, feedbackRes] = await Promise.allSettled([
        axios.get(`${apiUrl}/reservations/counts`, { params: { date: getTodayDateString() }, timeout: 8000 }),
        axios.get(`${apiUrl}/forecasts`, { timeout: 8000 }),
        axios.get(`${apiUrl}/notifications`, { timeout: 4000 }),
        historyPromise,
        axios.get(`${apiUrl}/feedback`, { timeout: 8000 }),
      ]);

      let freshToday = todayCounts;
      let freshForecasts = forecasts;
      let freshHistory = historyData;

      if (todayRes.status === "fulfilled" && todayRes.value.data) {
        const d = todayRes.value.data;
        freshToday = {
          breakfast_count: parseMealCount(d.breakfast_count, d.breakfast),
          lunch_count: parseMealCount(d.lunch_count, d.lunch),
          snacks_count: parseMealCount(d.snacks_count, d.snacks),
          dinner_count: parseMealCount(d.dinner_count, d.dinner),
        };
        setTodayCounts(freshToday);
      }

      if (forecastRes.status === "fulfilled" && forecastRes.value.data) {
        freshForecasts = forecastRes.value.data;
        setForecasts(freshForecasts);
      }

      if (notifRes.status === "fulfilled" && Array.isArray(notifRes.value.data)) {
        setNotificationCount(notifRes.value.data.length);
      }



      // Handle history response under strict freshness and response validation policy
      if (shouldFetchHistory && historyReqRange) {
        const isFresh = isFreshHistoryRequest({
          requestId: historyReqId,
          latestRequestId: historyReqIdRef.current,
          requestRange: historyReqRange,
          activeRange: historyActiveRangeRef.current,
        });

        if (isFresh) {
          if (historyRes.status === "fulfilled" && historyRes.value) {
            const validation = validateHistoryResponse(historyRes.value.data);
            if (validation.isValid) {
              freshHistory = validation.data;
              setHistoryData(freshHistory);
              setHistoryError(null);
              setIsHistoryOffline(false);
            } else {
              freshHistory = [];
              setHistoryData([]);
              setHistoryError(validation.error || "Malformed attendance history response");
              setIsHistoryOffline(false);
            }
          } else if (historyRes.status === "rejected") {
            freshHistory = [];
            setHistoryData([]);
            setHistoryError("Failed to load attendance history");
            setIsHistoryOffline(false);
          }
        }
      }

      setIsOfflineMode(false);
      const now = new Date().toISOString();
      setLastSyncTime(now);

      // Cache snapshot
      CacheService.set("SUPERVISOR_DASHBOARD_SNAPSHOT", {
        todayCounts: freshToday,
        forecasts: freshForecasts,
        historyData: freshHistory,
        syncTime: now,
      }).catch(() => {});
    } catch (err: any) {
      console.warn("Supervisor dashboard fetch failed, loading cache:", err?.message || err);
      setIsOfflineMode(true);
      await loadCachedDashboard();
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
      if (shouldFetchHistory && historyReqRange) {
        const isFresh = isFreshHistoryRequest({
          requestId: historyReqId,
          latestRequestId: historyReqIdRef.current,
          requestRange: historyReqRange,
          activeRange: historyActiveRangeRef.current,
        });
        if (isFresh) {
          setHistoryLoading(false);
        }
      }
    }
  };

  const fetchHistoryForRange = async (start: string, end: string) => {
    // Invalidate earlier requests immediately on every filter change before checking offline
    const reqId = ++historyReqIdRef.current;
    const requestRange = { start, end };
    historyActiveRangeRef.current = requestRange;

    setHistoryLoading(true);
    setHistoryError(null);
    setIsHistoryOffline(false);

    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      if (isFreshHistoryRequest({ requestId: reqId, latestRequestId: historyReqIdRef.current, requestRange, activeRange: historyActiveRangeRef.current })) {
        setHistoryData([]);
        setIsHistoryOffline(true);
        setHistoryLoading(false);
      }
      return;
    }

    try {
      const res = await axios.get(`${apiUrl}/attendance/history`, {
        params: { start, end },
        timeout: 8000
      });
      if (isFreshHistoryRequest({ requestId: reqId, latestRequestId: historyReqIdRef.current, requestRange, activeRange: historyActiveRangeRef.current })) {
        const validation = validateHistoryResponse(res.data);
        if (validation.isValid) {
          setHistoryData(validation.data);
          setHistoryError(null);
          setIsHistoryOffline(false);
        } else {
          setHistoryData([]);
          setHistoryError(validation.error || "Malformed attendance history response");
          setIsHistoryOffline(false);
        }
      }
    } catch (err: any) {
      if (isFreshHistoryRequest({ requestId: reqId, latestRequestId: historyReqIdRef.current, requestRange, activeRange: historyActiveRangeRef.current })) {
        console.warn("Failed to fetch history range:", err?.message || err);
        // Network failure must never leave old records displayed as if they belong to new range
        setHistoryData([]);
        setHistoryError(err?.message || "Failed to load attendance history");
        setIsHistoryOffline(false);
      }
    } finally {
      if (isFreshHistoryRequest({ requestId: reqId, latestRequestId: historyReqIdRef.current, requestRange, activeRange: historyActiveRangeRef.current })) {
        setHistoryLoading(false);
      }
    }
  };

  const fetchHistory = async () => {
    return fetchHistoryForRange(historyActiveRangeRef.current.start, historyActiveRangeRef.current.end);
  };

  const handleFilterChange = (filter: "Today" | "Last 7 days" | "Last month") => {
    safeHaptics.selection();
    setActiveFilter(filter);
    const range = getDateRangeForFilter(filter);
    setStartDate(range.start);
    setEndDate(range.end);
    historyActiveRangeRef.current = { start: range.start, end: range.end };
    fetchHistoryForRange(range.start, range.end);
  };

  const triggerNotification = async () => {
    if (!canUseCutoffSimulator) {
      Alert.alert(
        "Restricted Action",
        "Cutoff simulator triggers are restricted to authorized non-production environments."
      );
      return;
    }
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Action Blocked Offline",
        "This action requires connection to the SMART MESS server."
      );
      return;
    }

    // Validate phone number locally first
    const phoneNorm = normalizeIndianPhoneNumber(triggerPhone);
    if (!phoneNorm.isValid) {
      Alert.alert("Invalid Phone Number", phoneNorm.error || "Please enter a valid 10-digit Indian phone number.");
      return;
    }

    setTriggering(true);
    setNotificationLog("");
    try {
      const res = await axios.post(`${apiUrl}/debug/trigger-notification`, {
        mealType: triggerMeal,
        date: triggerDate,
        time: triggerTime,
        phoneNumber: triggerPhone
      });

      const data = res.data;
      if (data.success && data.sms?.accepted) {
        const text = `Cutoff notification sent to SMS provider!\nProvider: ${data.sms.provider}\nMessage ID: ${data.sms.messageId || "N/A"}\nSent to: ${data.sms.recipient || phoneNorm.e164}\nConfirmed Attendance Count: ${data.count}`;
        setNotificationLog(text);
        Alert.alert("SMS Request Accepted", "Cutoff notification sent to SMS provider.");
      } else {
        const errorReason = data.sms?.error || data.error || "SMS dispatch failed";
        const text = `SMS dispatch failed: ${errorReason}\nTarget: ${phoneNorm.e164}\nConfirmed Attendance Count: ${data.count ?? "N/A"}`;
        setNotificationLog(text);
        Alert.alert("SMS Dispatch Failed", errorReason);
      }
      fetchData(); // Refresh counts
    } catch (err: any) {
      const errorReason = err.response?.data?.sms?.error || err.response?.data?.error || "Failed to trigger notification.";
      const text = `SMS dispatch failed: ${errorReason}\nTarget: ${phoneNorm.e164}`;
      setNotificationLog(text);
      Alert.alert("SMS Dispatch Failed", errorReason);
    } finally {
      setTriggering(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      // 1. Sync simulator date & time if user has not customized them
      if (!hasCustomSimulatorDate) {
        setTriggerDate(getTodayDateString());
      }
      if (!hasCustomSimulatorTime) {
        setTriggerTime(getIndiaDisplayTimeString());
      }

      const task = InteractionManager.runAfterInteractions(() => {
        loadCachedDashboard().catch(() => {});
        fetchData();
      });


      // Refresh operational data every 20s, time every 60s, and system totals every 300s (5m)
      let elapsedSeconds = 0;
      const interval = setInterval(() => {
        fetchData();
        elapsedSeconds += 20;
        if (elapsedSeconds % 60 === 0) {
          if (!hasCustomSimulatorDate) {
            setTriggerDate(getTodayDateString());
          }
          if (!hasCustomSimulatorTime) {
            setTriggerTime(getIndiaDisplayTimeString());
          }
        }
        if (elapsedSeconds >= 300) {
          elapsedSeconds = 0;
    
        }
      }, 20000);

      return () => {
        task.cancel();
        clearInterval(interval);
      };
    }, [apiUrl, hasCustomSimulatorDate, hasCustomSimulatorTime])
  );

  // Compute stats for Center screen using pure production utilities
  const dailyTotal = calculateDailyTotal(
    todayCounts.breakfast_count,
    todayCounts.lunch_count,
    todayCounts.snacks_count,
    todayCounts.dinner_count
  );
  const hasForecasts = Array.isArray(forecasts) && forecasts.length > 0;
  const maxTarget = hasForecasts ? forecasts.reduce((acc, f) => acc + (f?.predicted_count ?? 0), 0) : 0;
  const gaugeState = computeGaugeState(dailyTotal, loading, maxTarget);
  const targetGaugeAngle = `${Math.round(gaugeState.ratio * 180)}deg`;

  // Supervisor avatar initials
  const supervisorName = user?.name || "Baaji MM";
  const supervisorRole = user?.role ? `Hostel Mess ${user.role.charAt(0).toUpperCase() + user.role.slice(1)}` : "Hostel Mess Supervisor";
  const supervisorInitials = supervisorName.split(" ").map((n: string) => n[0]).join("").substring(0, 2).toUpperCase() || "MM";

  const renderHistoryChart = () => {
    const chartState = classifyHistoryState({
      loading: historyLoading,
      isOffline: isHistoryOffline,
      error: historyError,
      data: historyData,
    });

    if (chartState === "LOADING") {
      return (
        <View style={styles.chartContainer}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartLegendTitle, isDark && { color: "#FF9E57" }]}>History Analysis (Daily Scans)</Text>
            <Text style={styles.chartSyncStatus}>Loading...</Text>
          </View>
          <View style={[styles.barsContainer, { justifyContent: "center", alignItems: "center" }]}>
            <ActivityIndicator size="small" color={smartMessGlassTheme.colors.warmOrange} />
            <Text style={{ color: "#6A6663", fontSize: 12, marginTop: 6 }}>
              Fetching attendance history...
            </Text>
          </View>
        </View>
      );
    }

    if (chartState === "OFFLINE") {
      return (
        <View style={styles.chartContainer}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartLegendTitle, isDark && { color: "#FF9E57" }]}>History Analysis (Daily Scans)</Text>
            <Text style={[styles.chartSyncStatus, { color: "#D13B1C" }]}>Offline</Text>
          </View>

          <View style={[styles.barsContainer, { justifyContent: "center", alignItems: "center", paddingHorizontal: 16 }]}>
            <Text style={{ color: isDark ? "#FFFFFF" : "#1A1918", fontSize: 13, fontWeight: "700", textAlign: "center", marginBottom: 4 }}>
              Attendance History Unavailable
            </Text>
            <Text style={{ color: isDark ? "#E7E5E4" : "#6A6663", fontSize: 12, textAlign: "center" }}>
              Network connection is required to fetch history for this period.
            </Text>
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#E8531E" }]} />
              <Text style={styles.legendText}>Breakfast</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#15803D" }]} />
              <Text style={styles.legendText}>Lunch</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: isDark ? "#FFFFFF" : "#242426" }]} />
              <Text style={styles.legendText}>Dinner</Text>
            </View>
          </View>
        </View>
      );
    }

    if (chartState === "ERROR") {
      return (
        <View style={styles.chartContainer}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartLegendTitle, isDark && { color: "#FF9E57" }]}>History Analysis (Daily Scans)</Text>
            <Text style={[styles.chartSyncStatus, { color: "#D13B1C" }]}>Error</Text>
          </View>

          <View style={[styles.barsContainer, { justifyContent: "center", alignItems: "center", paddingHorizontal: 16 }]}>
            <Text style={{ color: "#D13B1C", fontSize: 13, fontWeight: "700", textAlign: "center", marginBottom: 4 }}>
              Failed to Load Attendance History
            </Text>
            <Text style={{ color: "#6A6663", fontSize: 12, textAlign: "center" }}>
              {historyError || "Network request failed. Please check connection and retry."}
            </Text>
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#E8531E" }]} />
              <Text style={styles.legendText}>Breakfast</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#15803D" }]} />
              <Text style={styles.legendText}>Lunch</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: isDark ? "#FFFFFF" : "#242426" }]} />
              <Text style={styles.legendText}>Dinner</Text>
            </View>
          </View>
        </View>
      );
    }

    if (chartState === "EMPTY") {
      return (
        <View style={styles.chartContainer}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartLegendTitle, isDark && { color: "#FF9E57" }]}>History Analysis (Daily Scans)</Text>
            {isOfflineMode ? <Text style={styles.chartSyncStatus}>Offline</Text> : null}
          </View>

          <View style={[styles.barsContainer, { justifyContent: "center", alignItems: "center" }]}>
            <Text style={{ color: "#6A6663", fontSize: 13, fontWeight: "600", textAlign: "center" }}>
              No attendance records found for this period
            </Text>
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#E8531E" }]} />
              <Text style={styles.legendText}>Breakfast</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#15803D" }]} />
              <Text style={styles.legendText}>Lunch</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: isDark ? "#FFFFFF" : "#242426" }]} />
              <Text style={styles.legendText}>Dinner</Text>
            </View>
          </View>
        </View>
      );
    }

    const visibleData = historyData.slice(-5).map(d => {
      const parts = d.date.split("-");
      return {
        date: parts.length === 3 ? `${parts[1]}/${parts[2]}` : d.date,
        breakfast: parseMealCount(d.breakfast_count),
        lunch: parseMealCount(d.lunch_count),
        snacks: parseMealCount(d.snacks_count),
        dinner: parseMealCount(d.dinner_count),
        isCurrent: d.date === getTodayDateString()
      };
    });

    const maxVal = Math.max(
      ...visibleData.map(d => Math.max(d.breakfast ?? 0, d.lunch ?? 0, d.snacks ?? 0, d.dinner ?? 0)),
      50
    );
    const heightScale = 80 / maxVal;

    const renderMealBar = (count: number | null, color: string) => {
      const barType = classifyChartBar(count);
      if (barType === "UNAVAILABLE_HOLLOW") {
        // Unavailable count: 14px dashed hollow outline so it NEVER looks like confirmed 0
        return (
          <View
            style={[
              styles.bar,
              {
                height: 14,
                backgroundColor: "transparent",
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.16)",
                borderStyle: "dashed",
              }
            ]}
          />
        );
      }
      if (barType === "CONFIRMED_ZERO_BASELINE") {
        // Confirmed zero: flat 2px baseline bar
        return (
          <View
            style={[
              styles.bar,
              {
                height: 2,
                backgroundColor: "rgba(26, 25, 24, 0.35)",
              }
            ]}
          />
        );
      }
      // Positive confirmed count
      return (
        <View
          style={[
            styles.bar,
            {
              height: Math.max(6, Math.min(80, (count ?? 0) * heightScale)),
              backgroundColor: color,
            }
          ]}
        />
      );
    };

    return (
      <View style={styles.chartContainer}>
        <View style={styles.chartHeaderRow}>
          <Text style={[styles.chartLegendTitle, isDark && { color: "#FF9E57" }]}>History Analysis (Daily Scans)</Text>
          {isOfflineMode ? <Text style={styles.chartSyncStatus}>Offline</Text> : null}
        </View>

        <View style={styles.barsContainer}>
          {visibleData.map((d, index) => (
            <View key={index} style={styles.barGroup}>
              <View style={styles.barsRow}>
                {renderMealBar(d.breakfast, "#E8531E")}
                {renderMealBar(d.lunch, "#15803D")}
                {renderMealBar(d.snacks, "#FF9E57")}
                {renderMealBar(d.dinner, isDark ? "#FFFFFF" : "#242426")}
              </View>
              <Text style={[styles.barLabel, d.isCurrent && styles.barLabelActive]}>{d.date}</Text>
            </View>
          ))}
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#E8531E" }]} />
            <Text style={styles.legendText}>Breakfast</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#15803D" }]} />
            <Text style={styles.legendText}>Lunch</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#FF9E57" }]} />
            <Text style={styles.legendText}>Snacks</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: isDark ? "#FFFFFF" : "#242426" }]} />
            <Text style={styles.legendText}>Dinner</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
    <ScrollView
      style={[styles.container, { backgroundColor: "transparent" }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(110, insets.bottom + 110) },
      ]}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={true}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      nestedScrollEnabled={true}
      decelerationRate="normal"
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={smartMessGlassTheme.colors.warmOrange}
          colors={[smartMessGlassTheme.colors.warmOrange]}
        />
      }
    >

      {/* Top Tag Header & Actions */}
      <View style={styles.topHeader}>
        <View style={[styles.topHeaderLeft, { flex: 1, flexShrink: 1 }]}>
          <Text
            style={[styles.screenTitle, { color: isDark ? "#FF9E57" : colors.textPrimary }]}
            numberOfLines={1}
            accessibilityRole="header"
          >
            Dashboard
          </Text>
        </View>
        <View style={styles.headerActions}>
          <EclipseModeSwitch value={isDark} onValueChange={toggleTheme} />
          <TouchableOpacity
            style={[
              styles.settingsIconBtn,
              isDark
                ? {
                    backgroundColor: "rgba(16, 14, 13, 0.56)",
                    borderTopColor: "rgba(255, 255, 255, 0.34)",
                    borderLeftColor: "rgba(255, 255, 255, 0.34)",
                    borderRightColor: "rgba(255, 158, 87, 0.22)",
                    borderBottomColor: "rgba(255, 158, 87, 0.22)",
                  }
                : {
                    backgroundColor: "rgba(255, 255, 255, 0.44)",
                    borderTopColor: "rgba(255, 255, 255, 0.96)",
                    borderLeftColor: "rgba(255, 255, 255, 0.96)",
                    borderRightColor: "rgba(255, 255, 255, 0.42)",
                    borderBottomColor: "rgba(255, 255, 255, 0.42)",
                  },
            ]}
            onPress={() => setShowAccountSettings(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Account Settings"
          >
            <Text style={styles.settingsIconText}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Offline Status Badge */}
      {isOfflineMode && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerTitle}>
            📱 OFFLINE DATA • Last synchronized: {formatSyncTimestamp(lastSyncTime)}
          </Text>
          <Text style={styles.offlineBannerSub}>
            Viewing last synchronized snapshot. Supervisor write operations are disabled offline.
          </Text>
        </View>
      )}

      {/* Time Filter Tabs (LiquidSegmentedTabs) */}
      <LiquidSegmentedTabs
        tabs={[
          { key: "Today", label: "Today" },
          { key: "Last 7 days", label: "Last 7 days" },
          { key: "Last month", label: "Last month" },
        ]}
        activeKey={activeFilter}
        onChange={(key) => {
          safeHaptics.selection();
          handleFilterChange(key as "Today" | "Last 7 days" | "Last month");
        }}
        accessibilityLabel="Filter dashboard history range"
        style={{ marginBottom: 18 }}
      />

      {loading && !refreshing ? (
        <View style={{ marginVertical: 12, width: "100%" }}>
          <SkeletonCard height={200} style={{ marginBottom: 16 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 16 }}>
            <SkeletonCard height={110} style={{ width: "31%" }} />
            <SkeletonCard height={110} style={{ width: "31%" }} />
            <SkeletonCard height={110} style={{ width: "31%" }} />
          </View>
          <SkeletonCard height={140} style={{ marginBottom: 16 }} />
        </View>
      ) : (
        <>
          {/* Mess Activity Score Hero Card */}
          <GlassCard strong style={styles.gaugeCard}>
            {/* Supervisor Identity Row */}
            <View style={styles.profileRow}>
              <View style={styles.profileAvatarBox}>
                <Text style={[styles.profileAvatarInitials, isDark && { color: "#FFFFFF" }]}>{supervisorInitials}</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, isDark && { color: "#FFFFFF" }]} numberOfLines={1}>{supervisorName}</Text>
                <Text style={[styles.profileRole, isDark && { color: "#E7E5E4" }]} numberOfLines={1}>{supervisorRole}</Text>
              </View>
            </View>

            <View style={styles.gaugeTitleRow}>
              <Text style={[styles.gaugeHeader, isDark && { color: "#FF9E57" }]}>Mess Activity Score</Text>
              <View style={styles.occupancyBadge}>
                <Text style={[styles.occupancyText, isDark && { color: "#FFFFFF" }]}>📈 +12% this week</Text>
              </View>
            </View>

            {/* Circular Gauge Ring with Smooth 750ms Sweep Motion */}
            <View style={styles.gaugeOuter}>
              <View style={styles.gaugeTrackCircle} />
              <MotiView
                from={{ rotate: "0deg", opacity: 0.4 }}
                animate={{ rotate: targetGaugeAngle, opacity: 1 }}
                transition={{ type: "timing", duration: reducedMotion ? 0 : 750 }}
                style={styles.gaugeArc}
              />
              <View style={styles.gaugeCenterTextWrapper}>
                <Text style={[styles.gaugeValue, isDark && { color: "#FFFFFF" }]}>
                  {gaugeState.displayValue} <Text style={[styles.gaugeDenominator, isDark && { color: "#E7E5E4" }]}>/ {hasForecasts ? maxTarget : (loading ? "..." : "—")}</Text>
                </Text>
                <View style={styles.underutilizedBadge}>
                  <Text style={styles.underutilizedText}>{gaugeState.scoreText}</Text>
                </View>
              </View>
            </View>
          </GlassCard>

          {/* Today Bookings: 3 Separate Independent Outer Glass Cards */}
          <View style={styles.statsCardsRow}>
            {/* 1. Breakfast Outer Glass Card */}
            <GlassCard style={styles.mealStatCard} delay={40}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => safeHaptics.impactLight()}
                style={styles.mealStatTouchable}
              >
                <View style={styles.statCardHeader}>
                  <Text style={styles.statLabel}>BREAKFAST</Text>
                  <Text style={styles.statIcon}>☕</Text>
                </View>
                <LiveCountDisplay value={todayCounts?.breakfast_count} loading={loading && todayCounts?.breakfast_count === null} style={[styles.statNumber, isDark && { color: "#FFFFFF" }]} />
                <Text style={[styles.statSubText, isDark && { color: "#E7E5E4" }]}>{todayCounts?.breakfast_count !== null ? "Breakfast count" : "Breakfast (Unavailable)"}</Text>
              </TouchableOpacity>
            </GlassCard>

            {/* 2. Lunch Outer Glass Card */}
            <GlassCard style={styles.mealStatCard} delay={80}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => safeHaptics.impactLight()}
                style={styles.mealStatTouchable}
              >
                <View style={styles.statCardHeader}>
                  <Text style={styles.statLabel}>LUNCH</Text>
                  <Text style={styles.statIcon}>☀️</Text>
                </View>
                <LiveCountDisplay value={todayCounts?.lunch_count} loading={loading && todayCounts?.lunch_count === null} style={[styles.statNumber, isDark && { color: "#FFFFFF" }]} />
                <Text style={[styles.statSubText, isDark && { color: "#E7E5E4" }]}>{todayCounts?.lunch_count !== null ? "Lunch count" : "Lunch (Unavailable)"}</Text>
              </TouchableOpacity>
            </GlassCard>

            {/* 3. Snacks Outer Glass Card */}
            <GlassCard style={styles.mealStatCard} delay={100}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => safeHaptics.impactLight()}
                style={styles.mealStatTouchable}
              >
                <View style={styles.statCardHeader}>
                  <Text style={styles.statLabel}>SNACKS</Text>
                  <Text style={styles.statIcon}>🥪</Text>
                </View>
                <LiveCountDisplay value={todayCounts?.snacks_count} loading={loading && todayCounts?.snacks_count === null} style={[styles.statNumber, isDark && { color: "#FFFFFF" }]} />
                <Text style={[styles.statSubText, isDark && { color: "#E7E5E4" }]}>{todayCounts?.snacks_count !== null ? "Snacks count" : "Snacks (Unavailable)"}</Text>
              </TouchableOpacity>
            </GlassCard>

            {/* 4. Dinner Outer Glass Card */}
            <GlassCard style={styles.mealStatCard} delay={120}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => safeHaptics.impactLight()}
                style={styles.mealStatTouchable}
              >
                <View style={styles.statCardHeader}>
                  <Text style={styles.statLabel}>DINNER</Text>
                  <Text style={styles.statIcon}>🌙</Text>
                </View>
                <LiveCountDisplay value={todayCounts?.dinner_count} loading={loading && todayCounts?.dinner_count === null} style={[styles.statNumber, isDark && { color: "#FFFFFF" }]} />
                <Text style={[styles.statSubText, isDark && { color: "#E7E5E4" }]}>{todayCounts?.dinner_count !== null ? "Dinner count" : "Dinner (Unavailable)"}</Text>
              </TouchableOpacity>
            </GlassCard>
          </View>

          {/* Expected In Demand Section */}
          <GlassCard style={styles.demandCard}>
            <View style={styles.demandAccentBar} />
            <View style={styles.demandContent}>
              <Text style={styles.demandTag}>EXPECTED IN DEMAND</Text>
              <View style={styles.demandNumberRow}>
                {loading && !forecasts ? (
                  <Text style={[styles.demandNumber, isDark && { color: "#FFFFFF" }]}>...</Text>
                ) : (
                  <Text style={[styles.demandNumber, isDark && { color: "#FFFFFF" }]}>{hasForecasts ? maxTarget : "—"}</Text>
                )}
                <Text style={[styles.demandSub, isDark && { color: "#E7E5E4" }]}> portions forecasted</Text>
              </View>
              <View style={styles.demandAiRow}>
                <Text style={styles.demandAiText}>
                  {hasForecasts ? "Based on predictive AI model" : (loading ? "Fetching forecast data..." : "No predictive forecast generated for today")}
                </Text>
              </View>
            </View>
            <View style={styles.demandGraphicWrapper}>
              <ChipGraphic />
            </View>
          </GlassCard>

        </>
      )}

      {/* Supervisor Management Tools Grid */}
      <View
        style={[
          styles.toolsSectionHeader,
          isDark && {
            backgroundColor: 'rgba(16, 14, 13, 0.64)',
            borderWidth: 1.25,
            borderTopColor: 'rgba(255, 255, 255, 0.34)',
            borderLeftColor: 'rgba(255, 255, 255, 0.34)',
            borderBottomColor: 'rgba(255, 158, 87, 0.22)',
            borderRightColor: 'rgba(255, 158, 87, 0.22)',
          },
        ]}
      >
        <Text style={[styles.toolsTitle, isDark && { color: "#FF9E57" }]}>Supervisor Tools</Text>
      </View>

      <View style={styles.toolsGrid}>
        {/* 1. Menu Management */}
        <ToolGridCard
          title="Menu Management"
          subtitle="Meal cycles & dishes"
          emoji="🍽️"
          iconBg="rgba(20, 184, 166, 0.15)"
          onPress={() => navigation.navigate("MenuManagement")}
        />

        {/* 2. Student Feedback Review */}
        <ToolGridCard
          title="Student Feedback"
          subtitle="Reviews & photos"
          emoji="⭐"
          iconBg="rgba(245, 158, 11, 0.15)"
          onPress={() => navigation.navigate("FeedbackReview")}
        />

        {/* 3. Timings & Cutoffs */}
        <ToolGridCard
          title="Timings & Cutoffs"
          subtitle="Active hours & limits"
          emoji="⏰"
          iconBg="rgba(244, 63, 94, 0.15)"
          onPress={() => navigation.navigate("ReservationSchedule")}
        />

        {/* 4. NFC Live Feed */}
        <ToolGridCard
          title="NFC Live Feed"
          subtitle="Real-time gate taps"
          emoji="⚡"
          iconBg="rgba(245, 158, 11, 0.15)"
          onPress={() => navigation.navigate("NfcAttendanceDashboard")}
        />

        {/* 4. No-Show Tracking */}
        <GlassCard
          style={styles.toolCard}
          onPress={() => navigation.navigate("NonAttendingStudents")}
          activeOpacity={0.75}
          variant="compact"
        >
          <View style={[styles.toolIconWrap, { backgroundColor: "transparent", borderWidth: 0 }]}>
            <Text style={styles.toolIconEmoji}>📋</Text>
          </View>
          <View style={styles.toolTextWrap}>
            <Text style={[styles.toolCardTitle, isDark && { color: "#FFFFFF" }]}>No-Show Tracking</Text>
            <Text style={[styles.toolCardSub, isDark && { color: "#E7E5E4" }]}>Absence penalties</Text>
          </View>
        </GlassCard>

        {/* 5. Mess Reports */}
        <GlassCard
          style={styles.toolCard}
          onPress={() => navigation.navigate("AttendanceReports")}
          activeOpacity={0.75}
          variant="compact"
        >
          <View style={[styles.toolIconWrap, { backgroundColor: "transparent", borderWidth: 0 }]}>
            <Text style={styles.toolIconEmoji}>📊</Text>
          </View>
          <View style={styles.toolTextWrap}>
            <Text style={[styles.toolCardTitle, isDark && { color: "#FFFFFF" }]}>Mess Reports</Text>
            <Text style={[styles.toolCardSub, isDark && { color: "#E7E5E4" }]}>PDF & CSV exports</Text>
          </View>
        </GlassCard>

        {/* 6. Waste Analytics */}
        <GlassCard
          style={styles.toolCard}
          onPress={() => navigation.navigate("WasteAnalytics")}
          activeOpacity={0.75}
          variant="compact"
        >
          <View style={[styles.toolIconWrap, { backgroundColor: "transparent", borderWidth: 0 }]}>
            <Text style={styles.toolIconEmoji}>🗑️</Text>
          </View>
          <View style={styles.toolTextWrap}>
            <Text style={[styles.toolCardTitle, isDark && { color: "#FFFFFF" }]}>Waste Analytics</Text>
            <Text style={[styles.toolCardSub, isDark && { color: "#E7E5E4" }]}>Food waste tracker</Text>
          </View>
        </GlassCard>

        {/* 7. Student Directory */}
        <ToolGridCard
          title="Student Directory"
          subtitle="Hostel residents"
          emoji="👥"
          iconBg="rgba(249, 115, 22, 0.15)"
          onPress={() => navigation.navigate("StudentManagement")}
        />

        {/* 8. Hostel XP Board */}
        <ToolGridCard
          title="Hostel XP Board"
          subtitle="Karma points & rank"
          emoji="🏆"
          iconBg="rgba(234, 179, 8, 0.15)"
          onPress={() => navigation.navigate("Leaderboard")}
        />

        {/* 9. Mess Scanner */}
        <ToolGridCard
          title="Mess Scanner"
          subtitle="Barcode/QR checkin"
          emoji="📱"
          iconBg="rgba(6, 182, 212, 0.15)"
          onPress={() => navigation.navigate("Attendance")}
        />

        {/* 10. Diagnostics */}
        <ToolGridCard
          title="Diagnostics"
          subtitle="Server & sensor status"
          emoji="⚙️"
          iconBg="rgba(139, 92, 246, 0.15)"
          onPress={() => navigation.navigate("Diagnostics")}
        />
      </View>

      {/* 11. Student Portal Preview (Full Width Row) */}
      <GlassCard
        style={styles.previewFullCard}
        onPress={() => navigation.navigate("Home")}
        activeOpacity={0.75}
        variant="compact"
      >
        <View style={[styles.toolIconWrap, { backgroundColor: "rgba(168, 85, 247, 0.15)" }]}>
          <Text style={styles.toolIconEmoji}>👁️</Text>
        </View>
        <View style={styles.previewFullTextWrap}>
          <Text style={[styles.toolCardTitle, isDark && { color: "#FFFFFF" }]}>Student Portal Preview</Text>
          <Text style={[styles.toolCardSub, isDark && { color: "#E7E5E4" }]}>View mess booking interface from student vantage</Text>
        </View>
        <Text style={styles.previewChevron}>›</Text>
      </GlassCard>

      {/* Daily Attendance History */}
      <GlassCard style={styles.historyCard}>
        <View style={styles.historyHeaderRow}>
          <Text style={[styles.historyMainHeader, isDark && { color: "#FF9E57" }]}>Daily Attendance History</Text>
          {isHistoryOffline && (
            <View style={styles.syncedStatusPill}>
              <View style={[styles.syncedStatusDot, { backgroundColor: "#D13B1C" }]} />
              <Text style={[styles.syncedStatusText, { color: "#D13B1C" }]}>
                Offline
              </Text>
            </View>
          )}
        </View>
        <View style={styles.dateInputsRow}>
          <View style={styles.dateInputGroup}>
            <DatePickerField
              label="START DATE"
              value={startDate}
              onChange={(canonical) => setStartDate(canonical)}
            />
          </View>
          <View style={styles.dateInputGroup}>
            <DatePickerField
              label="END DATE"
              value={endDate}
              onChange={(canonical) => setEndDate(canonical)}
            />
          </View>
        </View>

        <GoldButton
          title="📊  Fetch History & Chart"
          onPress={fetchHistory}
          loading={historyLoading}
          disabled={historyLoading}
          variant="secondary"
          accessibilityLabel="Fetch History and Chart"
          style={{ minHeight: 52, borderRadius: 9999, marginTop: 14 }}
        />

        {historyLoading ? (
          <ActivityIndicator size="small" color={smartMessGlassTheme.colors.warmOrange} style={{ marginTop: 20 }} />
        ) : (
          renderHistoryChart()
        )}
      </GlassCard>

      {/* Cutoff Notification Simulator Section (Gated behind non-prod/authorized check) */}
      {canUseCutoffSimulator && (
      <GlassCard style={styles.simulatorCard}>
        <View style={styles.simulatorHeaderRow}>
          <View style={styles.simulatorTitleLeft}>
            <Text style={[styles.simulatorTitle, { color: isDark ? "#FF9E57" : "#D94514" }]}>
              SMS Simulator
            </Text>
          </View>
        </View>

        <Text style={[styles.simulatorIntro, isDark && { color: "#E7E5E4" }]}>
          Simulate a dynamic cutoff trigger to compute attendance and dispatch SMS alerts.
        </Text>

        <Text style={[styles.mealWindowLabel, { color: colors.textMuted }]}>SELECT MEAL WINDOW</Text>
        <View style={[styles.mealSelectorRow, { backgroundColor: "transparent", borderWidth: 0 }]} accessibilityRole="tablist" accessibilityLabel="Meal window">
          {(["breakfast", "lunch", "snacks", "dinner"] as const).map((m) => {
            const isActive = triggerMeal === m;
            return (
              <TouchableOpacity
                key={m}
                style={[styles.mealSelectBtn, isActive && styles.mealSelectBtnActive]}
                onPress={() => {
                  safeHaptics.selection();
                  setTriggerMeal(m);
                }}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityLabel={m}
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.mealSelectText, { color: colors.textPrimary }, isActive && styles.mealSelectTextActive]}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.dateInputsRow, { marginTop: 14 }]}>
          <View style={styles.dateInputGroup}>
            <DatePickerField
              label="SIMULATED DATE"
              value={triggerDate}
              style={!isDark ? styles.simulatorWhiteField : styles.simulatorDarkField}
              onChange={(canonical) => {
                setTriggerDate(canonical);
                setHasCustomSimulatorDate(true);
              }}
            />
          </View>
          <View style={styles.dateInputGroup}>
            <TimePickerField
              label="CUTOFF TIME"
              value={triggerTime}
              style={!isDark ? styles.simulatorWhiteField : styles.simulatorDarkField}
              onChange={(canonical, display) => {
                setTriggerTime(display);
                setHasCustomSimulatorTime(true);
              }}
            />
          </View>
        </View>

        <Text style={[styles.phoneLabel, isDark && { color: "#FF9E57" }]}>TARGET PHONE NUMBER</Text>
        <View
          style={[
            styles.phoneInputRow,
            {
              backgroundColor: isDark ? "#F26A21" : "#FFFFFF",
              borderWidth: 1,
              borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)",
            },
          ]}
        >
          <Text style={[styles.phonePrefix, isDark && { color: "#000000" }]}>+91</Text>
          <TextInput
            style={[styles.phoneInputField, isDark && { color: "#000000" }]}
            value={triggerPhone}
            onChangeText={setTriggerPhone}
            placeholder="Enter 10-digit number"
            placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
            keyboardType="phone-pad"
            accessibilityLabel="Target phone number for cutoff SMS"
          />
        </View>

        <GoldButton
          title="⚡  Dispatch Cutoff Notification"
          onPress={triggerNotification}
          loading={triggering}
          disabled={triggering}
          variant="primary"
          accessibilityLabel="Dispatch Cutoff Notification"
          style={{ minHeight: 54, borderRadius: 9999, marginTop: 16 }}
        />

        {notificationLog ? (
          <View style={styles.logBox}>
            <Text style={styles.logText}>{notificationLog}</Text>
          </View>
        ) : null}
      </GlassCard>
      )}

      <AccountSettingsModal
        visible={showAccountSettings}
        onClose={() => setShowAccountSettings(false)}
        onOpenNotifications={() => setShowNotificationsModal(true)}
        unreadNotificationsCount={notificationCount}
        onOpenChangePassword={() => setShowChangePassword(true)}
        onOpenServerConfig={() => (navigation as any).navigate("ServerConfig")}
        onSignOut={logout}
      />

      <ChangePasswordModal
        visible={showChangePassword}
        onClose={() => setShowChangePassword(false)}
        defaultIdentifier={user?.email || user?.roll_number || ""}
      />

      <SupervisorNotificationsModal
        visible={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        onNotificationCountChange={setNotificationCount}
      />

      {/* Photo Inspection Modal */}
      <Modal
        visible={Boolean(selectedPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        <View style={styles.photoModalOverlay}>
          <TouchableOpacity
            style={styles.photoModalBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedPhoto(null)}
          />
          <View style={styles.photoModalContent}>
            <View style={styles.photoModalHeader}>
              <View style={styles.photoModalHeaderInfo}>
                <Text style={[styles.photoModalStudentName, isDark && { color: "#FFFFFF" }]}>{selectedPhoto?.studentName} ({selectedPhoto?.rollNumber})</Text>
                <Text style={[styles.photoModalMealText, isDark && { color: "#F26A21" }]}>
                  {selectedPhoto?.mealType?.toUpperCase()} • {"★".repeat(selectedPhoto?.rating || 0)} ({selectedPhoto?.rating}/5)
                </Text>
              </View>
              <TouchableOpacity
                style={styles.photoModalCloseBtn}
                onPress={() => setSelectedPhoto(null)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Text style={[styles.photoModalCloseText, isDark && { color: "#FFFFFF" }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {selectedPhoto?.url ? (
              <Image
                source={{ uri: selectedPhoto.url }}
                style={styles.photoModalImage}
                resizeMode="contain"
              />
            ) : null}

            {selectedPhoto?.comment ? (
              <Text style={[styles.photoModalComment, isDark && { color: "#FFFFFF" }]}>"{selectedPhoto.comment}"</Text>
            ) : null}

            <Text style={[styles.photoModalDate, isDark && { color: "#E7E5E4" }]}>{selectedPhoto?.createdAt}</Text>

            <GoldButton
              title="Close Preview"
              onPress={() => setSelectedPhoto(null)}
              variant="primary"
              style={{ minHeight: 48 }}
            />
          </View>
        </View>
      </Modal>

      <View style={{ height: 40 }} />

    </ScrollView>
    <GlassBottomNav role="supervisor" activeRoute="SupervisorDashboard" navigation={navigation} />
    </SafeAreaView>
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

  // Top Header
  topHeaderLeft: {
    flex: 1,
    flexShrink: 1,
  },
  settingsIconBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1.25,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  settingsIconText: {
    fontSize: 18,
  },
  topTagLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  accentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8531E",
    marginRight: 6,
  },
  supervisorTagText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    fontVariant: ["tabular-nums"],
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  screenTitle: {
    fontFamily: "sans-serif",
    fontSize: 28,
    fontWeight: "700",
    color: "#1A1918",
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  notificationBellBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  bellIconText: {
    fontSize: 17,
  },
  unreadBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#D13B1C",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  headerBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtnText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 14,
    fontWeight: "700",
  },

  // Offline Banner
  offlineBanner: {
    backgroundColor: "rgba(209, 59, 28, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(209, 59, 28, 0.28)",
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  offlineBannerTitle: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 11.5,
    fontWeight: "800",
  },
  offlineBannerSub: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 10.5,
    marginTop: 2,
  },

  // Gauge Card
  gaugeCard: {
    padding: 20,
    alignItems: "center",
    marginBottom: 18,
  },
  gaugeTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 14,
    gap: 8,
  },
  gaugeHeader: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 16,
    fontWeight: "700",
  },
  occupancyBadge: {
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  occupancyText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 11,
    fontWeight: "700",
  },
  gaugeOuter: {
    width: 170,
    height: 170,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    position: "relative",
  },
  gaugeTrackCircle: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 10,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  gaugeArc: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 10,
    borderColor: "transparent",
    borderTopColor: "#E8531E",
    borderRightColor: "#FF9E57",
  },
  gaugeCenterTextWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  gaugeValue: {
    fontFamily: "sans-serif",
    fontSize: 28,
    fontWeight: "900",
    color: "#1A1918",
    fontVariant: ["tabular-nums"],
  },
  gaugeDenominator: {
    fontFamily: "sans-serif",
    fontSize: 14,
    fontWeight: "700",
    color: "#6A6663",
    fontVariant: ["tabular-nums"],
  },
  underutilizedBadge: {
    marginTop: 6,
    backgroundColor: "rgba(232, 83, 30, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  underutilizedText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 10,
    fontWeight: "800",
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
  },
  profileAvatarBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  profileAvatarInitials: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 16,
    fontWeight: "700",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 18,
    fontWeight: "700",
  },
  profileRole: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 13,
    fontWeight: "500",
  },
  onDutyPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  greenDutyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#15803D",
    marginRight: 5,
  },
  onDutyText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 11,
    fontWeight: "700",
  },

  // Today Bookings Row (2x2 Grid for 360-430px clarity)
  statsCardsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 18,
    width: "100%",
  },
  mealStatCard: {
    width: "48.2%",
    padding: 14,
    borderRadius: 22,
  },
  mealStatTouchable: {
    width: "100%",
    minHeight: 48,
  },
  statCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 24,
    marginBottom: 8,
  },
  statLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#6A6663",
    letterSpacing: 0.4,
  },
  statIcon: {
    fontFamily: "sans-serif",
    fontSize: 14,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  statNumber: {
    fontFamily: "sans-serif",
    fontSize: 24,
    lineHeight: 30,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "900",
    color: "#1A1918",
    marginBottom: 2,
    fontVariant: ["tabular-nums"],
  },
  statSubText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#6A6663",
  },

  // Expected in Demand Card
  demandCard: {
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
  },
  demandAccentBar: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: 4,
    borderRadius: 2,
    backgroundColor: "#E8531E",
  },
  demandContent: {
    flex: 1,
    paddingLeft: 6,
  },
  demandTag: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  demandNumberRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 4,
  },
  demandNumber: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 26,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  demandSub: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 12,
    fontWeight: "600",
  },
  demandAiRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  demandAiText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 11,
    fontWeight: "500",
  },
  demandGraphicWrapper: {
    paddingLeft: 12,
  },
  chipBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(232, 83, 30, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.30)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  chipCore: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#E8531E",
    alignItems: "center",
    justifyContent: "center",
  },
  chipInner: {
    width: 8,
    height: 8,
    backgroundColor: "#E8531E",
    borderRadius: 2,
  },
  chipPinH: {
    position: "absolute",
    width: 4,
    height: 2,
    backgroundColor: "#E8531E",
  },
  chipPinV: {
    position: "absolute",
    height: 4,
    width: 2,
    backgroundColor: "#E8531E",
  },

  // Management Tools
  toolsSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.56)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.85)",
    marginBottom: 12,
  },
  toolsTitle: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  toolsModulePill: {
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  toolsModuleCount: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  toolsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 10,
  },
  toolCard: {
    width: "48.2%",
    minHeight: 64,
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  toolIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  toolIconEmoji: {
    fontFamily: "sans-serif",
    fontSize: 17,
  },
  toolTextWrap: {
    flex: 1,
  },
  toolCardTitle: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },
  toolCardSub: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    marginTop: 2,
  },
  previewFullCard: {
    width: "100%",
    minHeight: 64,
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  previewFullTextWrap: {
    flex: 1,
  },
  previewChevron: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 18,
    fontWeight: "700",
    paddingRight: 6,
  },

  // Daily Attendance History
  historyHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  historyMainHeader: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 16,
    fontWeight: "700",
  },
  syncedStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  syncedStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  syncedStatusText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
  },
  historyCard: {
    padding: 18,
    marginBottom: 24,
  },
  dateInputsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 4,
  },
  dateInputGroup: {
    flex: 1,
  },
  chartContainer: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(26, 25, 24, 0.08)",
  },
  chartHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  chartLegendTitle: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    fontWeight: "800",
  },
  chartSyncStatus: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 11,
    fontWeight: "700",
  },
  barsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    height: 110,
    paddingBottom: 8,
  },
  barGroup: {
    alignItems: "center",
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 84,
  },
  bar: {
    width: 8,
    borderRadius: 4,
  },
  barLabel: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  barLabelActive: {
    color: "#E8531E",
    fontWeight: "800",
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
  },
  legendText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 10.5,
    fontWeight: "600",
  },

  // Cutoff Simulator
  simulatorCard: {
    padding: 18,
    marginBottom: 24,
  },
  simulatorHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  simulatorTitleLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  goldDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8531E",
    marginRight: 8,
  },
  simulatorTitle: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 16,
    fontWeight: "700",
  },
  devQaBadge: {
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  devQaBadgeText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  simulatorIntro: {
    fontFamily: "sans-serif",
    color: "#524E4B",
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 14,
  },
  mealWindowLabel: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 8,
    paddingLeft: 4,
  },
  mealSelectorRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.62)",
    borderRadius: 9999,
    padding: 4,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.85)",
    gap: 4,
  },
  mealSelectBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  mealSelectBtnActive: {
    backgroundColor: "#E8531E",
    borderWidth: 1,
    borderColor: "#E8531E",
    shadowColor: "#E8531E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 8,
    elevation: 2,
  },
  mealSelectText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    fontWeight: "700",
  },
  mealSelectTextActive: {
    color: "#FFFFFF",
  },
  simulatorWhiteField: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(26, 25, 24, 0.10)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  simulatorDarkField: {
    backgroundColor: "rgba(16, 14, 13, 0.78)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  phoneLabel: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 12,
    marginBottom: 6,
    paddingLeft: 4,
  },
  phoneInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.56)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: 9999,
    minHeight: 52,
    paddingHorizontal: 18,
  },
  phonePrefix: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "800",
    marginRight: 8,
    fontVariant: ["tabular-nums"],
  },
  phoneInputField: {
    flex: 1,
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  logBox: {
    marginTop: 14,
    backgroundColor: "rgba(21, 128, 61, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(21, 128, 61, 0.28)",
    borderRadius: 12,
    padding: 12,
  },
  logText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "600",
  },

  // Photo Modal
  photoModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 25, 24, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  photoModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  photoModalContent: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: "rgba(14, 14, 14, 0.85)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 10,
  },
  photoModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  photoModalHeaderInfo: {
    flex: 1,
    paddingRight: 8,
  },
  photoModalStudentName: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 15,
    fontWeight: "800",
  },
  photoModalMealText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2,
  },
  photoModalCloseBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "rgba(26, 25, 24, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoModalCloseText: {
    color: "#1A1918",
    fontSize: 15,
    fontWeight: "800",
  },
  photoModalImage: {
    width: "100%",
    height: 240,
    borderRadius: 14,
    backgroundColor: "rgba(26, 25, 24, 0.06)",
    marginBottom: 12,
  },
  photoModalComment: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 13,
    fontStyle: "italic",
    marginBottom: 6,
    lineHeight: 18,
  },
  photoModalDate: {
    fontFamily: "sans-serif",
    fontSize: 11,
    color: "#6A6663",
    marginBottom: 14,
    fontVariant: ["tabular-nums"],
  },
});

export default SupervisorDashboardScreen;
