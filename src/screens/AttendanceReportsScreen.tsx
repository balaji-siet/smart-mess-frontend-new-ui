import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
  Share,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import CacheService from "../services/CacheService";
import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import {
  LiquidSegmentedTabs,
  LiquidDownloadPill,
  ShareBloomMenu,
  DownloadStatus,
} from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { parseMealCount } from "../utils/countUtils";

interface Props {
  navigation?: any;
}

const REPORT_TABS = [
  { key: "daily", label: "DAILY" },
  { key: "weekly", label: "WEEKLY" },
  { key: "monthly", label: "MONTHLY" },
];

const MEAL_WINDOWS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snacks", label: "Snacks" },
  { key: "dinner", label: "Dinner" },
] as const;

interface TurnoutRingProps {
  percentage: number;
}

const TurnoutRing: React.FC<TurnoutRingProps> = ({ percentage }) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));
  const rightDeg = clamped <= 50 ? (clamped / 50) * 180 : 180;
  const leftDeg = clamped > 50 ? ((clamped - 50) / 50) * 180 : 0;

  return (
    <View style={styles.turnoutRingWrap} accessibilityElementsHidden>
      <View style={styles.turnoutRingTrack} />
      {clamped > 0 && (
        <>
          <View style={styles.turnoutHalfRight}>
            <View
              style={[
                styles.turnoutHalfCircle,
                styles.turnoutHalfCircleRight,
                { transform: [{ rotate: `${rightDeg - 180}deg` }] },
              ]}
            />
          </View>
          {clamped > 50 && (
            <View style={styles.turnoutHalfLeft}>
              <View
                style={[
                  styles.turnoutHalfCircle,
                  styles.turnoutHalfCircleLeft,
                  { transform: [{ rotate: `${leftDeg - 180}deg` }] },
                ]}
              />
            </View>
          )}
        </>
      )}
      <View style={styles.turnoutCenter}>
        <Text style={styles.turnoutCenterIcon}>◔</Text>
      </View>
    </View>
  );
};

const AttendanceReportsScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, token } = useAuth();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>("idle");
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [reportMode, setReportMode] = useState<"daily" | "weekly" | "monthly">("daily");
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = async (silent = false) => {
    try {
      if (!silent && !stats) setLoading(true);
      setError(null);
      const res = await axios.get(`${apiUrl}/nfc/reports`, {
        params: { mode: reportMode },
      });
      setStats(res.data);
      CacheService.set(`REPORTS_CACHE_${reportMode}`, res.data).catch(() => {});
    } catch (err: any) {
      console.error("Error fetching reports:", err);
      if (!stats) {
        setError("Unable to load attendance reports from server.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    setDownloadStatus("idle");
    setDownloadProgress(0);
    (async () => {
      try {
        const cached = await CacheService.get(`REPORTS_CACHE_${reportMode}`);
        if (cached) {
          setStats(cached);
          setLoading(false);
          fetchReports(true);
          return;
        }
      } catch (_) {}
      fetchReports(false);
    })();
  }, [reportMode]);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setDownloadStatus("downloading");
    setDownloadProgress(0.35);
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const res = await axios.get(`${apiUrl}/nfc/reports/export`, {
        params: { mode: reportMode },
        headers,
        responseType: "text",
        timeout: 10000,
      });

      setDownloadProgress(0.8);
      const csvData = res.data;
      if (!csvData || typeof csvData !== "string") {
        setDownloadStatus("error");
        setDownloadProgress(0);
        Alert.alert("Export Notice", "No attendance records available for this report period.");
        return;
      }

      const filename = `mess_attendance_report_${reportMode}_${new Date().toISOString().split("T")[0]}.csv`;

      if (Platform.OS === "web") {
        const blob = new Blob([csvData], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } else {
        // Native mobile text share (until approved native file-sharing dependencies are linked)
        await Share.share({
          title: `Attendance Report (${reportMode.toUpperCase()})`,
          message: csvData,
        });
      }
      setDownloadProgress(1);
      setDownloadStatus("saved");
      setTimeout(() => {
        setDownloadStatus("idle");
        setDownloadProgress(0);
      }, 2600);
    } catch (err: any) {
      console.error("Export error:", err);
      setDownloadStatus("error");
      setDownloadProgress(0);
      const msg = err.response?.data?.error || err.message || "Failed to download attendance report.";
      Alert.alert("Export Error", msg);
    } finally {
      setExporting(false);
    }
  };

  const isDaily = reportMode === "daily";
  const dailyStats = isDaily && stats && !Array.isArray(stats) ? stats : null;

  const parsedTotal = parseMealCount(dailyStats?.total_students);
  const parsedPresent = parseMealCount(dailyStats?.present_students);
  const parsedAbsent = parseMealCount(dailyStats?.absent_students);

  const totalNum = parsedTotal ?? 0;
  const totalStudents = parsedTotal !== null ? parsedTotal : loading ? "..." : "—";
  const presentStudents = parsedPresent !== null ? parsedPresent : loading ? "..." : "—";
  const absentStudents = parsedAbsent !== null ? parsedAbsent : loading ? "..." : "—";
  const attendancePercentage =
    dailyStats?.attendance_percentage !== null && dailyStats?.attendance_percentage !== undefined
      ? Number(dailyStats.attendance_percentage) || 0
      : 0;

  const getMealBreakdown = (mealKey: "breakfast" | "lunch" | "snacks" | "dinner") => {
    const breakdownSource =
      dailyStats?.meal_breakdown?.[mealKey] ??
      dailyStats?.meals?.[mealKey] ??
      dailyStats?.[mealKey];
    const count =
      typeof breakdownSource === "object" && breakdownSource !== null
        ? parseMealCount(breakdownSource.present ?? breakdownSource.count ?? breakdownSource.attended, 0) ?? 0
        : parseMealCount(breakdownSource, 0) ?? 0;
    const pct = totalNum > 0 ? Math.round((count / totalNum) * 100) : 0;
    return { count, pct };
  };

  const renderTrendChart = () => {
    if (!stats || !Array.isArray(stats) || stats.length === 0) {
      return (
        <GlassCard strong style={styles.chartCard}>
          <Text style={styles.chartTitle}>Historical Trend</Text>
          <Text style={styles.emptyChartText}>
            No historical trend data available for this range.
          </Text>
        </GlassCard>
      );
    }

    const counts = stats.map((s: any) => parseMealCount(s.present_count, 0) ?? 0);
    const maxCount = Math.max(...counts, 5);
    const scale = 110 / maxCount;

    return (
      <GlassCard strong style={styles.chartCard}>
        <View style={styles.chartHeaderRow}>
          <Text style={styles.chartTitle}>Historical Trend</Text>
          <View style={styles.syncChip}>
            <View style={styles.syncChipDot} />
            <Text style={styles.chartSyncTag}>Sync OK</Text>
          </View>
        </View>
        <View style={styles.barsContainer}>
          {stats
            .slice()
            .reverse()
            .map((item: any, idx: number) => {
              const count = parseMealCount(item.present_count, 0) ?? 0;
              const height = Math.max(8, count * scale);
              const dateParts = (item.date || "").split("-");
              const dateLabel =
                dateParts.length >= 3 ? `${dateParts[1]}/${dateParts[2]}` : item.date || "";
              return (
                <View
                  key={idx}
                  style={styles.barGroup}
                  accessibilityLabel={`${dateLabel}: ${count} scanned entries`}
                >
                  <Text style={styles.barVal}>{count}</Text>
                  <View style={[styles.bar, { height }]} />
                  <Text style={styles.barLabel}>{dateLabel}</Text>
                </View>
              );
            })}
        </View>
      </GlassCard>
    );
  };

  return (
    <GlassBackground style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.contentContainer,
            { paddingBottom: Math.max(insets.bottom, 24) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Nav Bar */}
          <View style={styles.navBar}>
            <TouchableOpacity
              style={styles.navCircleBtn}
              onPress={() => navigation?.goBack?.()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.navArrowText}>‹</Text>
            </TouchableOpacity>

            <View style={styles.navTitleRow}>
              <View style={styles.navAccentDot} />
              <Text style={styles.navTitleText}>SMART MESS</Text>
            </View>

            <TouchableOpacity
              style={styles.navCircleBtn}
              onPress={() => fetchReports(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Refresh attendance reports"
            >
              <Text style={styles.navRefreshText}>↻</Text>
            </TouchableOpacity>
          </View>

          {/* Upper-Porcelain Header Summary Card over Molten Orange Glow */}
          <GlassCard style={styles.headerCard}>
            <View style={styles.headerTagRow}>
              <View style={styles.badgePill}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>SUPERVISOR PORTAL</Text>
              </View>
              <View style={styles.liveSyncBadge}>
                <View style={styles.greenSyncDot} />
                <Text style={styles.liveSyncText}>Synced</Text>
              </View>
            </View>

            <Text style={styles.mainTitle} accessibilityRole="header">
              Mess Attendance & Entry Reports
            </Text>
            <Text style={styles.mainSubTitle}>
              View historical trends and export daily/weekly attendance sheets.
            </Text>
          </GlassCard>

          {/* SDF Segmented Period Tabs */}
          <LiquidSegmentedTabs
            tabs={REPORT_TABS}
            activeKey={reportMode}
            onChange={(key) => setReportMode(key as "daily" | "weekly" | "monthly")}
            accessibilityLabel="Attendance report period"
          />

          {/* Explicit Error State Banner */}
          {error && !stats && (
            <GlassCard strong style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <GoldButton
                title="Retry"
                variant="primary"
                onPress={() => fetchReports(false)}
                accessibilityLabel="Retry loading attendance reports"
                style={styles.retryBtn}
              />
            </GlassCard>
          )}

          {loading ? (
            <GlassCard strong style={styles.loadingCard}>
              <ActivityIndicator
                size="large"
                color={smartMessGlassTheme.colors.warmOrange}
              />
              <Text style={styles.loadingText}>Fetching attendance reports...</Text>
            </GlassCard>
          ) : (
            <>
              {reportMode === "daily" ? (
                <View style={styles.metricsStack}>
                  {/* Card 1: Total Students */}
                  <GlassCard
                    strong
                    style={styles.metricCard}
                    accessibilityLabel={`Total students: ${totalStudents} registered members`}
                  >
                    <View style={styles.metricContent}>
                      <View style={styles.metricHeaderRow}>
                        <View
                          style={[
                            styles.bulletDot,
                            { backgroundColor: smartMessGlassTheme.colors.warmOrange },
                          ]}
                        />
                        <Text style={styles.metricLabel}>TOTAL STUDENTS</Text>
                      </View>
                      <View style={styles.metricValueRow}>
                        <Text style={styles.metricNumber}>{totalStudents}</Text>
                        <Text style={styles.metricSubtitle}>registered members</Text>
                      </View>
                    </View>
                    <View style={styles.metricIconBox} accessibilityElementsHidden>
                      <Text style={styles.metricIconGlyph}>👥</Text>
                    </View>
                  </GlassCard>

                  {/* Card 2: Present Today */}
                  <GlassCard
                    strong
                    style={styles.metricCard}
                    accessibilityLabel={`Present today: ${presentStudents} scanned at door`}
                  >
                    <View style={styles.metricContent}>
                      <View style={styles.metricHeaderRow}>
                        <View
                          style={[
                            styles.bulletDot,
                            { backgroundColor: smartMessGlassTheme.colors.emerald },
                          ]}
                        />
                        <Text
                          style={[
                            styles.metricLabel,
                            { color: smartMessGlassTheme.colors.emerald },
                          ]}
                        >
                          PRESENT TODAY
                        </Text>
                      </View>
                      <View style={styles.metricValueRow}>
                        <Text
                          style={[
                            styles.metricNumber,
                            { color: smartMessGlassTheme.colors.emerald },
                          ]}
                        >
                          {presentStudents}
                        </Text>
                        <Text style={styles.metricSubtitle}>scanned at door</Text>
                      </View>
                    </View>
                    <View style={styles.metricIconBox} accessibilityElementsHidden>
                      <Text
                        style={[
                          styles.metricIconGlyph,
                          { color: smartMessGlassTheme.colors.emerald },
                        ]}
                      >
                        ✓
                      </Text>
                    </View>
                  </GlassCard>

                  {/* Card 3: Absent Today */}
                  <GlassCard
                    strong
                    style={styles.metricCard}
                    accessibilityLabel={`Absent today: ${absentStudents} unaccounted entries`}
                  >
                    <View style={styles.metricContent}>
                      <View style={styles.metricHeaderRow}>
                        <View
                          style={[
                            styles.bulletDot,
                            { backgroundColor: smartMessGlassTheme.colors.vermilion },
                          ]}
                        />
                        <Text
                          style={[
                            styles.metricLabel,
                            { color: smartMessGlassTheme.colors.vermilion },
                          ]}
                        >
                          ABSENT TODAY
                        </Text>
                      </View>
                      <View style={styles.metricValueRow}>
                        <Text
                          style={[
                            styles.metricNumber,
                            { color: smartMessGlassTheme.colors.vermilion },
                          ]}
                        >
                          {absentStudents}
                        </Text>
                        <Text style={styles.metricSubtitle}>unaccounted entries</Text>
                      </View>
                    </View>
                    <View style={styles.metricIconBox} accessibilityElementsHidden>
                      <Text
                        style={[
                          styles.metricIconGlyph,
                          { color: smartMessGlassTheme.colors.vermilion },
                        ]}
                      >
                        ✕
                      </Text>
                    </View>
                  </GlassCard>

                  {/* Card 4: Attendance Percentage with Turnout Ring */}
                  <GlassCard
                    strong
                    style={styles.metricCard}
                    accessibilityLabel={`Attendance percentage: ${attendancePercentage} percent turn-out ratio`}
                  >
                    <View style={styles.metricContent}>
                      <View style={styles.metricHeaderRow}>
                        <View
                          style={[
                            styles.bulletDot,
                            { backgroundColor: smartMessGlassTheme.colors.warmOrange },
                          ]}
                        />
                        <Text style={styles.metricLabel}>ATTENDANCE PERCENTAGE</Text>
                      </View>
                      <View style={styles.metricValueRow}>
                        <Text style={styles.metricNumber}>{attendancePercentage}%</Text>
                        <Text style={styles.metricSubtitle}>turn-out ratio</Text>
                      </View>
                    </View>
                    <TurnoutRing percentage={attendancePercentage} />
                  </GlassCard>

                  {/* Card 5: 4 Meal Windows Breakdown */}
                  <GlassCard strong style={styles.breakdownCard}>
                    <View style={styles.breakdownHeader}>
                      <Text style={styles.breakdownTitle}>Meal Window Breakdown</Text>
                      <View style={styles.windowsChip}>
                        <Text style={styles.windowsChipText}>4 Windows</Text>
                      </View>
                    </View>

                    <View style={styles.breakdownGrid}>
                      {MEAL_WINDOWS.map((meal) => {
                        const { count, pct } = getMealBreakdown(meal.key);
                        return (
                          <View
                            key={meal.key}
                            style={styles.breakdownTile}
                            accessibilityLabel={`${meal.label}: ${count} of ${totalNum}, ${pct} percent`}
                          >
                            <Text style={styles.breakdownMealLabel}>{meal.label}</Text>
                            <View style={styles.breakdownValueRow}>
                              <Text style={styles.breakdownCount}>
                                {count}/{totalNum}
                              </Text>
                              <Text style={styles.breakdownPct}>{pct}%</Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </GlassCard>
                </View>
              ) : (
                renderTrendChart()
              )}

              {/* Consolidated CSV Export Card */}
              <GlassCard strong style={styles.exportCard}>
                <View style={styles.exportHeaderRow}>
                  <View style={styles.metricIconBox} accessibilityElementsHidden>
                    <Text style={styles.metricIconGlyph}>📄</Text>
                  </View>
                  <View style={styles.exportHeaderText}>
                    <Text style={styles.exportTitle}>
                      {Platform.OS === "web"
                        ? "Download Consolidated Report"
                        : "Share Attendance Report"}
                    </Text>
                    <Text style={styles.exportSubtitle}>
                      {Platform.OS === "web"
                        ? "Generates CSV file including dates, names, roll numbers, and entry times."
                        : "Shares report text across installed apps with full attendance breakdown."}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                  <LiquidDownloadPill
                    label={Platform.OS === "web" ? "Export CSV" : "Share Report"}
                    savedLabel="✓ Saved"
                    progress={downloadProgress}
                    status={downloadStatus}
                    onPress={handleExport}
                    disabled={exporting}
                    style={styles.downloadPill}
                  />
                  <ShareBloomMenu
                    label="Share Summary"
                    actions={[
                      {
                        id: "share-text",
                        label: "Summary",
                        iconText: "📝",
                        onPress: handleExport,
                      },
                      {
                        id: "share-csv",
                        label: "CSV",
                        iconText: "📊",
                        onPress: handleExport,
                      },
                    ]}
                  />
                </View>
              </GlassCard>
            </>
          )}
        </ScrollView>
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
  scrollView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  contentContainer: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 14,
  },

  // Top Nav Bar
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
  },
  navCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: smartMessGlassTheme.colors.porcelainLower,
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: smartMessGlassTheme.colors.shadowWarm,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  navArrowText: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "700",
  },
  navRefreshText: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
  },
  navTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  navAccentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
  },
  navTitleText: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  // Header Summary Card (Upper Porcelain)
  headerCard: {
    padding: 20,
    gap: 10,
  },
  headerTagRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
  },
  badgeText: {
    color: smartMessGlassTheme.colors.warmOrange,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  liveSyncBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: smartMessGlassTheme.colors.greenPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 6,
  },
  greenSyncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: smartMessGlassTheme.colors.emerald,
  },
  liveSyncText: {
    color: smartMessGlassTheme.colors.emerald,
    fontSize: 11,
    fontWeight: "800",
  },
  mainTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  mainSubTitle: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },

  // Error & Loading States
  errorCard: {
    padding: 18,
    gap: 12,
    borderColor: smartMessGlassTheme.colors.redPillBorder,
  },
  errorText: {
    color: smartMessGlassTheme.colors.vermilion,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  retryBtn: {
    alignSelf: "center",
    minWidth: 120,
  },
  loadingCard: {
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },

  // Detached Metric Cards (Lower Porcelain)
  metricsStack: {
    gap: 12,
  },
  metricCard: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  metricContent: {
    flex: 1,
    gap: 4,
  },
  metricHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  metricLabel: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  metricValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  metricNumber: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 28,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  metricSubtitle: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
  },
  metricIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: smartMessGlassTheme.colors.shadowWarm,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  metricIconGlyph: {
    fontSize: 20,
    fontWeight: "800",
    color: smartMessGlassTheme.colors.warmOrange,
  },

  // Turnout Ring (0-100% circular progress)
  turnoutRingWrap: {
    width: 48,
    height: 48,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  turnoutRingTrack: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3.5,
    borderColor: "rgba(92, 40, 24, 0.14)",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
  },
  turnoutHalfRight: {
    position: "absolute",
    right: 0,
    top: 0,
    width: 24,
    height: 48,
    overflow: "hidden",
  },
  turnoutHalfLeft: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 24,
    height: 48,
    overflow: "hidden",
  },
  turnoutHalfCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3.5,
    borderColor: "transparent",
  },
  turnoutHalfCircleRight: {
    position: "absolute",
    right: 0,
    borderTopColor: smartMessGlassTheme.colors.warmOrange,
    borderRightColor: smartMessGlassTheme.colors.warmOrange,
  },
  turnoutHalfCircleLeft: {
    position: "absolute",
    left: 0,
    borderBottomColor: smartMessGlassTheme.colors.warmOrange,
    borderLeftColor: smartMessGlassTheme.colors.warmOrange,
  },
  turnoutCenter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  turnoutCenterIcon: {
    fontSize: 16,
    color: smartMessGlassTheme.colors.warmOrange,
    fontWeight: "700",
  },

  // 4-Meal Windows Breakdown Card
  breakdownCard: {
    padding: 20,
    gap: 14,
  },
  breakdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  breakdownTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  windowsChip: {
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  windowsChipText: {
    color: smartMessGlassTheme.colors.warmOrange,
    fontSize: 11,
    fontWeight: "800",
  },
  breakdownGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  breakdownTile: {
    width: "48%",
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    padding: 12,
    gap: 4,
  },
  breakdownMealLabel: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  breakdownValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 6,
  },
  breakdownCount: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  breakdownPct: {
    color: smartMessGlassTheme.colors.warmOrange,
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  // Trend Chart Card
  chartCard: {
    padding: 20,
    gap: 16,
  },
  chartHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chartTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  syncChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: smartMessGlassTheme.colors.greenPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  syncChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: smartMessGlassTheme.colors.emerald,
  },
  chartSyncTag: {
    color: smartMessGlassTheme.colors.emerald,
    fontSize: 11,
    fontWeight: "700",
  },
  emptyChartText: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    minHeight: 150,
    paddingTop: 12,
    gap: 8,
  },
  barGroup: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  barVal: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  bar: {
    width: "70%",
    maxWidth: 26,
    minWidth: 10,
    borderRadius: 8,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
  },
  barLabel: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },

  // Export Card
  exportCard: {
    padding: 20,
    gap: 14,
  },
  exportHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  exportHeaderText: {
    flex: 1,
    gap: 4,
  },
  exportTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  exportSubtitle: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  downloadPill: {
    alignSelf: "stretch",
    marginTop: 2,
  },
});

export default AttendanceReportsScreen;
