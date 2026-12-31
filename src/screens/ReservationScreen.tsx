import { MotiView } from "moti";
import { Animated } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GlassBottomNav } from "../components/GlassBottomNav";
import {
  LiquidSegmentedTabs,
  SlideToConfirmPill,
  SplitConfirmPill,
} from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { safeHaptics } from "../utils/haptics";
import { SkeletonCard } from "../components/SkeletonCard";
import { notificationService } from "../services/notificationService";
import { formatDisplayDate, dateStringToDate, parseDateToCanonical } from "../utils/dateUtils";
import React, { useState, useEffect, useLayoutEffect } from "react";
import { ScrollView } from "react-native-gesture-handler";
import {
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  AppState,
  RefreshControl,
  Alert,
  Platform,
  TouchableOpacity,
  InteractionManager
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import axios from "axios";
import { TimePickerField } from "../components/TimePickerField";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { getTodayDateString } from "../utils/dateUtils";
import { networkService, NetworkState } from "../services/networkService";
import { offlineSyncService, SyncState } from "../services/offlineSyncService";
import { addOperation, getPendingOperations, deleteOperation } from "../services/offlineOperationRepository";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { formatWindowSchedule, MealWindowInfo } from "../utils/scheduleUtils";
import { saveReservationCache, getReservationCache } from "../repositories/reservationCacheRepository";
import { formatSyncTimestamp } from "../utils/dateUtils";
import { isQaBuild, dedupedGet } from "../services/ApiService";
import CacheService, { CACHE_KEYS, isPayloadNewer } from "../services/CacheService";

export interface ReservationCountData {
  date: string;
  breakfast: number | null;
  lunch: number | null;
  snacks: number | null;
  dinner: number | null;
  isStale?: boolean;
}

export function parseMealCount(primary: any, fallback?: any): number | null {
  const candidate = primary !== undefined && primary !== null ? primary : fallback;
  if (candidate === null || candidate === undefined || candidate === "") {
    return null;
  }
  // Reject non-numeric types: booleans, arrays, objects
  if (typeof candidate === "boolean" || Array.isArray(candidate) || (typeof candidate === "object" && candidate !== null)) {
    return null;
  }
  if (typeof candidate === "string" && candidate.trim() === "") {
    return null;
  }
  const num = typeof candidate === "number" ? candidate : Number(candidate);
  if (Number.isFinite(num) && num >= 0) {
    return Math.floor(num);
  }
  return null;
}

type MealStatus = "CONFIRMED" | "NOT_RESERVED" | "PENDING_SYNC" | "CANCELLATION_PENDING" | "SYNC_FAILED";

interface ReservationMealCardProps {
  meal: "breakfast" | "lunch" | "snacks" | "dinner";
  title: string;
  hoursInfo: string;
  isReserved: boolean;
  isOpen: boolean;
  isOfflineMode: boolean;
  saving: boolean;
  isDark: boolean;
  reducedMotion: boolean | null;
  pickupTime: string;
  targetDate: string;
  isFavorite: boolean;
  statusText: string;
  countdownText: string | null;
  accentInk: string;
  secondaryInk: string;
  onToggle: (meal: "breakfast" | "lunch" | "snacks" | "dinner") => void;
  onPickupTimeChange: (meal: "breakfast" | "lunch" | "snacks" | "dinner", display: string) => void;
  onFavoriteToggle: (meal: "breakfast" | "lunch" | "snacks" | "dinner", next: boolean) => void;
  onSliderDragChange?: (dragging: boolean) => void;
}

const ReservationScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { apiUrl, user } = useAuth();
  const { isDark, colors } = useTheme();
  const accentInk = isDark ? "#FFFFFF" : "#D94514";
  const secondaryInk = isDark ? "#D6D3D1" : "#5C5855";
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<"today" | "tomorrow">("today");
  const [todayKey, setTodayKey] = useState<string>(getTodayDateString());
  const [pickupTimes, setPickupTimes] = useState<{ breakfast: string; lunch: string; snacks: string; dinner: string }>({
    breakfast: "08:00 AM",
    lunch: "01:00 PM",
    snacks: "04:30 PM",
    dinner: "08:00 PM"
  });
  const [loading, setLoading] = useState(false);
  const isFetchingRef = React.useRef(false);
  const [saving, setSaving] = useState(false);
  const [favoriteMeals, setFavoriteMeals] = useState<Record<string, boolean>>({});
  const [serverTime, setServerTime] = useState<string>("");
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // Developer Bypass state
  const [devBypass, setDevBypass] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [countdownTick, setCountdownTick] = useState(0);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const shakeAnim = React.useRef(new Animated.Value(0)).current;

  // 30-second ticker for reservation window cutoff countdowns + midnight rollover
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownTick(t => t + 1);
      const currentToday = getTodayDateString();
      setTodayKey(prev => (prev !== currentToday ? currentToday : prev));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const getCutoffCountdown = (meal: "breakfast" | "lunch" | "snacks" | "dinner", isOpen: boolean) => {
    const details = windowDetails[meal];
    const closeTime = details?.closeTime || details?.close_time;
    if (!closeTime) return null;
    if (!isOpen) return "Reservations closed";

    try {
      const parts = closeTime.split(":");
      const ch = parseInt(parts[0], 10);
      const cm = parseInt(parts[1], 10);
      if (isNaN(ch) || isNaN(cm)) return null;

      // Determine the specific cutoff date string (YYYY-MM-DD)
      let cutoffDateStr = details?.closeDate || details?.close_date;
      if (!cutoffDateStr) {
        const isPrevDay = (meal === "breakfast" && ch >= 16) || (details?.openDate && details.openDate < targetDate);
        if (isPrevDay) {
          const prev = new Date(targetDate + "T12:00:00");
          prev.setDate(prev.getDate() - 1);
          cutoffDateStr = prev.toISOString().split("T")[0];
        } else {
          cutoffDateStr = targetDate;
        }
      }

      const closeDateTime = new Date(cutoffDateStr + "T" + parts[0].padStart(2, "0") + ":" + parts[1].padStart(2, "0") + ":00");
      const now = new Date();
      const diffMs = closeDateTime.getTime() - now.getTime();
      if (diffMs <= 0) return "Reservations closed";

      const totalMins = Math.floor(diffMs / (1000 * 60));
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      const hrsStr = hrs > 0 ? (hrs.toString().padStart(2, '0') + 'h ') : '';
      return "Closes in " + hrsStr + mins.toString().padStart(2, '0') + "m";
    } catch {
      return null;
    }
  };

  const submitScale = React.useRef(new Animated.Value(1)).current;

  const handleSubmitIn = () => {
    Animated.spring(submitScale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  const handleSubmitOut = () => {
    Animated.spring(submitScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 60,
      bounciness: 3,
    }).start();
  };

  // State for the reservations and their window status
  const [reservations, setReservations] = useState<{ breakfast: boolean; lunch: boolean; snacks: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    snacks: false,
    dinner: false
  });
  const [windows, setWindows] = useState<{ breakfast: boolean; lunch: boolean; snacks: boolean; dinner: boolean }>({
    breakfast: false,
    lunch: false,
    snacks: false,
    dinner: false
  });
  const [windowDetails, setWindowDetails] = useState<Record<"breakfast" | "lunch" | "snacks" | "dinner", MealWindowInfo>>({
    breakfast: {},
    lunch: {},
    snacks: {},
    dinner: {}
  });
  const [mealStatuses, setMealStatuses] = useState<{ breakfast: MealStatus; lunch: MealStatus; snacks: MealStatus; dinner: MealStatus }>({
    breakfast: "NOT_RESERVED",
    lunch: "NOT_RESERVED",
    snacks: "NOT_RESERVED",
    dinner: "NOT_RESERVED"
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Helper to format date strings for the backend
  const getDateString = (type: "today" | "tomorrow") => {
    const d = new Date();
    if (serverTime) {
      const sTime = new Date(serverTime);
      d.setTime(sTime.getTime());
    }
    if (type === "tomorrow") {
      d.setDate(d.getDate() + 1);
    }
    return d.toISOString().split("T")[0];
  };

  const targetDate = getDateString(activeTab);

  // Live reservation counts panel removed per owner spec; parseMealCount() preserved.
  const activeTargetDateRef = React.useRef<string>(targetDate);
  const requestSeqRef = React.useRef<number>(0);
  const fetchAbortRef = React.useRef<AbortController | null>(null);
  const appliedVersionMetaRef = React.useRef<Record<string, { version?: number; settingsVersion?: number; updatedAt?: string }>>({});

  useEffect(() => {
    activeTargetDateRef.current = targetDate;
  }, [targetDate]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  // Fetch reservations for the selected date with monotonic request ID + AbortController + version guard
  const fetchReservations = async (silent = false) => {
    const reqDate = targetDate;
    const reqSeq = ++requestSeqRef.current;

    if (fetchAbortRef.current) {
      try {
        fetchAbortRef.current.abort();
      } catch {}
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    fetchAbortRef.current = controller;

    isFetchingRef.current = true;
    if (!silent && !reservations) setLoading(true);
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline) {
      setIsOfflineMode(true);
      await loadCachedReservations();
      if (reqSeq === requestSeqRef.current) {
        if (!silent) setLoading(false);
        isFetchingRef.current = false;
      }
      return;
    }

    try {
      const response = await dedupedGet(`${apiUrl}/reservations/today`, {
        params: {
          date: reqDate,
          bypass: devBypass ? "true" : "false"
        },
        signal: controller?.signal,
      });

      // Drop out-of-order responses or responses for a date the user already left
      if (reqSeq !== requestSeqRef.current || reqDate !== activeTargetDateRef.current) {
        return;
      }

      const incomingMeta = {
        settingsVersion: typeof response.data.settingsVersion === "number" ? response.data.settingsVersion : undefined,
        updatedAt: typeof response.data.updatedAt === "string" ? response.data.updatedAt : response.data.settings?.updatedAt,
      };
      const currentMeta = appliedVersionMetaRef.current[reqDate];
      if (currentMeta && !isPayloadNewer(incomingMeta, currentMeta)) {
        return;
      }
      appliedVersionMetaRef.current[reqDate] = incomingMeta;

      const res = response.data.reservations;
      setReservations(res);
      setWindows(response.data.windows || { breakfast: false, lunch: false, snacks: false, dinner: false });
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
        breakfast: res.breakfast ? "CONFIRMED" : "NOT_RESERVED",
        lunch: res.lunch ? "CONFIRMED" : "NOT_RESERVED",
        snacks: res.snacks ? "CONFIRMED" : "NOT_RESERVED",
        dinner: res.dinner ? "CONFIRMED" : "NOT_RESERVED",
      });

      // Save to CacheService & SQLite Cache with full window, settings & monotonic version metadata
      const cachePayload = {
        reservations: res,
        windows: response.data.windows,
        windowDetails: response.data.windowDetails,
        settings: response.data.settings,
        settingsVersion: incomingMeta.settingsVersion,
        updatedAt: incomingMeta.updatedAt,
      };
      CacheService.setIfNewer(`${CACHE_KEYS.MEAL_SETTINGS}_${reqDate}`, cachePayload).catch(() => {});
      if (user?.roll_number) {
        saveReservationCache({
          id: `res_${user.roll_number}_${reqDate}`,
          roll_number: user.roll_number,
          reservation_date: reqDate,
          meal_type: "all",
          status: "CONFIRMED",
          payload: cachePayload,
        }).catch(() => {});
      }
    } catch (err: any) {
      if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
        return;
      }
      if (reqSeq !== requestSeqRef.current) {
        return;
      }
      console.warn("Network fetch reservations failed, reading SQLite cache:", err?.message || err);
      setIsOfflineMode(true);
      await loadCachedReservations();
    } finally {
      if (reqSeq === requestSeqRef.current) {
        isFetchingRef.current = false;
        if (!silent) setLoading(false);
      }
    }
  };

  const loadCachedReservations = async () => {
    if (!user?.roll_number) return;
    const reqDate = targetDate;
    try {
      // Check fast AsyncStorage CacheService first, then SQLite cache
      const fastCached = await CacheService.get<any>(`${CACHE_KEYS.MEAL_SETTINGS}_${reqDate}`);
      const cached = await getReservationCache(user.roll_number, reqDate);
      const payload = fastCached || cached?.payload_json;
      if (payload) {
        const incomingMeta = {
          settingsVersion: typeof payload.settingsVersion === "number" ? payload.settingsVersion : undefined,
          updatedAt: typeof payload.updatedAt === "string" ? payload.updatedAt : payload.settings?.updatedAt,
        };
        const currentMeta = appliedVersionMetaRef.current[reqDate];
        // Never let stale cache overwrite newer live data already in memory
        if (currentMeta && !isPayloadNewer(incomingMeta, currentMeta)) {
          return;
        }
        appliedVersionMetaRef.current[reqDate] = incomingMeta;
        if (payload.reservations) {
          setReservations(payload.reservations);
          setMealStatuses({
            breakfast: payload.reservations.breakfast ? "CONFIRMED" : "NOT_RESERVED",
            lunch: payload.reservations.lunch ? "CONFIRMED" : "NOT_RESERVED",
            snacks: payload.reservations.snacks ? "CONFIRMED" : "NOT_RESERVED",
            dinner: payload.reservations.dinner ? "CONFIRMED" : "NOT_RESERVED",
          });
        }
        if (payload.windows) {
          setWindows(payload.windows);
        }
        if (payload.windowDetails) {
          setWindowDetails(payload.windowDetails);
        } else if (payload.settings) {
          setWindowDetails(payload.settings);
        }
        setLastSyncTime(cached.updated_at || null);
      }

      // Check for pending offline operations for this date
      const pendingOps = await getPendingOperations();
      for (const op of pendingOps) {
        const p = typeof op.payload_json === "string" ? JSON.parse(op.payload_json) : op.payload_json;
        if (p.date === targetDate) {
          if (op.operation_type === "RESERVE_MEAL") {
            setMealStatuses(prev => ({
              ...prev,
              breakfast: p.breakfast ? "PENDING_SYNC" : prev.breakfast,
              lunch: p.lunch ? "PENDING_SYNC" : prev.lunch,
              snacks: p.snacks ? "PENDING_SYNC" : prev.snacks,
              dinner: p.dinner ? "PENDING_SYNC" : prev.dinner,
            }));
            setReservations(prev => ({
              ...prev,
              breakfast: p.breakfast !== undefined ? p.breakfast : prev.breakfast,
              lunch: p.lunch !== undefined ? p.lunch : prev.lunch,
              snacks: p.snacks !== undefined ? p.snacks : prev.snacks,
              dinner: p.dinner !== undefined ? p.dinner : prev.dinner,
            }));
          } else if (op.operation_type === "CANCEL_RESERVATION") {
            const meal = p.meal_type as "breakfast" | "lunch" | "snacks" | "dinner";
            if (meal) {
              setMealStatuses(prev => ({ ...prev, [meal]: "CANCELLATION_PENDING" }));
              setReservations(prev => ({ ...prev, [meal]: false }));
            }
          }
        }
      }
    } catch (e) {
      console.warn("Error loading cached reservations:", e);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      const currentToday = getTodayDateString();
      setTodayKey(prev => (prev !== currentToday ? currentToday : prev));
      const task = InteractionManager.runAfterInteractions(() => {
        // Load cached reservations first for instant render
        loadCachedReservations().catch(() => {});
        fetchReservations(Boolean(reservations));
      });
      return () => task.cancel();
    }, [activeTab, todayKey, devBypass, apiUrl])
  );

  useEffect(() => {
    // Background listeners only - initial fetch handled by useFocusEffect
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        const currentToday = getTodayDateString();
        setTodayKey(prev => (prev !== currentToday ? currentToday : prev));
        fetchReservations(true);
      }
    });

    const interval = setInterval(() => {
      fetchReservations(true);
    }, 30000);

    const onNetChange = () => {
      fetchReservations(true);
    };
    networkService.on("change", onNetChange);

    const onSyncChange = (state: SyncState) => {
      if (state.status === "SUCCESS") {
        setStatusMessage("Offline changes synchronized successfully.");
        fetchReservations(true);
        setTimeout(() => setStatusMessage(null), 4000);
      } else if (state.status === "ERROR") {
        if (state.lastError && (state.lastError.includes("cutoff") || state.lastError.includes("expired"))) {
          setStatusMessage("Reservation could not be confirmed because the reservation period has closed.");
        }
      }
    };
    offlineSyncService.on("stateChange", onSyncChange);

    return () => {
      appStateSub.remove();
      clearInterval(interval);
      networkService.off("change", onNetChange);
      offlineSyncService.off("stateChange", onSyncChange);
    };
  }, [activeTab, devBypass]);

  const handleToggle = async (meal: "breakfast" | "lunch" | "snacks" | "dinner") => {
    if (saving) return;
    safeHaptics.selection();
    const nextReservations = {
      ...reservations,
      [meal]: !reservations[meal],
    };
    setReservations(nextReservations);
    // Optimistically update status badge immediately on slide lock-in
    setMealStatuses(prev => ({
      ...prev,
      [meal]: nextReservations[meal] ? "CONFIRMED" : "NOT_RESERVED",
    }));
    setSaving(true);
    setSubmitStatus("submitting");

    const studentRoll = user?.roll_number || "UNKNOWN";
    const action = nextReservations[meal] ? `RESERVE_${meal.toUpperCase()}` : `CANCEL_${meal.toUpperCase()}`;
    const operationId = `${targetDate}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const idempotencyKey = `${studentRoll}:${action}:${operationId}`;
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline) {
      try {
        const pendingOps = await getPendingOperations();
        for (const op of pendingOps) {
          const p = typeof op.payload_json === "string" ? JSON.parse(op.payload_json) : op.payload_json;
          if (p.date === targetDate) {
            await deleteOperation(op.operation_id);
          }
        }
        const anyReserved = nextReservations.breakfast || nextReservations.lunch || nextReservations.snacks || nextReservations.dinner;
        if (anyReserved) {
          await addOperation({
            user_identifier: studentRoll,
            user_role: "student",
            operation_type: "RESERVE_MEAL",
            payload_json: {
              date: targetDate,
              breakfast: nextReservations.breakfast,
              lunch: nextReservations.lunch,
              snacks: nextReservations.snacks,
              dinner: nextReservations.dinner,
              roll_number: studentRoll,
            },
          });
          setMealStatuses(prev => ({
            ...prev,
            [meal]: nextReservations[meal] ? "PENDING_SYNC" : "NOT_RESERVED",
          }));
        } else {
          await addOperation({
            user_identifier: studentRoll,
            user_role: "student",
            operation_type: "CANCEL_RESERVATION",
            payload_json: {
              date: targetDate,
              roll_number: studentRoll,
            },
          });
          setMealStatuses(prev => ({
            ...prev,
            [meal]: "CANCELLATION_PENDING",
          }));
        }
        await offlineSyncService.updatePendingCount();
        safeHaptics.notificationSuccess();
        setSubmitStatus("success");
        setTimeout(() => setSubmitStatus("idle"), 2000);
      } catch (err: any) {
        setReservations(reservations);
        safeHaptics.notificationError();
        setSubmitStatus("error");
        triggerShake();
        setTimeout(() => setSubmitStatus("idle"), 2500);
        Alert.alert("Error", "Failed to save offline reservation");
      } finally {
        setSaving(false);
      }
      return;
    }

    try {
      await axios.post(
        `${apiUrl}/reservations`,
        {
          date: targetDate,
          breakfast: nextReservations.breakfast,
          lunch: nextReservations.lunch,
          snacks: nextReservations.snacks,
          dinner: nextReservations.dinner,
        },
        { headers: { "Idempotency-Key": idempotencyKey } }
      );

      if (nextReservations[meal]) {
        notificationService.onMealReserved(targetDate, meal);
      } else {
        notificationService.onMealReservationCancelled(targetDate, meal, { date: targetDate, ...windowDetails } as any);
      }

      setMealStatuses(prev => ({
        ...prev,
        [meal]: nextReservations[meal] ? "CONFIRMED" : "NOT_RESERVED",
      }));
      safeHaptics.notificationSuccess();
      setSubmitStatus("success");
      setTimeout(() => setSubmitStatus("idle"), 2000);
    } catch (err: any) {
      setReservations(reservations);
      safeHaptics.notificationError();
      setSubmitStatus("error");
      triggerShake();
      setTimeout(() => setSubmitStatus("idle"), 2500);
      const msg = err?.response?.data?.detail || "Failed to update reservation";
      Alert.alert("Reservation Update Failed", typeof msg === "string" ? msg : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    safeHaptics.impactLight();
    await fetchReservations(false);
    setRefreshing(false);
  };

  const handleSubmit = async () => {
    // QA read-only block removed per section 4
    if (saving || submitStatus === 'submitting') return;
    setSaving(true);
    setSubmitStatus('submitting');
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;

    if (isOffline) {
      try {
        const studentRoll = user?.roll_number || "UNKNOWN";

        const pendingOps = await getPendingOperations();
        for (const op of pendingOps) {
          const p = typeof op.payload_json === "string" ? JSON.parse(op.payload_json) : op.payload_json;
          if (p.date === targetDate) {
            await deleteOperation(op.operation_id);
          }
        }

        const anyReserved = reservations.breakfast || reservations.lunch || reservations.snacks || reservations.dinner;

        if (anyReserved) {
          await addOperation({
            user_identifier: studentRoll,
            user_role: "student",
            operation_type: "RESERVE_MEAL",
            payload_json: {
              date: targetDate,
              breakfast: reservations.breakfast,
              lunch: reservations.lunch,
              snacks: reservations.snacks,
              dinner: reservations.dinner,
              roll_number: studentRoll,
            },
          });

          setMealStatuses({
            breakfast: reservations.breakfast ? "PENDING_SYNC" : "NOT_RESERVED",
            lunch: reservations.lunch ? "PENDING_SYNC" : "NOT_RESERVED",
            snacks: reservations.snacks ? "PENDING_SYNC" : "NOT_RESERVED",
            dinner: reservations.dinner ? "PENDING_SYNC" : "NOT_RESERVED",
          });

          safeHaptics.notificationSuccess();
          setSubmitStatus('success');
          setTimeout(() => setSubmitStatus('idle'), 2500);
          Alert.alert(
            "Saved Offline",
            "Reservation saved offline. It will be synchronized when connection is restored."
          );
        } else {
          await addOperation({
            user_identifier: studentRoll,
            user_role: "student",
            operation_type: "CANCEL_RESERVATION",
            payload_json: {
              date: targetDate,
              roll_number: studentRoll,
            },
          });

          setMealStatuses({
            breakfast: "CANCELLATION_PENDING",
            lunch: "CANCELLATION_PENDING",
            snacks: "CANCELLATION_PENDING",
            dinner: "CANCELLATION_PENDING",
          });

          safeHaptics.notificationWarning();
          setSubmitStatus('success');
          setTimeout(() => setSubmitStatus('idle'), 2500);
          Alert.alert(
            "Cancellation Saved Offline",
            "Cancellation saved offline and will synchronize when connection returns."
          );
        }

        await offlineSyncService.updatePendingCount();
      } catch (err: any) {
        safeHaptics.notificationError();
        setSubmitStatus('error');
        triggerShake();
        setTimeout(() => setSubmitStatus('idle'), 3000);
        Alert.alert("Error", "Failed to save offline reservation");
      } finally {
        setSaving(false);
      }
      return;
    }

    try {
      const headers: Record<string, string> = {};


      const response = await axios.post(`${apiUrl}/reservations`, {
        date: targetDate,
        breakfast: reservations.breakfast,
        lunch: reservations.lunch,
        snacks: reservations.snacks,
        dinner: reservations.dinner
      }, { headers });

      (["breakfast", "lunch", "snacks", "dinner"] as const).forEach(m => {
        const mealKey = m;
        if (reservations[mealKey]) {
          notificationService.onMealReserved(targetDate, mealKey);
        } else {
          notificationService.onMealReservationCancelled(targetDate, mealKey, { date: targetDate, ...windowDetails } as any);
        }
      });
      safeHaptics.notificationSuccess();
      setSubmitStatus('success');
      setTimeout(() => setSubmitStatus('idle'), 2500);
      Alert.alert("Success", "Your reservations have been saved.");
      fetchReservations();
    } catch (err: any) {
      safeHaptics.notificationError();
      setSubmitStatus('error');
      triggerShake();
      setTimeout(() => setSubmitStatus('idle'), 3000);
      const errorMsg = err.response?.data?.error || "Failed to submit reservations.";
      Alert.alert("Reservation Denied", errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const getStatusText = (status: MealStatus, isOpen: boolean, isReserved: boolean) => {
    if (isReserved) return "Reserved";
    if (status === "PENDING_SYNC") return "Pending Sync";
    if (status === "CANCELLATION_PENDING") return "Cancelling...";
    if (status === "SYNC_FAILED") return "Sync Failed";
    return "Not Reserved";
  };

  const handlePickupTimeChange = React.useCallback(
    (meal: "breakfast" | "lunch" | "snacks" | "dinner", display: string) => {
      setPickupTimes(prev => ({ ...prev, [meal]: display }));
    },
    []
  );

  const handleFavoriteToggle = React.useCallback(
    (meal: "breakfast" | "lunch" | "snacks" | "dinner", next: boolean) => {
      setFavoriteMeals(prev => ({ ...prev, [meal]: next }));
    },
    []
  );

  const renderMealItem = (
    meal: "breakfast" | "lunch" | "snacks" | "dinner",
    title: string,
    hoursInfo: string
  ) => {
    const isReserved = reservations[meal];
    const isOpen = devBypass || windows[meal] || isOfflineMode;
    const currentStatus = mealStatuses[meal];
    const countdownText = getCutoffCountdown(meal, isOpen);

    return (
      <ReservationMealCard
        meal={meal}
        title={title}
        hoursInfo={hoursInfo}
        isReserved={isReserved}
        isOpen={isOpen}
        isOfflineMode={isOfflineMode}
        saving={saving}
        isDark={isDark}
        reducedMotion={reducedMotion}
        pickupTime={pickupTimes[meal]}
        targetDate={targetDate}
        isFavorite={!!favoriteMeals[meal]}
        statusText={getStatusText(currentStatus, isOpen, isReserved)}
        countdownText={countdownText}
        accentInk={accentInk}
        secondaryInk={secondaryInk}
        onToggle={handleToggle}
        onPickupTimeChange={handlePickupTimeChange}
        onFavoriteToggle={handleFavoriteToggle}
        onSliderDragChange={setIsDraggingSlider}
      />
    );
  };

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.container} edges={["top"]}>
    <ScrollView
      style={[styles.container, { backgroundColor: "transparent" }]}
      scrollEnabled={!isDraggingSlider}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 24) + 96,
        },
      ]}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      nestedScrollEnabled={true}
      decelerationRate="normal"
      removeClippedSubviews={true}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#E8531E"
          colors={["#E8531E"]}
        />
      }
    >

      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={[styles.backBtn, { minWidth: 48, minHeight: 48 }, isDark && { backgroundColor: "rgba(16, 14, 13, 0.72)", borderColor: "rgba(255, 255, 255, 0.14)" }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={[styles.backIcon, { color: accentInk }]}>‹</Text>
        </TouchableOpacity>

        <View style={[styles.topTitleCol, { marginLeft: 12 }]}>
          <Text
            style={[styles.topBarTitle, { color: accentInk }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="header"
          >
            Meal Reservation
          </Text>
        </View>

        <View style={styles.topRightActions}>
          <View style={styles.messBadge}>
            <Text style={[styles.messBadgeText, !isDark && { color: "#D94514" }]}>Saffron</Text>
          </View>
        </View>
      </View>

      {/* Offline Status Badge */}
      {isOfflineMode && (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineNoticeText}>
            📱 OFFLINE MODE • Showing cached reservations ({formatSyncTimestamp(lastSyncTime)})
          </Text>
        </View>
      )}

      {/* Sync Status Alert with Confirmation Motion */}
      {statusMessage && (
        <MotiView
          from={{ opacity: 0, scale: 0.94, translateY: -8 }}
          animate={{ opacity: 1, scale: 1, translateY: 0 }}
          transition={{ type: "spring", damping: 18 }}
        >
          <View style={styles.statusAlertCard}>
            <Text style={[styles.statusAlertText, { color: accentInk }]}>{statusMessage}</Text>
          </View>
        </MotiView>
      )}

      {/* 1. Floating Reservation Date Selector Hero Card */}
      <GlassCard style={styles.dateHeroCard}>
        {/* Today / Tomorrow Tab Selector (SDF LiquidSegmentedTabs) */}
        <LiquidSegmentedTabs
          tabs={[
            { key: "today", label: `Today (${getDateString("today")})` },
            { key: "tomorrow", label: `Tomorrow (${getDateString("tomorrow")})` },
          ]}
          activeKey={activeTab}
          onChange={(key) => {
            const tab = key as "today" | "tomorrow";
            const dateStr = getDateString(tab);
            activeTargetDateRef.current = dateStr;
            setActiveTab(tab);
          }}
          style={styles.tabsContainer}
          accessibilityLabel="Select Today or Tomorrow reservation date"
        />
      </GlassCard>

      {/* Loading state or Meal Cards List */}
      {loading && !refreshing ? (
        <View style={{ marginVertical: 10, width: "100%" }}>
          <SkeletonCard height={150} style={{ marginBottom: 14 }} />
          <SkeletonCard height={150} style={{ marginBottom: 14 }} />
          <SkeletonCard height={150} style={{ marginBottom: 14 }} />
        </View>
      ) : (
        <View style={styles.cardsList}>
          {renderMealItem(
            "breakfast",
            "Breakfast",
            windowDetails.breakfast?.closeTime || windowDetails.breakfast?.close_time
              ? `Closes previous day ${windowDetails.breakfast?.closeTime === "22:00" || windowDetails.breakfast?.close_time === "22:00" ? "10:00 PM" : formatWindowSchedule(windowDetails.breakfast, targetDate, "breakfast")} IST`
              : formatWindowSchedule(windowDetails.breakfast, targetDate, "breakfast")
          )}
          {renderMealItem(
            "lunch",
            "Lunch",
            windowDetails.lunch?.closeTime || windowDetails.lunch?.close_time
              ? `Closes same day ${windowDetails.lunch?.closeTime === "09:00" || windowDetails.lunch?.close_time === "09:00" ? "9:00 AM" : formatWindowSchedule(windowDetails.lunch, targetDate, "lunch")} IST`
              : formatWindowSchedule(windowDetails.lunch, targetDate, "lunch")
          )}
          {renderMealItem(
            "snacks",
            "Snacks",
            windowDetails.snacks?.closeTime || windowDetails.snacks?.close_time
              ? `Closes same day ${windowDetails.snacks?.closeTime === "15:00" || windowDetails.snacks?.close_time === "15:00" ? "3:00 PM" : formatWindowSchedule(windowDetails.snacks, targetDate, "snacks")} IST`
              : formatWindowSchedule(windowDetails.snacks, targetDate, "snacks")
          )}
          {renderMealItem(
            "dinner",
            "Dinner",
            windowDetails.dinner?.closeTime || windowDetails.dinner?.close_time
              ? `Closes same day ${windowDetails.dinner?.closeTime === "18:00" || windowDetails.dinner?.close_time === "18:00" ? "6:00 PM" : formatWindowSchedule(windowDetails.dinner, targetDate, "dinner")} IST`
              : formatWindowSchedule(windowDetails.dinner, targetDate, "dinner")
          )}
        </View>
      )}

    </ScrollView>
    </SafeAreaView>
    <GlassBottomNav role="student" activeRoute="Reservation" navigation={navigation} />
    </GlassBackground>
  );
};

const ReservationMealCard = React.memo<ReservationMealCardProps>(({
  meal,
  title,
  hoursInfo,
  isReserved,
  isOpen,
  isOfflineMode,
  saving,
  isDark,
  reducedMotion,
  pickupTime,
  targetDate,
  isFavorite,
  statusText,
  countdownText,
  accentInk,
  secondaryInk,
  onToggle,
  onPickupTimeChange,
  onFavoriteToggle,
  onSliderDragChange,
}) => {
  const config = meal === "breakfast"
    ? {
        cardBorder: "#E8531E",
        iconBg: "rgba(232, 83, 30, 0.12)",
        iconColor: "#E8531E",
        iconChar: "🍳",
        defaultTime: "08:00 AM",
      }
    : meal === "lunch"
      ? {
          cardBorder: "#E8531E",
          iconBg: "rgba(232, 83, 30, 0.12)",
          iconColor: "#E8531E",
          iconChar: "🍛",
          defaultTime: "01:00 PM",
        }
      : meal === "snacks"
        ? {
            cardBorder: "#B45309",
            iconBg: "rgba(180, 83, 9, 0.12)",
            iconColor: "#B45309",
            iconChar: "🥪",
            defaultTime: "04:30 PM",
          }
        : {
            cardBorder: "#22C55E",
            iconBg: "rgba(21, 128, 61, 0.12)",
            iconColor: "#22C55E",
            iconChar: "🍲",
            defaultTime: "08:00 PM",
          };

  const statusBadge = isReserved
    ? { label: "✓ RESERVED", bg: "rgba(21, 128, 61, 0.12)", border: "rgba(21, 128, 61, 0.32)", color: "#22C55E" }
    : isOpen
      ? { label: "OPEN", bg: "rgba(232, 83, 30, 0.12)", border: "rgba(232, 83, 30, 0.30)", color: "#E8531E" }
      : { label: "CLOSED", bg: "rgba(209, 59, 28, 0.12)", border: "rgba(209, 59, 28, 0.30)", color: "#F87171" };

  const delay = meal === "breakfast" ? 60 : meal === "lunch" ? 120 : meal === "snacks" ? 180 : 240;

  return (
      <MotiView
        from={reducedMotion ? undefined : { opacity: 0, translateY: 14, scale: 0.985 }}
        animate={{ opacity: 1, translateY: 0, scale: 1 }}
        transition={{ type: "timing", duration: reducedMotion ? 0 : 320, delay: reducedMotion ? 0 : delay }}
      >
        <GlassCard style={styles.mealCard}>

        {/* Meal Header */}
        <View style={styles.mealHeader}>
          <View style={styles.mealMeta}>
            <Text style={[styles.mealIconEmoji, { marginRight: 12 }]}>{config.iconChar}</Text>
            <View style={styles.mealTitleWrap}>
              <Text style={[styles.mealTitle, { color: accentInk }]}>{title}</Text>
              <Text style={[styles.mealHours, { color: secondaryInk }]}>{hoursInfo}</Text>
              {countdownText && (
                <View style={[styles.countdownBadge, !isOpen && styles.countdownBadgeClosed]}>
                  <Text style={[styles.countdownText, !isOpen && styles.countdownTextClosed]}>
                    ⏱️ {countdownText}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: "transparent", borderWidth: 0 }]}>
            <Text style={[styles.statusBadgeText, { color: statusBadge.color }]} numberOfLines={1}>
              {statusBadge.label}
            </Text>
          </View>
        </View>

        {/* Pickup Info Row (Frosted Porcelain Sub-Row) */}
        <View style={styles.pickupInfoRow}>
          <View style={styles.infoCol}>
            <Text style={[styles.infoLabel, { color: secondaryInk }]}>📍 Pickup:</Text>
            <Text style={[styles.infoValue, { color: accentInk }]}>{formatDisplayDate(targetDate)}</Text>
          </View>
          <View style={styles.pickupTimeChip}>
            <Text style={[styles.infoValue, { color: accentInk }]}>{pickupTime || config.defaultTime}</Text>
          </View>
        </View>

        <View style={styles.mealActionWrap}>
          {isReserved && (isOpen || isOfflineMode) ? (
            <SplitConfirmPill
              label={`Cancel ${title}`}
              cancelLabel="Keep"
              confirmLabel="Cancel"
              confirmedLabel="Cancelled"
              onConfirm={() => onToggle(meal)}
              disabled={saving}
            />
          ) : (
            <SlideToConfirmPill
              label={`Slide to Lock In ${title}`}
              confirmedLabel="Reservation submitted successfully"
              onConfirm={() => onToggle(meal)}
              disabled={saving || (!isOpen && !isOfflineMode)}
              resetOnConfirm
              onDragChange={onSliderDragChange}
            />
          )}
        </View>

      </GlassCard>
      </MotiView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  contentContainer: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 44 : 54,
    paddingBottom: 40,
    backgroundColor: "transparent",
  },

  // Top Bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    paddingHorizontal: 2,
    gap: 12,
  },
  topTitleCol: {
    flex: 1,
  },
  topEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  topEyebrowText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#A8A29E",
    textTransform: "uppercase",
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.44)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.25,
    borderTopColor: "rgba(255, 255, 255, 0.96)",
    borderLeftColor: "rgba(255, 255, 255, 0.96)",
    borderRightColor: "rgba(255, 255, 255, 0.42)",
    borderBottomColor: "rgba(255, 255, 255, 0.42)",
    overflow: "hidden",
  },
  backIcon: {
    fontFamily: "sans-serif",
    fontSize: 26,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    color: "#FFFFFF",
    fontWeight: "500",
  },
  topBarTitle: {
    fontFamily: "sans-serif",
    fontSize: 28,
    lineHeight: 34,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  topNeonDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8531E",
  },
  messBadge: {
    backgroundColor: "rgba(252, 213, 190, 0.72)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
  },
  messBadgeText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },

  // Date Hero Card
  dateHeroCard: {
    borderRadius: 32,
    padding: 20,
    marginBottom: 18,
    gap: 14,
  },
  dateSectionTitle: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#A8A29E",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },

  // Target Date Card
  targetDateCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 24,
    padding: 12,
    minHeight: 68,
  },
  targetDateLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  calendarIconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: "rgba(252, 213, 190, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
  },
  calendarIconText: {
    fontFamily: "sans-serif",
    fontSize: 20,
  },
  targetDateTextWrap: {},
  targetDateSubLabel: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#A8A29E",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  targetDateValue: {
    fontFamily: "sans-serif",
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
    fontVariant: ["tabular-nums"],
  },
  chevronBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.10)",
  },
  chevronText: {
    fontFamily: "sans-serif",
    fontSize: 16,
    color: "#A8A29E",
    fontWeight: "700",
  },

  // Tab Selector
  tabsContainer: {
    marginBottom: 0,
  },

  // Meal Cards List
  cardsList: {
    width: "100%",
    gap: 16,
  },
  mealCard: {
    borderRadius: 26,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  mealActionWrap: {
    marginTop: 16,
    marginBottom: 14,
    justifyContent: "center",
    alignItems: "stretch",
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 44,
    marginBottom: 14,
  },
  mealMeta: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  mealIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
  },
  mealIconEmoji: {
    fontFamily: "sans-serif",
    fontSize: 20,
  },
  mealTitleWrap: {
    flex: 1,
    justifyContent: "center",
  },
  mealTitle: {
    fontFamily: "sans-serif",
    fontSize: 17,
    lineHeight: 22,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#FFFFFF",
  },
  mealHours: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#A8A29E",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  statusBadge: {
    paddingHorizontal: 12,
    minWidth: 64,
    flexShrink: 0,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  // Pickup Info Row
  pickupInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    borderRadius: 0,
    borderWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    marginBottom: 12,
  },
  pickupTimeChip: {
    backgroundColor: "transparent",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 0,
    shadowColor: "#A8A29E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  infoCol: {
    flexDirection: "row",
    alignItems: "center",
  },
  infoLabel: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#A8A29E",
    marginRight: 4,
  },
  infoValue: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },

  // Bottom Actions Row
  bottomActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.10)",
    paddingTop: 8,
    minHeight: 48,
  },
  reserveLabelText: {
    fontFamily: "sans-serif",
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    marginRight: 8,
  },
  timeSelectorWrap: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  timePrefixIcon: {
    fontFamily: "sans-serif",
    fontSize: 11,
    color: "#A8A29E",
    marginRight: 6,
  },
  timePickerContainer: {
    marginVertical: 0,
    paddingHorizontal: 0,
  },
  switchContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginLeft: 12,
    minHeight: 48,
  },
  statusSlantedText: {
    fontFamily: "sans-serif",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontStyle: "italic",
    color: "#A8A29E",
    marginRight: 8,
  },
  statusSlantedReserved: {
    fontFamily: "sans-serif",
    color: "#22C55E",
    fontWeight: "700",
  },

  // Notice & Alerts
  offlineNotice: {
    backgroundColor: "rgba(209, 59, 28, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(209, 59, 28, 0.28)",
    borderRadius: 14,
    padding: 10,
    marginBottom: 14,
    alignItems: "center",
  },
  offlineNoticeText: {
    fontFamily: "sans-serif",
    color: "#F87171",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  statusAlertCard: {
    backgroundColor: "rgba(232, 83, 30, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.30)",
    borderRadius: 14,
    padding: 10,
    marginBottom: 14,
    alignItems: "center",
  },
  statusAlertText: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },

  // Counts Card
  qaNoticeCard: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  qaNoticeHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  qaNoticeLockEmoji: {
    fontSize: 14,
    marginRight: 6,
  },
  qaNoticeTitle: {
    fontFamily: "sans-serif",
    fontSize: 12,
    fontWeight: "800",
    color: "#F59E0B",
    letterSpacing: 0.5,
  },
  qaNoticeDesc: {
    fontFamily: "sans-serif",
    fontSize: 12,
    color: "#FCD34D",
    lineHeight: 18,
  },
  submitButtonQaDisabled: {
    backgroundColor: "rgba(100, 116, 139, 0.3)",
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderWidth: 1,
  },
  submitButtonTextQa: {
    fontFamily: "sans-serif",
    fontSize: 14,
    fontWeight: "700",
    color: "#94A3B8",
    textAlign: "center",
  },
  countsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  cachedBadge: {
    backgroundColor: "rgba(180, 83, 9, 0.12)",
    borderColor: "rgba(180, 83, 9, 0.30)",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
  },
  cachedBadgeText: {
    color: "#B45309",
    fontSize: 10,
    fontWeight: "700",
  },
  countsCard: {
    backgroundColor: "transparent",
    borderRadius: 24,
    padding: 16,
    marginTop: 20,
  },
  countsTitle: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 12,
  },
  countsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  countItem: {
    alignItems: "center",
  },
  countNumber: {
    fontFamily: "sans-serif",
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  countLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    color: "#A8A29E",
    marginTop: 2,
  },

  // Submit CTA Button (Obsidian #242426)
  submitButton: {
    ...smartMessGlassTheme.buttonPrimary,
    borderRadius: 9999,
    minHeight: 56,
    marginTop: 20,
    marginBottom: 30,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  countdownBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(232, 83, 30, 0.10)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.25)',
    paddingHorizontal: 7,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  countdownBadgeClosed: {
    backgroundColor: 'rgba(209, 59, 28, 0.10)',
    borderColor: 'rgba(209, 59, 28, 0.25)',
  },
  countdownText: {
    fontFamily: 'sans-serif',
    fontSize: 10,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: '700',
    color: '#E8531E',
    fontVariant: ["tabular-nums"],
  },
  countdownTextClosed: {
    color: '#F87171',
  },
  submitButtonSuccess: {
    backgroundColor: '#22C55E',
    shadowColor: '#22C55E',
  },
  submitButtonError: {
    backgroundColor: '#F87171',
    shadowColor: '#F87171',
  },
  submitButtonText: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});

export default ReservationScreen;
