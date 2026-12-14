import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import CacheService from "../services/CacheService";
import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { ElasticGlassSlider, LiquidStepperPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { parseMealCount } from "../utils/countUtils";

interface Props {
  navigation?: any;
}

// 6-Point Radar Chart (Warm Liquid-Glass)
const HexRadarChart = () => (
  <View
    style={styles.radarContainer}
    accessibilityLabel="Six-axis mess efficiency radar chart covering Accuracy, Waste Reduction, Cost Save, Expected, Actual, and Attendance"
  >
    {/* Concentric guidance rings */}
    <View
      style={[
        styles.radarRing,
        {
          width: 170,
          height: 170,
          borderRadius: 85,
          borderColor: "rgba(26, 25, 24, 0.16)",
        },
      ]}
    />
    <View
      style={[
        styles.radarRing,
        {
          width: 120,
          height: 120,
          borderRadius: 60,
          borderColor: "rgba(26, 25, 24, 0.12)",
        },
      ]}
    />
    <View
      style={[
        styles.radarRing,
        {
          width: 70,
          height: 70,
          borderRadius: 35,
          borderColor: "rgba(26, 25, 24, 0.08)",
        },
      ]}
    />

    {/* Center dot */}
    <View style={styles.radarCenterDot} />

    {/* Spokes */}
    <View style={[styles.radarSpoke, { transform: [{ rotate: "0deg" }] }]} />
    <View style={[styles.radarSpoke, { transform: [{ rotate: "60deg" }] }]} />
    <View style={[styles.radarSpoke, { transform: [{ rotate: "120deg" }] }]} />

    {/* Vertices labels */}
    <Text style={[styles.radarLabel, { top: -22, alignSelf: "center" }]}>
      ACCURACY
    </Text>
    <Text style={[styles.radarLabel, { top: 28, right: -34 }]}>
      WASTE REDUC.
    </Text>
    <Text style={[styles.radarLabel, { bottom: 28, right: -26 }]}>
      COST SAVE
    </Text>
    <Text style={[styles.radarLabel, { bottom: -22, alignSelf: "center" }]}>
      EXPECTED
    </Text>
    <Text style={[styles.radarLabel, { bottom: 28, left: -20 }]}>ACTUAL</Text>
    <Text style={[styles.radarLabel, { top: 28, left: -30 }]}>ATTENDANCE</Text>

    {/* Visual Polygon Outline */}
    <View style={styles.polygonOutline} />

    {/* Data Nodes at vertices */}
    <View style={[styles.dataNode, { top: 18, left: 81 }]} />
    <View style={[styles.dataNode, { top: 48, right: 28 }]} />
    <View style={[styles.dataNode, { bottom: 44, right: 34 }]} />
    <View style={[styles.dataNode, { bottom: 18, left: 81 }]} />
    <View style={[styles.dataNode, { bottom: 44, left: 34 }]} />
    <View style={[styles.dataNode, { top: 48, left: 30 }]} />
  </View>
);

const WasteAnalyticsScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [wasteThreshold, setWasteThreshold] = useState(0.15);
  const [portionHeadcount, setPortionHeadcount] = useState(250);

  const fetchWasteStats = async (silent = false) => {
    try {
      if (!silent && !data) setLoading(true);
      setError(null);
      const res = await axios.get(`${apiUrl}/nfc/waste-analytics`);
      setData(res.data);
      CacheService.set("WASTE_ANALYTICS_CACHE", res.data).catch(() => {});
    } catch (err) {
      console.error("Error fetching waste analytics:", err);
      if (!data) {
        setError("Unable to load waste analytics from server.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const cached = await CacheService.get("WASTE_ANALYTICS_CACHE");
        if (cached) {
          setData(cached);
          setLoading(false);
          fetchWasteStats(true);
          return;
        }
      } catch (_) {}
      fetchWasteStats(false);
    })();
  }, []);

  const wastePct = data?.food_waste_percentage ?? 0;
  const accuracy = data?.attendance_accuracy ?? 100;
  const missedMeals = parseMealCount(data?.missed_meals, 0) ?? 0;
  const reservedCount = parseMealCount(data?.reserved_count, 0) ?? 0;
  const actualAttendance = parseMealCount(data?.actual_attendance, 0) ?? 0;
  const snacksVariance = parseMealCount(data?.snacks_variance, 0) ?? 0;

  const thresholdPct = Math.round(wasteThreshold * 100);
  const isWithinTarget = wastePct <= thresholdPct;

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
          {/* Frameless Top Header (Glowing Orange Dot + SYSTEM INTELLIGENCE + Waste Analytics + 48x48 Buttons) */}
          <View style={styles.navBar}>
            <View style={styles.navLeftWrap}>
              <View style={styles.navEyebrowRow}>
                <View style={styles.navAccentDot} />
                <Text style={styles.navEyebrowText}>SYSTEM INTELLIGENCE</Text>
              </View>
              <Text style={styles.navMainTitle} accessibilityRole="header">
                Waste Analytics
              </Text>
            </View>

            <View style={styles.navButtonsRow}>
              <TouchableOpacity
                style={styles.navCircleBtn}
                onPress={() => navigation?.goBack?.()}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Text style={styles.navArrowText}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navCircleBtn}
                onPress={() => fetchWasteStats(false)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Refresh waste analytics"
              >
                <Text style={styles.navRefreshText}>↻</Text>
              </TouchableOpacity>
            </View>
          </View>

          {error && !data ? (
            <GlassCard strong style={styles.stateCard}>
              <Text style={styles.errorText}>{error}</Text>
              <GoldButton
                title="Retry"
                variant="primary"
                onPress={() => fetchWasteStats(false)}
                accessibilityLabel="Retry loading waste analytics"
                style={styles.retryBtn}
              />
            </GlassCard>
          ) : loading ? (
            <GlassCard strong style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={smartMessGlassTheme.colors.warmOrange}
              />
              <Text style={styles.loadingText}>
                Computing food waste intelligence...
              </Text>
            </GlassCard>
          ) : (
            <>
              {/* 1. Floating Mess Efficiency Map Hero Card (Upper Porcelain over Orange Glow) */}
              <GlassCard style={styles.mapCard}>
                <View style={styles.mapHeaderRow}>
                  <View style={styles.mapTitleWrap}>
                    <Text style={styles.mapTitle}>Mess Efficiency Map</Text>
                    <Text style={styles.mapSubtitle}>
                      Multi-axis operational performance
                    </Text>
                  </View>
                  <View style={styles.realtimePill}>
                    <View style={styles.realtimeDot} />
                    <Text style={styles.realtimeText}>Realtime AI</Text>
                  </View>
                </View>

                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: smartMessGlassTheme.colors.warmOrange },
                      ]}
                    />
                    <Text style={styles.legendText}>This Week</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: "#5C2818" },
                      ]}
                    />
                    <Text style={[styles.legendText, { color: "#5C2818" }]}>
                      Last Week
                    </Text>
                  </View>
                </View>

                <HexRadarChart />
              </GlassCard>

              {/* 2. Floating Food Waste Percentage KPI & ElasticGlassSlider Card */}
              <GlassCard strong style={styles.kpiCard}>
                <View style={styles.kpiTopRow}>
                  <Text style={styles.kpiLabel}>FOOD WASTE PERCENTAGE</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      isWithinTarget
                        ? styles.statusBadgeOptimal
                        : styles.statusBadgeAlert,
                    ]}
                  >
                    <View
                      style={[
                        styles.statusBadgeDot,
                        {
                          backgroundColor: isWithinTarget
                            ? smartMessGlassTheme.colors.emerald
                            : smartMessGlassTheme.colors.vermilion,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color: isWithinTarget
                            ? smartMessGlassTheme.colors.emerald
                            : smartMessGlassTheme.colors.vermilion,
                        },
                      ]}
                    >
                      {wastePct === 0
                        ? "Optimal (Zero Waste)"
                        : isWithinTarget
                          ? "Within Target"
                          : "Above Threshold"}
                    </Text>
                  </View>
                </View>

                <View
                  style={styles.kpiValueRow}
                  accessibilityLabel={`Food waste percentage: ${wastePct} percent, ${
                    isWithinTarget ? "within target" : "above threshold"
                  }`}
                >
                  <Text
                    style={[
                      styles.kpiVal,
                      {
                        color: isWithinTarget
                          ? smartMessGlassTheme.colors.emerald
                          : smartMessGlassTheme.colors.vermilion,
                      },
                    ]}
                  >
                    {wastePct}%
                  </Text>
                  <Text
                    style={[
                      styles.targetCompareText,
                      {
                        color: isWithinTarget
                          ? smartMessGlassTheme.colors.emerald
                          : smartMessGlassTheme.colors.vermilion,
                      },
                    ]}
                  >
                    {wastePct === 0
                      ? "↓ 100% Target Met"
                      : `vs ${thresholdPct}% alert limit`}
                  </Text>
                </View>

                <View style={styles.formulaBox}>
                  <Text style={styles.formulaHeader}>FORMULA APPLIED</Text>
                  <Text style={styles.formulaText}>
                    ((Reserved [{reservedCount}] - Actual [{actualAttendance}]) / Reserved [{reservedCount}]) × 100
                  </Text>
                </View>

                {/* ElasticGlassSlider for Portion / Waste Alert Threshold */}
                <View style={styles.sliderSection}>
                  <View style={styles.sliderHeaderRow}>
                    <Text style={styles.sliderTitle}>Waste Alert Sensitivity</Text>
                    <View style={styles.thresholdChip}>
                      <Text style={styles.thresholdChipText}>{thresholdPct}%</Text>
                    </View>
                  </View>
                  <Text style={styles.sliderSub}>
                    Adjust target ceiling to simulate over-production alerts.
                  </Text>
                  <ElasticGlassSlider
                    value={wasteThreshold}
                    onChange={setWasteThreshold}
                    label="Alert Threshold"
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    style={styles.elasticSlider}
                  />
                  <View style={{ marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                    <Text style={styles.sliderSub}>Portion Headcount Buffer</Text>
                    <LiquidStepperPill
                      value={portionHeadcount}
                      onChange={setPortionHeadcount}
                      min={50}
                      max={1000}
                      step={25}
                      label="Portions"
                      accessibilityLabel="Adjust portion headcount buffer"
                    />
                  </View>
                </View>
              </GlassCard>

              {/* 3. Activity Log & Savings (All 4 Meal Windows: Breakfast, Lunch, Snacks, Dinner) */}
              <View style={styles.activitySection}>
                <GlassCard strong style={styles.activityHeaderBar}>
                  <Text style={styles.sectionTitle}>Activity Log & Savings</Text>
                  <Text style={styles.accuracySummary}>
                    {accuracy}% Accuracy
                  </Text>
                </GlassCard>

                {/* Breakfast Audit */}
                <GlassCard strong style={styles.mealDispatchCard}>
                  <View style={styles.mealDispatchLeft}>
                    <View style={styles.activityTimeBox}>
                      <Text style={styles.activityTime}>08:20 AM</Text>
                      <Text style={styles.activityPeriod}>MORNING</Text>
                    </View>
                    <View style={styles.activityContent}>
                      <Text style={styles.activityTitle}>Breakfast Audit</Text>
                      <Text style={styles.activityDesc}>
                        Reserved but absent: {missedMeals}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.badge, styles.badgeEmerald]}>
                    <Text
                      style={[
                        styles.activityBadgeText,
                        { color: smartMessGlassTheme.colors.emerald },
                      ]}
                    >
                      Accuracy: {accuracy}%
                    </Text>
                  </View>
                </GlassCard>

                {/* Lunch Allocation */}
                <GlassCard strong style={styles.mealDispatchCard}>
                  <View style={styles.mealDispatchLeft}>
                    <View style={styles.activityTimeBox}>
                      <Text style={styles.activityTime}>11:15 AM</Text>
                      <Text style={styles.activityPeriod}>NOON</Text>
                    </View>
                    <View style={styles.activityContent}>
                      <Text style={styles.activityTitle}>Lunch Allocation</Text>
                      <Text style={styles.activityDesc}>
                        AI demand forecast applied
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.badge, styles.badgeEmerald]}>
                    <Text
                      style={[
                        styles.activityBadgeText,
                        { color: smartMessGlassTheme.colors.emerald },
                      ]}
                    >
                      Optimized
                    </Text>
                  </View>
                </GlassCard>

                {/* Snacks Prep Check */}
                <GlassCard strong style={styles.mealDispatchCard}>
                  <View style={styles.mealDispatchLeft}>
                    <View style={styles.activityTimeBox}>
                      <Text style={styles.activityTime}>04:15 PM</Text>
                      <Text style={styles.activityPeriod}>EVENING</Text>
                    </View>
                    <View style={styles.activityContent}>
                      <Text style={styles.activityTitle}>Snacks Prep Check</Text>
                      <Text style={styles.activityDesc}>
                        Portion variance: {snacksVariance}%
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.badge, styles.badgePeach]}>
                    <Text
                      style={[
                        styles.activityBadgeText,
                        { color: "#5C2818" },
                      ]}
                    >
                      Balanced
                    </Text>
                  </View>
                </GlassCard>

                {/* Dinner Cutoff Dispatch */}
                <GlassCard strong style={styles.mealDispatchCard}>
                  <View style={styles.mealDispatchLeft}>
                    <View style={styles.activityTimeBox}>
                      <Text style={styles.activityTime}>06:30 PM</Text>
                      <Text style={styles.activityPeriod}>NIGHT</Text>
                    </View>
                    <View style={styles.activityContent}>
                      <Text style={styles.activityTitle}>
                        Dinner Cutoff Dispatch
                      </Text>
                      <Text style={styles.activityDesc}>
                        Cutoff SMS notifications synced
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.badge, styles.badgePeach]}>
                    <Text
                      style={[
                        styles.activityBadgeText,
                        { color: smartMessGlassTheme.colors.warmOrange },
                      ]}
                    >
                      Cutoff Run
                    </Text>
                  </View>
                </GlassCard>
              </View>

              {/* 4. Waste Optimization Tips Card */}
              <GlassCard strong style={styles.advisoryCard}>
                <View style={styles.advisoryHeaderRow}>
                  <View style={styles.advisoryIconBox} accessibilityElementsHidden>
                    <Text style={styles.advisoryIconGlyph}>💡</Text>
                  </View>
                  <Text style={styles.advisoryTitle}>Waste Optimization Tips</Text>
                </View>

                <View style={styles.tipRow}>
                  <View style={styles.tipDot} />
                  <Text style={styles.tipText}>
                    Use the AI demand forecasting tool to seed predictions based
                    on historical weekday trends.
                  </Text>
                </View>

                <View style={styles.tipRow}>
                  <View style={styles.tipDot} />
                  <Text style={styles.tipText}>
                    Consider reducing breakfast production margin if waste exceeds{" "}
                    {thresholdPct}% consistently.
                  </Text>
                </View>

                <View style={styles.tipRow}>
                  <View style={styles.tipDot} />
                  <Text style={styles.tipText}>
                    Students with high no-show ratios can be alerted
                    automatically via notifications.
                  </Text>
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
    minHeight: 54,
    gap: 12,
  },
  navLeftWrap: {
    flex: 1,
    gap: 2,
  },
  navEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  navAccentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
  },
  navEyebrowText: {
    color: "#5C2818",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  navMainTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  navButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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

  // Header Card (Upper Porcelain)
  headerCard: {
    padding: 20,
    gap: 10,
  },
  badgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgePill: {
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeText: {
    color: smartMessGlassTheme.colors.warmOrange,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  realtimePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: smartMessGlassTheme.colors.greenPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  realtimeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: smartMessGlassTheme.colors.emerald,
  },
  realtimeText: {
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

  // State Cards
  stateCard: {
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  errorText: {
    color: smartMessGlassTheme.colors.vermilion,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  retryBtn: {
    minWidth: 120,
  },

  // KPI Card (Lower Porcelain, Flattened)
  kpiCard: {
    padding: 20,
    gap: 10,
  },
  kpiTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  kpiLabel: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeOptimal: {
    backgroundColor: smartMessGlassTheme.colors.greenPillBg,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
  },
  statusBadgeAlert: {
    backgroundColor: smartMessGlassTheme.colors.redPillBg,
    borderColor: smartMessGlassTheme.colors.redPillBorder,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  kpiValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
  },
  kpiVal: {
    fontSize: 36,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  targetCompareText: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  formulaBox: {
    backgroundColor: "rgba(255, 255, 255, 0.56)",
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    padding: 14,
    gap: 4,
  },
  formulaHeader: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  formulaText: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },

  // Slider Section inside KPI Card
  sliderSection: {
    gap: 8,
    paddingTop: 4,
  },
  sliderHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sliderTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  thresholdChip: {
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  thresholdChipText: {
    color: smartMessGlassTheme.colors.warmOrange,
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  sliderSub: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  elasticSlider: {
    alignSelf: "center",
    marginTop: 2,
  },

  // Radar Chart Card
  mapCard: {
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  mapHeaderRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  mapTitleWrap: {
    flex: 1,
    gap: 2,
  },
  mapTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 17,
    fontWeight: "800",
  },
  mapSubtitle: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 12,
  },
  legendRow: {
    flexDirection: "row",
    alignSelf: "flex-start",
    gap: 16,
    marginBottom: 24,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "700",
  },
  radarContainer: {
    width: 170,
    height: 170,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 24,
    position: "relative",
  },
  radarRing: {
    position: "absolute",
    borderWidth: 1,
  },
  radarCenterDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
    position: "absolute",
  },
  radarSpoke: {
    position: "absolute",
    width: 170,
    height: 1,
    backgroundColor: "rgba(26, 25, 24, 0.12)",
  },
  radarLabel: {
    position: "absolute",
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  polygonOutline: {
    width: 112,
    height: 112,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: smartMessGlassTheme.colors.warmOrange,
    backgroundColor: "rgba(232, 83, 30, 0.12)",
    transform: [{ rotate: "30deg" }],
  },
  dataNode: {
    position: "absolute",
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },

  // Activity Log & 4-Meal Cutoff Dispatch Cards
  activitySection: {
    gap: 10,
  },
  activityHeaderBar: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  accuracySummary: {
    color: smartMessGlassTheme.colors.emerald,
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  mealDispatchCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  mealDispatchLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  activityTimeBox: {
    width: 72,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    alignItems: "center",
    gap: 2,
  },
  activityTime: {
    color: "#5C2818",
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  activityPeriod: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  activityContent: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  activityDesc: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  badge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeEmerald: {
    backgroundColor: smartMessGlassTheme.colors.greenPillBg,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
  },
  badgePeach: {
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
  },
  activityBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  // Tips Card
  advisoryCard: {
    padding: 20,
    gap: 10,
  },
  advisoryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 2,
  },
  advisoryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  advisoryIconGlyph: {
    fontSize: 20,
  },
  advisoryTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: smartMessGlassTheme.colors.warmOrange,
    marginTop: 7,
  },
  tipText: {
    flex: 1,
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
});

export default WasteAnalyticsScreen;
