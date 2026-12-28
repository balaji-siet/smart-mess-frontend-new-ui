import { GlassCard } from "../components/GlassCard";
import { LiquidCopyPill, SlideToConfirmPill } from "../components/liquid";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Alert,
  TouchableOpacity,
  Platform
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import axios from "axios";
import CacheService from "../services/CacheService";
import { safeHaptics } from "../utils/haptics";
import { SkeletonCard } from "../components/SkeletonCard";
import { useSafeScreenCaptureGuard } from "../utils/useSafeScreenCaptureGuard";

interface Props {
  navigation?: any;
}

// Shield & Badge Graphic for Awaiting Student Query
const AwaitingShieldGraphic = () => (
  <View style={styles.shieldOuter}>
    <View style={styles.shieldRing1}>
      <View style={styles.shieldRing2}>
        <View style={styles.shieldCenterBox}>
          <Text style={styles.shieldIconEmoji}>🪪</Text>
        </View>
      </View>
    </View>
  </View>
);

const AttendanceScreen: React.FC<Props> = ({ navigation }) => {
  useSafeScreenCaptureGuard("attendance-screen");
  const { apiUrl, user, isSupervisor } = useAuth();
  const { isDark, colors } = useTheme();
  const accentInk = isDark ? "#FF9E57" : "#D94514";
  const secondaryInk = isDark ? "#E7E5E4" : "#5C5855";
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [searchRoll, setSearchRoll] = useState("");
  const [searchedRoll, setSearchedRoll] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    safeHaptics.impactLight();
    await fetchAttendance();
    setRefreshing(false);
  };

  const fetchAttendance = async (roll?: string, silent = false) => {
    const targetRoll = roll || searchRoll;
    if (isSupervisor && !targetRoll.trim()) {
      Alert.alert("Validation Error", "Please enter a student Roll Number.");
      return;
    }

    try {
      if (!silent && !data) setLoading(true);
      let url = `${apiUrl}/nfc/attendance/me`;
      if (isSupervisor) {
        url = `${apiUrl}/nfc/attendance/student/${targetRoll.trim().toUpperCase()}`;
      }
      const res = await axios.get(url);
      setData(res.data);
      if (!isSupervisor) {
        CacheService.set("ATTENDANCE_ME_CACHE", res.data).catch(() => {});
      }
      if (isSupervisor) {
        setSearchedRoll(targetRoll.trim().toUpperCase());
      }
    } catch (err: any) {
      console.error("Error fetching student attendance:", err);
      if (!silent) {
        Alert.alert("Search Error", err.response?.data?.error || "Failed to fetch student attendance.");
      }
      if (!data) setData(null);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSupervisor) {
      (async () => {
        try {
          const cached = await CacheService.get("ATTENDANCE_ME_CACHE");
          if (cached) {
            setData(cached);
            fetchAttendance(undefined, true);
            return;
          }
        } catch (_) {}
        fetchAttendance(undefined, false);
      })();
    }
  }, [user, isSupervisor]);

  if (loading && !refreshing) {
    return (
      <GlassBackground style={styles.container}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.contentContainer,
            { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom + 24, 40) },
          ]}
          removeClippedSubviews={true}
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
          nestedScrollEnabled={true}
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          <SkeletonCard height={80} style={{ marginBottom: 16 }} />
          <SkeletonCard height={140} style={{ marginBottom: 16 }} />
          <SkeletonCard height={260} style={{ marginBottom: 16 }} />
        </ScrollView>
      </GlassBackground>
    );
  }

  const history = data?.history || [];
  const rawPct = data?.attendance_percentage;
  const pct = typeof rawPct === "number" && Number.isFinite(rawPct) && rawPct >= 0 ? Math.floor(rawPct) : 0;

  const todayIso = new Date().toISOString().split("T")[0];
  const getMealAttendanceStatus = (mealKey: "breakfast" | "lunch" | "snacks" | "dinner"): "Present" | "Absent" => {
    const direct = data?.meals?.[mealKey] ?? data?.today_meals?.[mealKey];
    if (typeof direct === "boolean") return direct ? "Present" : "Absent";
    if (typeof direct === "string") {
      return direct.toLowerCase() === "present" || direct.toLowerCase() === "tapped" ? "Present" : "Absent";
    }
    const match = history.find(
      (h: any) =>
        (h.meal_type || "").toLowerCase() === mealKey &&
        (!h.date || String(h.date).startsWith(todayIso))
    );
    if (match) {
      return String(match.status || "").toLowerCase() === "present" ? "Present" : "Absent";
    }
    if (data?.today_status === "Present" && (data?.meal_type || "").toLowerCase() === mealKey) {
      return "Present";
    }
    return "Absent";
  };

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.container} edges={["top"]}>
    <ScrollView
      style={[styles.container, { backgroundColor: "transparent" }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingTop: 12, paddingBottom: Math.max(insets.bottom, 24) + 96 },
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
          tintColor="#E8531E"
          colors={["#E8531E"]}
        />
      }
    >
      {/* Top Nav Bar */}
      <View style={styles.navBar}>
        <View style={styles.navTitleCol}>
          <Text style={[styles.navTitleText, { color: accentInk }]} accessibilityRole="header">Mess Attendance</Text>
        </View>

        <View style={styles.navRightWrap}>
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              isDark && {
                backgroundColor: "rgba(16, 14, 13, 0.78)",
                borderColor: "rgba(255, 255, 255, 0.16)",
                borderTopColor: "rgba(255, 255, 255, 0.16)",
                borderLeftColor: "rgba(255, 255, 255, 0.16)",
                borderRightColor: "rgba(255, 255, 255, 0.16)",
                borderBottomColor: "rgba(255, 255, 255, 0.16)",
              },
            ]}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navArrowText, { color: accentInk }]}>‹</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              isDark && {
                backgroundColor: "rgba(16, 14, 13, 0.78)",
                borderColor: "rgba(255, 255, 255, 0.16)",
                borderTopColor: "rgba(255, 255, 255, 0.16)",
                borderLeftColor: "rgba(255, 255, 255, 0.16)",
                borderRightColor: "rgba(255, 255, 255, 0.16)",
                borderBottomColor: "rgba(255, 255, 255, 0.16)",
              },
            ]}
            onPress={() => fetchAttendance()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Refresh attendance"
          >
            <Text style={[styles.navDotsText, { color: accentInk }]}>↻</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Top Header Hero Card */}
      <GlassCard style={styles.headerCard}>
        <View style={styles.headerSection}>
          <View style={styles.headerLeftIconBox}>
            <Text style={styles.lightningEmoji}>⚡</Text>
          </View>

          <View style={styles.headerContent}>
            <View style={styles.headerTopRow}>
              <Text style={[styles.headerTitleText, { color: accentInk }]}>NFC Mess Attendance</Text>
              <View style={styles.readyBadge}>
                <View style={styles.greenReadyDot} />
                <Text style={styles.readyBadgeText}>Ready</Text>
              </View>
            </View>
            <Text style={[styles.headerSubtitleText, { color: secondaryInk }]}>
              {isSupervisor
                ? "Attendance status and meal history of hostel students."
                : "Tap your NFC-enabled ID card at the entrance to verify entry."}
            </Text>
          </View>
        </View>
      </GlassCard>

      {/* Supervisor Search Bar */}
      {isSupervisor && (
        <GlassCard style={styles.searchCard}>
          <View style={styles.searchHeaderRow}>
            <View style={styles.searchHeaderLeft}>
              <Text style={styles.searchIcon}>🔍</Text>
              <View>
                <Text style={styles.searchLabel}>STUDENT</Text>
                <Text style={styles.searchLabel}>LOOKUP</Text>
              </View>
            </View>
            <Text style={styles.searchQueryNote}>Roll No. Query</Text>
          </View>

          <View style={styles.searchRow}>
            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor: isDark ? "#F26A21" : "#FFFFFF",
                  borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.12)",
                },
              ]}
            >
              <Text style={styles.idCardPrefixIcon}>🪪</Text>
              <TextInput
                style={[styles.searchInput, { color: isDark ? "#000000" : "#1A1918" }]}
                placeholder="e.g. RA1001"
                placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                value={searchRoll}
                onChangeText={setSearchRoll}
                autoCapitalize="characters"
                returnKeyType="search"
                onSubmitEditing={() => fetchAttendance()}
                accessibilityLabel="Student Roll Number"
              />
            </View>

            <TouchableOpacity
              style={styles.searchBtn}
              onPress={() => fetchAttendance()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Search student attendance"
            >
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>
      )}

      {/* Empty State / Awaiting Student Query Card */}
      {isSupervisor && !data && (
        <GlassCard style={styles.awaitingCard}>
          <AwaitingShieldGraphic />

          <Text style={[styles.awaitingTitle, { color: accentInk }]}>Awaiting Student Query</Text>
          <Text style={[styles.awaitingSubText, { color: secondaryInk }]}>
            No student record selected. Enter a valid student roll number in the search bar above to view their details.
          </Text>

          <View style={styles.readerActiveBadge}>
            <Text style={styles.readerActiveText}>
              NFC Reader Active & Paired
            </Text>
          </View>
        </GlassCard>
      )}

      {/* When student record is loaded */}
      {data && (
        <>
          {/* Student Info Card */}
          <GlassCard style={styles.studentInfoCard}>
            <View style={styles.studentInfoRow}>
              <View style={styles.studentAvatarCircle}>
                <Text style={styles.studentAvatarText}>
                  {(data.student_name || "S").charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.studentInfoTextCol}>
                <Text style={[styles.studentInfoLabel, { color: secondaryInk }]}>VIEWING ATTENDANCE FOR</Text>
                <Text style={[styles.studentInfoName, { color: accentInk }]}>{data.student_name}</Text>
                <Text style={[styles.studentInfoRoll, { color: secondaryInk }]}>Roll Number: {searchedRoll || data.roll_number}</Text>
              </View>
            </View>
            <View style={{ marginTop: 12, gap: 10 }}>
              <LiquidCopyPill
                valueToCopy={String(searchedRoll || data.roll_number || "")}
                label="Copy Roll ID"
                copiedLabel="✓ Roll ID Copied"
              />
              <SlideToConfirmPill
                label="Slide for Dining Hall Check-In"
                confirmedLabel="Checked In ✓"
                onConfirm={() => {
                  safeHaptics.notificationSuccess();
                  Alert.alert("Check-In Confirmed", "Dining hall attendance check-in recorded.");
                }}
                resetOnConfirm
              />
            </View>
          </GlassCard>

          {/* Stats Grid */}
          <View style={styles.grid}>
            {/* Status Card */}
            <GlassCard style={[styles.statSection, styles.statusCard]}>
              <Text style={styles.cardLabel}>TODAY'S STATUS</Text>
              <Text style={[styles.statusText, data?.today_status === "Present" ? styles.presentText : styles.absentText]}>
                {data?.today_status || "Absent"}
              </Text>
              {data?.entry_time && (
                <View style={styles.timeBadge}>
                  <Text style={styles.timeBadgeText}>⏱️ Entry: {data.entry_time} ({data.meal_type?.toUpperCase()})</Text>
                </View>
              )}
            </GlassCard>

            {/* Attendance Rate Circular Ring Card */}
            <GlassCard style={[styles.statSection, styles.pctCard]}>
              <Text style={[styles.cardLabel, { color: secondaryInk }]}>ATTENDANCE RATE</Text>
              <View style={styles.progressCircle}>
                <Text style={[styles.pctText, { color: accentInk }]}>{pct}%</Text>
              </View>
              <Text style={[styles.pctSub, { color: secondaryInk }]}>Reserved vs Attended</Text>
            </GlassCard>
          </View>

          {/* 4-Meal Attendance Status Cards */}
          <GlassCard style={styles.mealStatusGridCard}>
            <Text style={[styles.sectionTitle, { color: accentInk }]}>TODAY'S 4-MEAL CHECK-INS</Text>
            <View style={styles.mealStatusGrid}>
              {(["breakfast", "lunch", "snacks", "dinner"] as const).map((mealKey) => {
                const mealStatus = getMealAttendanceStatus(mealKey);
                const isPresent = mealStatus === "Present";
                const label = mealKey.charAt(0).toUpperCase() + mealKey.slice(1);
                return (
                  <View key={mealKey} style={styles.mealStatusTile}>
                    <Text style={[styles.mealStatusTileLabel, { color: accentInk }]}>{label}</Text>
                    <View style={[styles.statusBadge, isPresent ? styles.presentBadge : styles.absentBadge]}>
                      <Text style={[styles.statusBadgeText, isPresent ? styles.presentBadgeText : styles.absentBadgeText]}>
                        {mealStatus}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </GlassCard>

          {/* History List */}
          <GlassCard style={styles.historyCard}>
            <Text style={[styles.sectionTitle, { color: accentInk }]}>ATTENDANCE HISTORY</Text>
            {history.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📋</Text>
                <Text style={[styles.emptyTitle, { color: accentInk }]}>No Attendance Records Yet</Text>
                <Text style={[styles.emptySubtitle, { color: secondaryInk }]}>
                  Attendance check-in scans will be displayed here in real time.
                </Text>
              </View>
            ) : (
              history.map((item: any, idx: number) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.historyRow}
                  activeOpacity={0.75}
                  onPress={() => safeHaptics.impactLight()}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.date} ${item.meal_type} ${item.status}`}
                >
                  <View>
                    <Text style={[styles.historyDate, { color: accentInk }]}>{item.date}</Text>
                    <Text style={[styles.historyMeal, { color: secondaryInk }]}>{item.meal_type?.toUpperCase()}</Text>
                  </View>
                  <View style={[styles.statusBadge, item.status === "present" ? styles.presentBadge : styles.absentBadge]}>
                    <Text style={[styles.statusBadgeText, item.status === "present" ? styles.presentBadgeText : styles.absentBadgeText]}>
                      {item.status?.toUpperCase()}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </GlassCard>
        </>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
    </SafeAreaView>
    <GlassBottomNav role="student" activeRoute="Attendance" navigation={navigation} />
    </GlassBackground>
  );
};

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
    paddingTop: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "rgba(14, 14, 14, 0.78)",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    marginTop: 12,
    fontSize: 13,
  },

  // Nav Bar
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
    gap: 12,
  },
  navTitleCol: {
    flex: 1,
  },
  navEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  navEyebrowText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#A8A29E",
    textTransform: "uppercase",
  },
  navCircleBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.5,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#5C2818",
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
  navTitleText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  navRightWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  navPurpleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8531E",
  },

  // Top Header Card
  headerCard: {
    padding: 20,
    borderRadius: 32,
    marginBottom: 16,
  },
  headerSection: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  headerLeftIconBox: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  lightningEmoji: {
    fontFamily: "sans-serif",
    fontSize: 22,
  },
  headerContent: {
    flex: 1,
    gap: 4,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  headerTitleText: {
    flex: 1,
    fontFamily: "sans-serif",
    fontSize: 18,
    lineHeight: 24,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#D94514",
  },
  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 9999,
    shadowColor: "#A8A29E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  greenReadyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#22C55E",
    marginRight: 5,
  },
  readyBadgeText: {
    fontFamily: "sans-serif",
    color: "#22C55E",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  headerSubtitleText: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#A8A29E",
    lineHeight: 20,
  },

  // Search Card
  searchCard: {
    padding: 18,
    marginBottom: 18,
  },
  searchHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  searchHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  searchIcon: {
    fontFamily: "sans-serif",
    fontSize: 13,
    marginRight: 6,
  },
  searchLabel: {
    fontFamily: "sans-serif",
    fontSize: 9,
    fontWeight: "800",
    color: "#A8A29E",
    letterSpacing: 0.5,
    lineHeight: 12,
  },
  searchQueryNote: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 11,
    fontWeight: "500",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(26, 25, 24, 0.12)",
    marginRight: 10,
  },
  idCardPrefixIcon: {
    fontFamily: "sans-serif",
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    fontFamily: "sans-serif",
    flex: 1,
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  searchBtn: {
    ...smartMessGlassTheme.buttonPrimary,
    minHeight: 52,
    borderRadius: 9999,
    paddingHorizontal: 22,
  },
  searchBtnText: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },

  // Awaiting State Card
  awaitingCard: {
    padding: 20,
    alignItems: "center",
    marginBottom: 20,
  },
  shieldOuter: {
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  shieldRing1: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  shieldRing2: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  shieldCenterBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  shieldIconEmoji: {
    fontFamily: "sans-serif",
    fontSize: 26,
  },
  awaitingTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1918",
    textAlign: "center",
    marginBottom: 8,
  },
  awaitingSubText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  readerActiveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  purpleBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
    marginRight: 8,
  },
  readerActiveText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 14,
  },

  // Student Info Card
  studentInfoCard: {
    padding: 20,
    borderRadius: 32,
    marginBottom: 16,
  },
  studentInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  studentAvatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 9999,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  studentAvatarText: {
    fontFamily: "sans-serif",
    fontSize: 18,
    fontWeight: "700",
    color: "#A8A29E",
  },
  studentInfoTextCol: {
    flex: 1,
  },
  studentInfoLabel: {
    fontFamily: "sans-serif",
    color: "#524E4B",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  studentInfoName: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  studentInfoRoll: {
    fontFamily: "sans-serif",
    color: "#524E4B",
    fontSize: 13,
    marginTop: 2,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },

  // 4-Meal Attendance Status Grid Card
  mealStatusGridCard: {
    padding: 20,
    borderRadius: 32,
    marginBottom: 16,
  },
  mealStatusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  mealStatusTile: {
    width: "48%",
    backgroundColor: "transparent",
    padding: 12,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  mealStatusTileLabel: {
    fontFamily: "sans-serif",
    fontSize: 13,
    fontWeight: "600",
    color: "#1A1918",
    flexShrink: 1,
  },

  // Grid
  grid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  statSection: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  statusCard: {
    borderLeftWidth: 4,
    borderLeftColor: "#E8531E",
  },
  pctCard: {
    alignItems: "center",
    justifyContent: "center",
  },
  cardLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    color: "#A8A29E",
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  statusText: {
    fontFamily: "sans-serif",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 6,
  },
  presentText: {
    color: "#22C55E",
  },
  absentText: {
    color: "#F87171",
  },
  timeBadge: {
    backgroundColor: "transparent",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
    borderWidth: 0,
  },
  timeBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 9.5,
    color: "#0369A1",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  progressCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 6,
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderTopColor: "#0369A1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  pctText: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "900",
    color: "#1A1918",
    fontVariant: ["tabular-nums"],
  },
  pctSub: {
    fontFamily: "sans-serif",
    fontSize: 10,
    color: "#A8A29E",
    fontWeight: "600",
  },

  // History Card
  historyCard: {
    padding: 18,
    marginBottom: 20,
  },
  sectionTitle: {
    fontFamily: "sans-serif",
    fontSize: 10,
    fontWeight: "800",
    color: "#A8A29E",
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  emptyContainer: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontFamily: 'sans-serif',
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1918',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: 'sans-serif',
    fontSize: 11,
    color: '#A8A29E',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 12,
    textAlign: "center",
    marginVertical: 12,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.10)",
  },
  historyDate: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 13,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  historyMeal: {
    fontFamily: "sans-serif",
    color: "#0369A1",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  presentBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  absentBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  statusBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 9.5,
    lineHeight: 12,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
  },
  presentBadgeText: {
    color: "#22C55E",
  },
  absentBadgeText: {
    color: "#F87171",
  },
});

export default AttendanceScreen;
