import { GlassCard } from "../components/GlassCard";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { GoldButton } from "../components/GoldButton";
import { DynamicLiveStatusPill, LiquidSegmentedTabs } from "../components/liquid";
import { parseMealCount } from "../utils/countUtils";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  InteractionManager,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useSocket } from "../context/SocketContext";
import axios from "axios";
import CacheService from "../services/CacheService";

interface ScanUpdate {
  student_name: string;
  roll_number: string;
  department: string;
  hostel_block: string;
  meal_type: string;
  entry_time: string;
  date: string;
}

interface Props {
  navigation?: any;
}

// Fingerprint / NFC Scanner Graphic
const FingerprintGraphic = () => (
  <View style={styles.radarOuterRing}>
    <View style={styles.radarMidRing}>
      <View style={styles.fingerprintBox}>
        <View style={styles.fingerprintRidge1} />
        <View style={styles.fingerprintRidge2} />
        <View style={styles.fingerprintRidge3} />
        <View style={styles.fingerprintCore} />
      </View>
    </View>
  </View>
);

const NfcAttendanceDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const darkGlassPill = isDark
    ? { backgroundColor: "rgba(16, 14, 13, 0.78)", borderColor: "rgba(255, 255, 255, 0.16)", borderWidth: 1 }
    : undefined;
  const darkHeading = isDark ? { color: "#FF9E57" } : undefined;
  const darkText = isDark ? { color: "#FFFFFF" } : undefined;
  const darkSubtext = isDark ? { color: "#E7E5E4" } : undefined;
  const { socket } = useSocket();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [recentScans, setRecentScans] = useState<ScanUpdate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [streamActive, setStreamActive] = useState(true);
  const [selectedMeal, setSelectedMeal] = useState<"breakfast" | "lunch" | "snacks" | "dinner">("breakfast");

  const fetchStats = async (silent = false) => {
    try {
      if (!silent && !stats) setLoading(true);
      setError(null);
      const res = await axios.get(`${apiUrl}/nfc/attendance/today`);
      setStats(res.data);
      CacheService.set("NFC_STATS_CACHE", res.data).catch(() => {});
    } catch (err: any) {
      console.error("Error fetching today attendance stats:", err);
      if (!stats) {
        setError("Unable to load live NFC statistics from server.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      (async () => {
        try {
          const cached = await CacheService.get("NFC_STATS_CACHE");
          if (cached) {
            setStats(cached);
            setLoading(false);
            fetchStats(true);
            return;
          }
        } catch (_) {}
        fetchStats(false);
      })();
    });

    if (socket && streamActive) {
      socket.on("nfc:attendance_update", (data: ScanUpdate) => {
        setRecentScans((prev) => [data, ...prev].slice(0, 15));
        fetchStats(); // Update aggregated metrics instantly
      });
    }

    return () => {
      task.cancel();
      if (socket) {
        socket.off("nfc:attendance_update");
      }
    };
  }, [socket, streamActive]);

  if (loading) {
    return (
      <GlassBackground style={styles.container}>
        <SafeAreaView style={styles.loadingContainer} edges={["top", "left", "right"]}>
          <ActivityIndicator size="large" color={smartMessGlassTheme.colors.warmOrange} />
          <Text style={styles.loadingText}>Connecting to NFC reader stream...</Text>
        </SafeAreaView>
      </GlassBackground>
    );
  }

  const totalStudentsCount = parseMealCount(stats?.total_students);
  const totalReservedCount = parseMealCount(stats?.[`${selectedMeal}_reserved`], stats?.total_reserved);
  const actualAttendanceCount = parseMealCount(stats?.[`${selectedMeal}_attended`], stats?.actual_attendance);
  const notAttendedCount = parseMealCount(stats?.[`${selectedMeal}_absent`], stats?.not_attended);
  const attendanceRate = parseMealCount(stats?.attendance_percentage, 0) ?? 0;

  const totalStudents = totalStudentsCount !== null ? String(totalStudentsCount) : loading ? "..." : "—";
  const totalReserved = totalReservedCount !== null ? String(totalReservedCount) : loading ? "..." : "—";
  const actualAttendance = actualAttendanceCount !== null ? String(actualAttendanceCount) : loading ? "..." : "—";
  const notAttended = notAttendedCount !== null ? String(notAttendedCount) : loading ? "..." : "—";
  const mealTitle = selectedMeal.charAt(0).toUpperCase() + selectedMeal.slice(1);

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
    >
      {/* Top Nav Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={[styles.navCircleBtn, darkGlassPill]}
          onPress={() => navigation?.goBack?.()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back to Supervisor Dashboard"
        >
          <Text style={[styles.navArrowText, darkText]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.navTitleRow}>
          <Text style={[styles.navTitleText, darkText]} accessibilityRole="header">NFC Live</Text>
        </View>

        <TouchableOpacity
          style={[styles.navCircleBtn, darkGlassPill]}
          onPress={() => fetchStats()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Refresh NFC attendance statistics"
        >
          <Text style={[styles.navDotsText, darkText]}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* 1. Floating Hero Monitor Card */}
      <GlassCard strong style={styles.heroCard}>
        <View style={styles.headerTagRow}>
          <View style={styles.badgePill}>
            <View style={styles.greenDutyDot} />
            <Text style={styles.badgeText}>SUPERVISOR LIVE MONITOR</Text>
          </View>
          <View style={[styles.gatePill, darkGlassPill]}>
            <Text style={styles.gateText}>Today • Gate #1</Text>
          </View>
        </View>

        <Text style={[styles.mainTitlePrimary, darkHeading]}>NFC Live Attendance Dashboard</Text>
        <Text style={[styles.mainSubTitle, darkSubtext]}>
          Real-time student mess entry status and verification monitoring feed.
        </Text>
      </GlassCard>

      {/* 2. All 4 Meal Windows Selector Track */}
      <LiquidSegmentedTabs
        tabs={[
          { key: "breakfast", label: "Breakfast" },
          { key: "lunch", label: "Lunch" },
          { key: "snacks", label: "Snacks" },
          { key: "dinner", label: "Dinner" },
        ]}
        activeKey={selectedMeal}
        onChange={(key) => setSelectedMeal(key as "breakfast" | "lunch" | "snacks" | "dinner")}
        accessibilityLabel="Active meal window"
        style={styles.mealTabs}
      />

      {/* Explicit Error State Banner */}
      {error && !stats && (
        <GlassCard style={styles.errorBannerCard}>
          <Text style={styles.errorBannerText}>
            ⚠️ {error}
          </Text>
          <GoldButton
            title="Retry Connection"
            onPress={() => fetchStats(false)}
            variant="primary"
            style={{ minHeight: 48 }}
          />
        </GlassCard>
      )}

      {/* 3. Floating Metric Glass Cards (4 Detached Cards) */}
      <View style={styles.metricsStack}>
        {/* Card 1: Total Hostel Students */}
        <GlassCard style={styles.metricCard}>
          <View
            style={styles.summaryStatRow}
            accessibilityRole="text"
            accessibilityLabel={`Total Hostel Students: ${totalStudents} Registered`}
          >
            <View style={styles.statLeft}>
              <Text style={[styles.statLabel, darkHeading]}>TOTAL HOSTEL STUDENTS</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statNumber, darkText]}>{totalStudents}</Text>
                <Text style={[styles.statSuffix, { color: "#6A6663" }]}> Registered</Text>
              </View>
            </View>
            <View style={styles.statIconBox}>
              <Text style={styles.statEmoji}>👥</Text>
            </View>
          </View>
        </GlassCard>

        {/* Card 2: Meal Reservations */}
        <GlassCard style={styles.metricCard}>
          <View
            style={styles.summaryStatRow}
            accessibilityRole="text"
            accessibilityLabel={`Meal Reservations: ${totalReserved} Booked for ${mealTitle}`}
          >
            <View style={styles.statLeft}>
              <Text style={[styles.statLabel, darkHeading]}>MEAL RESERVATIONS</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statNumber, { color: smartMessGlassTheme.colors.warmOrange }]}>{totalReserved}</Text>
                <Text style={[styles.statSuffix, { color: "#6A6663" }]}> Booked for {mealTitle}</Text>
              </View>
            </View>
            <View style={styles.statIconBox}>
              <Text style={styles.statEmoji}>📖</Text>
            </View>
          </View>
        </GlassCard>

        {/* Card 3: Actual Attended */}
        <GlassCard style={styles.metricCard}>
          <View
            style={styles.summaryStatRow}
            accessibilityRole="text"
            accessibilityLabel={`Actual Attended: ${actualAttendance} Verified entry`}
          >
            <View style={styles.statLeft}>
              <Text style={[styles.statLabel, { color: "#15803D" }]}>ACTUAL ATTENDED</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statNumber, { color: "#15803D" }]}>{actualAttendance}</Text>
                <Text style={[styles.statSuffix, { color: "#6A6663" }]}> Verified entry</Text>
              </View>
            </View>
            <View style={styles.statIconBox}>
              <Text style={[styles.statEmoji, { color: "#15803D" }]}>✓</Text>
            </View>
          </View>
        </GlassCard>

        {/* Card 4: Not Attended (Absent) */}
        <GlassCard style={styles.metricCard}>
          <View
            style={styles.summaryStatRow}
            accessibilityRole="text"
            accessibilityLabel={`Not Attended (Absent): ${notAttended} No check-in`}
          >
            <View style={styles.statLeft}>
              <Text style={[styles.statLabel, { color: "#D13B1C" }]}>NOT ATTENDED (ABSENT)</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statNumber, { color: "#D13B1C" }]}>{notAttended}</Text>
                <Text style={[styles.statSuffix, { color: "#6A6663" }]}> No check-in</Text>
              </View>
            </View>
            <View style={styles.statIconBox}>
              <Text style={[styles.statEmoji, { color: "#D13B1C" }]}>⊗</Text>
            </View>
          </View>
        </GlassCard>
      </View>

      {/* 4. Floating Today's Attendance Rate Card */}
      <GlassCard style={styles.pctCard}>
        <Text style={styles.pctLabel}>TODAY'S ATTENDANCE RATE</Text>

        <View
          style={styles.pctCircleOuter}
          accessibilityRole="text"
          accessibilityLabel={`${attendanceRate} percent attendance rate`}
        >
          <Text style={[styles.pctValue, darkText]}>{attendanceRate}%</Text>
          <Text style={styles.pctRateTag}>RATE</Text>
        </View>

        <Text style={styles.pctSub}>Of students who reserved a meal today</Text>
      </GlassCard>

      {/* 5. Floating Live Mess Entrance Scanning Feed */}
      <GlassCard style={styles.feedCard}>
        <View style={styles.feedHeader}>
          <View style={styles.feedHeaderLeft}>
            <View style={styles.lightningBox}>
              <Text style={styles.lightningEmoji}>⚡</Text>
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.feedTitleMain, darkHeading]}>Live Mess Entrance Scanning Feed</Text>
            </View>
          </View>
          {!streamActive && (
            <View style={[styles.syncedPill, darkGlassPill]}>
              <View style={styles.greenDutyDot} />
              <Text style={styles.syncedText}>Paused</Text>
            </View>
          )}
        </View>

        <DynamicLiveStatusPill
          label={streamActive ? "NFC Stream Live" : "Stream Paused"}
          timerText={`${recentScans.length} scans`}
          active={streamActive}
          onEnd={() => setStreamActive((prev) => !prev)}
          endAccessibilityLabel={streamActive ? "Pause live NFC scan stream" : "Resume live NFC scan stream"}
          style={{ marginBottom: 14 }}
        />

        {/* Live Terminal / Reader Box */}
        <View style={styles.terminalContainer}>
          <FingerprintGraphic />

          <Text style={styles.waitingText}>
            Waiting for student NFC card taps at the gate...
          </Text>

          {/* Activity Bar */}
          <View style={styles.activityBarTrack}>
            <View style={styles.activityBarNeon} />
          </View>

          <Text style={styles.terminalSubText}>
            NFC READER: TERMINAL A1 ONLINE
          </Text>
        </View>

        {/* Recent Live Scans Feed List (if any) or Hardware-Ready Standby */}
        {recentScans.length > 0 ? (
          <View style={styles.scansList}>
            <Text style={styles.recentScansHeader}>RECENT CARD DETECTIONS</Text>
            {recentScans.map((scan, idx) => (
              <View key={idx} style={styles.feedRow}>
                <View style={styles.feedRowLeft}>
                  <Text style={[styles.studentName, darkText]}>{scan.student_name}</Text>
                  <Text style={styles.studentMeta}>
                    {scan.roll_number} • {scan.department} • {scan.hostel_block}
                  </Text>
                </View>
                <View style={styles.feedRowRight}>
                  <Text style={styles.entryTime}>{scan.entry_time}</Text>
                  <View style={styles.mealTag}>
                    <Text style={styles.mealTagText}>{scan.meal_type?.toUpperCase()}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View
            style={[styles.standbyBanner, darkGlassPill]}
            accessibilityRole="text"
            accessibilityLabel="NFC Reader Standby — Ready for Hardware. Manual and QR attendance remain active. Connect an ESP32 and RC522 reader to stream live card taps."
          >
            <Text style={[styles.standbyTitle, darkHeading]}>NFC Reader Standby — Ready for Hardware</Text>
            <Text style={styles.standbyNote}>
              Manual &amp; QR attendance remain active. Connect an ESP32 + RC522 reader to stream live card taps.
            </Text>
          </View>
        )}
      </GlassCard>

      <View style={{ height: 40 }} />
    </ScrollView>
    <GlassBottomNav role="supervisor" activeRoute="NfcAttendanceDashboard" navigation={navigation} />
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

  // Hero Monitor Card
  heroCard: {
    padding: 20,
    marginBottom: 16,
  },
  headerTagRow: {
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
  },
  greenDutyDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#15803D",
    marginRight: 6,
  },
  badgeText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  gatePill: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  gateText: {
    fontFamily: "sans-serif",
    color: "#524E4B",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  mainTitlePrimary: {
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
  mealTabs: {
    marginBottom: 16,
  },
  errorBannerCard: {
    padding: 16,
    marginBottom: 16,
    borderColor: "rgba(209, 59, 28, 0.30)",
    backgroundColor: "rgba(209, 59, 28, 0.10)",
  },
  errorBannerText: {
    color: "#D13B1C",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
  },

  // Detached Metric Cards
  metricsStack: {
    gap: 12,
    marginBottom: 18,
  },
  metricCard: {
    padding: 16,
  },
  summaryStatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  statLeft: {
    flex: 1,
  },
  statLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  statValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  statNumber: {
    fontFamily: "sans-serif",
    fontSize: 28,
    lineHeight: 34,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
    fontVariant: ["tabular-nums"],
  },
  statSuffix: {
    fontFamily: "sans-serif",
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "500",
  },
  statIconBox: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  statEmoji: {
    fontFamily: "sans-serif",
    fontSize: 20,
    fontWeight: "800",
  },

  // Percentage Card
  pctCard: {
    padding: 18,
    alignItems: "center",
    marginBottom: 18,
  },
  pctLabel: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#6A6663",
    letterSpacing: 0.6,
    marginBottom: 20,
  },
  pctCircleOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    borderColor: "rgba(232, 83, 30, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(14, 14, 14, 0.78)",
  },
  pctValue: {
    fontFamily: "sans-serif",
    fontSize: 34,
    lineHeight: 40,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "900",
    color: "#1A1918",
    fontVariant: ["tabular-nums"],
  },
  pctRateTag: {
    fontFamily: "sans-serif",
    fontSize: 10,
    fontWeight: "800",
    color: "#6A6663",
    letterSpacing: 0.8,
    marginTop: 2,
  },
  pctSub: {
    fontFamily: "sans-serif",
    fontSize: 12,
    color: "#6A6663",
    marginTop: 18,
  },

  // Live Mess Entrance Scanning Feed
  feedCard: {
    padding: 18,
    marginBottom: 20,
  },
  feedHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  feedHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  lightningBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  lightningEmoji: {
    fontFamily: "sans-serif",
    fontSize: 16,
  },
  feedTitleMain: {
    fontFamily: "sans-serif",
    fontSize: 15,
    fontWeight: "800",
    color: "#1A1918",
    lineHeight: 20,
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  syncedText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 11,
    fontWeight: "700",
  },

  // Terminal Container
  terminalContainer: {
    backgroundColor: "transparent",
    borderRadius: 0,
    paddingVertical: 14,
    paddingHorizontal: 0,
    borderWidth: 0,
    alignItems: "center",
  },

  // Radar & Fingerprint
  radarOuterRing: {
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.20)",
    alignItems: "center",
    justifyContent: "center",
  },
  radarMidRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 1.5,
    borderColor: "rgba(232, 83, 30, 0.36)",
    alignItems: "center",
    justifyContent: "center",
  },
  fingerprintBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  fingerprintRidge1: {
    width: 34,
    height: 38,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: "#E8531E",
    borderBottomWidth: 0,
    position: "absolute",
    top: 10,
  },
  fingerprintRidge2: {
    width: 24,
    height: 28,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E8531E",
    borderBottomWidth: 0,
    position: "absolute",
    top: 15,
  },
  fingerprintRidge3: {
    width: 14,
    height: 18,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#E8531E",
    borderBottomWidth: 0,
    position: "absolute",
    top: 20,
  },
  fingerprintCore: {
    width: 4,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#E8531E",
    position: "absolute",
    top: 26,
  },
  waitingText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 12,
    textAlign: "center",
    marginTop: 18,
    marginBottom: 16,
    lineHeight: 18,
  },
  activityBarTrack: {
    width: 160,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(26, 25, 24, 0.10)",
    overflow: "hidden",
    marginBottom: 12,
  },
  activityBarNeon: {
    width: 64,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E8531E",
  },
  terminalSubText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },

  // Scans List
  scansList: {
    marginTop: 16,
  },
  standbyBanner: {
    marginTop: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  standbyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1A1918",
    marginBottom: 4,
  },
  standbyNote: {
    fontSize: 12,
    lineHeight: 18,
    color: "#6A6663",
  },
  recentScansHeader: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#6A6663",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  feedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
  },
  feedRowLeft: {
    flex: 1,
  },
  studentName: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },
  studentMeta: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    marginTop: 2,
  },
  feedRowRight: {
    alignItems: "flex-end",
  },
  entryTime: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  mealTag: {
    backgroundColor: "transparent",
    paddingHorizontal: 8,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    marginTop: 4,
  },
  mealTagText: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 9,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },
});

export default NfcAttendanceDashboardScreen;
