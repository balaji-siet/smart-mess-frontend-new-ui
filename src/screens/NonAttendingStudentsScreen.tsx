import { GlassCard } from "../components/GlassCard";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { LiquidSearchBar, LiquidSegmentedTabs } from "../components/liquid";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useState, useEffect, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Platform
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import axios from "axios";
import CacheService from "../services/CacheService";

interface Props {
  navigation?: any;
}

// Success Radar Graphic for 0 Absentees
const EmptyRadarGraphic = () => (
  <View style={styles.radarEmptyOuter}>
    <View style={styles.radarEmptyMid}>
      <View style={styles.checkCircle}>
        <Text style={styles.checkEmoji}>✓</Text>
      </View>
    </View>
  </View>
);

const MEAL_GATE_HOURS: Record<"breakfast" | "lunch" | "snacks" | "dinner", string> = {
  breakfast: "07:30 - 09:30",
  lunch: "12:30 - 14:30",
  snacks: "16:30 - 18:00",
  dinner: "19:30 - 21:30",
};

const NonAttendingStudentsScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const darkGlassPill = isDark
    ? { backgroundColor: "rgba(16, 14, 13, 0.78)", borderColor: "rgba(255, 255, 255, 0.16)", borderWidth: 1 }
    : undefined;
  const darkHeading = isDark ? { color: "#FF9E57" } : undefined;
  const darkText = isDark ? { color: "#FFFFFF" } : undefined;
  const darkSubtext = isDark ? { color: "#E7E5E4" } : undefined;
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [mealType, setMealType] = useState<"breakfast" | "lunch" | "snacks" | "dinner">("breakfast");
  const [searchQuery, setSearchQuery] = useState("");
  const [simulatedDate, setSimulatedDate] = useState(() => new Date().toISOString().split("T")[0]);

  const fetchNonAttending = async (silent = false) => {
    try {
      if (!silent && students.length === 0) setLoading(true);
      const res = await axios.get(`${apiUrl}/nfc/non-attending`, {
        params: {
          meal_type: mealType,
          date: simulatedDate || undefined
        }
      });
      setStudents(res.data);
      CacheService.set(`NON_ATTENDING_${mealType}_${simulatedDate}`, res.data).catch(() => {});
    } catch (err) {
      console.error("Error fetching non-attending students:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const cached = await CacheService.get<any[]>(`NON_ATTENDING_${mealType}_${simulatedDate}`);
        if (cached && Array.isArray(cached) && cached.length > 0) {
          setStudents(cached);
          setLoading(false);
          fetchNonAttending(true);
          return;
        }
      } catch (_) {}
      fetchNonAttending(false);
    })();
  }, [mealType, simulatedDate]);

  const gateHours = MEAL_GATE_HOURS[mealType];

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.student_name && String(s.student_name).toLowerCase().includes(q)) ||
        (s.roll_number && String(s.roll_number).toLowerCase().includes(q)) ||
        (s.department && String(s.department).toLowerCase().includes(q))
    );
  }, [students, searchQuery]);

  return (
    <GlassBackground style={styles.container}>
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
    <FlatList
      style={[styles.container, { backgroundColor: "transparent" }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(insets.bottom + 110, 110) },
      ]}
      data={loading ? [] : filteredStudents}
      keyExtractor={(item, idx) => item.roll_number || String(idx)}
      initialNumToRender={7}
      maxToRenderPerBatch={5}
      windowSize={5}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={true}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      nestedScrollEnabled={true}
      decelerationRate="normal"
      scrollEventThrottle={16}
      ListHeaderComponent={
        <>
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
          <Text style={[styles.navTitleText, darkText]} accessibilityRole="header">No-Show List</Text>
        </View>

        <TouchableOpacity
          style={[styles.navCircleBtn, darkGlassPill]}
          onPress={() => fetchNonAttending()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Refresh no-show list"
        >
          <Text style={[styles.navDotsText, darkText]}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* 1. Floating Hero Audit Card */}
      <GlassCard strong style={styles.heroCard}>
        <View style={styles.headerTagRow}>
          <View style={styles.badgePill}>
            <View style={styles.greenDutyDot} />
            <Text style={styles.badgeText}>ATTENDANCE AUDIT</Text>
          </View>
          <View style={[styles.gatePill, darkGlassPill]}>
            <Text style={styles.gateText}>Today • Gate #1</Text>
          </View>
        </View>

        <Text style={[styles.mainTitleWhite, darkHeading]}>No-Show Tracking (Missed Meals)</Text>
        <Text style={[styles.mainSubTitle, darkSubtext]}>
          List of students who reserved a meal but did not scan entering the mess.
        </Text>
      </GlassCard>

      {/* 2. Floating Select Meal Period Card (All 4 Meal Windows) */}
      <GlassCard style={styles.filterCard}>
        <View style={styles.filterHeaderRow}>
          <View style={styles.filterHeaderLeft}>
            <Text style={styles.clockIcon}>🕐</Text>
            <Text style={styles.filterLabel}>SELECT MEAL PERIOD</Text>
          </View>
          <View style={styles.currentShiftBadge}>
            <Text style={styles.currentShiftText}>Current Shift</Text>
          </View>
        </View>

        {/* 4-Meal Selector Pills (SDF LiquidSegmentedTabs) */}
        <LiquidSegmentedTabs
          tabs={[
            { key: "breakfast", label: "Breakfast" },
            { key: "lunch", label: "Lunch" },
            { key: "snacks", label: "Snacks" },
            { key: "dinner", label: "Dinner" },
          ]}
          activeKey={mealType}
          onChange={(key) => setMealType(key as "breakfast" | "lunch" | "snacks" | "dinner")}
          style={styles.mealSelector}
          accessibilityLabel="Select meal period"
        />

        {/* Gate Hours Row */}
        <View style={styles.gateHoursRow}>
          <Text style={styles.gateHoursLabel}>
            {mealType.charAt(0).toUpperCase() + mealType.slice(1)} Gate Hours: {gateHours}
          </Text>
          <View style={styles.gateStatusBadge}>
            <Text style={styles.gateStatusClosed}>Closed</Text>
          </View>
        </View>
      </GlassCard>

      {/* Search Bar (SDF LiquidSearchBar) */}
      <LiquidSearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        matchCount={filteredStudents.length}
        placeholder="Search by name, roll no., or dept…"
        style={styles.searchBarWrap}
        accessibilityLabel="Filter non-attending students"
      />

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#E8531E" />
              <Text style={styles.loadingText}>Fetching attendance scan log...</Text>
            </View>
          ) : (
            <GlassCard style={styles.absenteesCard}>
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, darkHeading]}>Absentees with Reservations</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{filteredStudents.length} Students</Text>
                </View>
              </View>

              {filteredStudents.length === 0 && (
                <View style={styles.emptyContainer}>
                  <EmptyRadarGraphic />

                  <Text style={[styles.emptyTitle, darkSubtext]}>
                    {searchQuery.trim()
                      ? "No matching students found."
                      : "Awesome! No no-shows detected for this meal."}
                  </Text>
                  <Text style={styles.emptySubText}>
                    {searchQuery.trim()
                      ? "Try clearing or refining your search query."
                      : `All students who reserved ${mealType} verified their presence through NFC terminals at the dining hall gate.`}
                  </Text>
                </View>
              )}
            </GlassCard>
          )}
        </>
      }
      renderItem={({ item: student }) => (
        <View style={[styles.studentRow, { marginHorizontal: 16 }]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{student.student_name ? student.student_name[0] : "S"}</Text>
          </View>
          <View style={styles.studentInfo}>
            <Text style={[styles.studentName, darkText]}>{student.student_name}</Text>
            <Text style={styles.studentMeta}>
              Roll: {student.roll_number} • Dept: {student.department}
            </Text>
          </View>
          <View style={[styles.hostelBadge, darkGlassPill]}>
            <Text style={[styles.hostelText, darkText]}>{student.hostel_block || "Hostel"}</Text>
          </View>
        </View>
      )}
      ListFooterComponent={<View style={{ height: 40 }} />}
    />
    <GlassBottomNav role="supervisor" activeRoute="NonAttendingStudents" navigation={navigation} />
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
  loadingBox: {
    paddingVertical: 50,
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    marginTop: 12,
    fontSize: 13,
  },

  // Nav Bar
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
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
  navPinkDot: {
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

  // Hero Audit Card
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
  mainTitleWhite: {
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

  // Select Meal Period Card
  filterCard: {
    padding: 18,
    marginBottom: 14,
  },
  filterHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  filterHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  clockIcon: {
    fontFamily: "sans-serif",
    fontSize: 13,
    marginRight: 6,
  },
  filterLabel: {
    fontFamily: "sans-serif",
    fontSize: 10,
    fontWeight: "800",
    color: "#6A6663",
    letterSpacing: 0.5,
  },
  currentShiftBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  currentShiftText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  mealSelector: {
    marginBottom: 14,
  },
  searchBarWrap: {
    marginBottom: 16,
  },
  gateHoursRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
  },
  gateHoursLabel: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
    flex: 1,
    fontVariant: ["tabular-nums"],
  },
  gateStatusBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  gateStatusClosed: {
    fontFamily: "sans-serif",
    color: "#D13B1C",
    fontSize: 11,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },

  // Absentees Card
  absenteesCard: {
    padding: 18,
    marginBottom: 20,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  cardTitle: {
    fontFamily: "sans-serif",
    fontSize: 15,
    fontWeight: "800",
    color: "#1A1918",
    lineHeight: 20,
    flex: 1,
    marginRight: 8,
  },
  countBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  pinkBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D13B1C",
    marginRight: 6,
  },
  countBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "800",
    color: "#D13B1C",
    textAlign: "center",
    lineHeight: 14,
    fontVariant: ["tabular-nums"],
  },

  // Radar Empty State
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 16,
  },
  radarEmptyOuter: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  radarEmptyMid: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircle: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: "transparent",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    shadowRadius: 10,
    elevation: 2,
  },
  checkEmoji: {
    fontFamily: "sans-serif",
    color: "#15803D",
    fontSize: 22,
    fontWeight: "900",
  },
  emptyTitle: {
    fontFamily: "sans-serif",
    fontSize: 15,
    fontWeight: "800",
    color: "#1A1918",
    textAlign: "center",
    marginBottom: 10,
    paddingHorizontal: 8,
  },
  emptySubText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 16,
  },

  // Students List
  studentsList: {
    gap: 8,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 4,
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "transparent",
    borderWidth: 0,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    fontFamily: "sans-serif",
    fontSize: 15,
    fontWeight: "800",
    color: "#E8531E",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontFamily: "sans-serif",
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
  },
  studentMeta: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#6A6663",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  hostelBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  hostelText: {
    fontFamily: "sans-serif",
    fontSize: 10,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#1A1918",
  },
});

export default NonAttendingStudentsScreen;
