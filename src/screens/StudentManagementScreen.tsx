import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import ApiService from "../services/ApiService";
import CacheService from "../services/CacheService";
import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { LiquidSearchBar, LiquidSegmentedTabs, LiquidCopyPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { parseMealCount } from "../utils/countUtils";

const HOSTEL_TABS = [
  { key: "all", label: "All Blocks" },
  { key: "A-Block", label: "A-Block" },
  { key: "B-Block", label: "B-Block" },
];

interface StudentItem {
  _id?: string;
  id?: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block?: string;
  points?: number;
  status?: string;
  email?: string;
  nfc_card_id?: string | null;
}

interface Props {
  navigation?: any;
}

export const StudentManagementScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl } = useAuth();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [search, setSearch] = useState("");
  const [hostelFilter, setHostelFilter] = useState<"all" | "A-Block" | "B-Block">("all");
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = async (silent = false) => {
    try {
      if (!silent && students.length === 0) setLoading(true);
      setError(null);
      const res = await ApiService.get(`${apiUrl}/students`);
      if (Array.isArray(res.data)) {
        setStudents(res.data);
        CacheService.set("STUDENTS_CACHE", res.data).catch(() => {});
      }
    } catch (err) {
      console.error("Fetch students error:", err);
      if (students.length === 0) {
        setError("Unable to load student directory from server.");
      }
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const cached = await CacheService.get<StudentItem[]>("STUDENTS_CACHE");
        if (cached && Array.isArray(cached) && cached.length > 0) {
          setStudents(cached);
          setLoading(false);
          fetchStudents(true);
          return;
        }
      } catch (_) {}
      fetchStudents(false);
    })();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStudents(false);
  };

  const query = search.trim().toLowerCase();
  const filtered = students.filter((s) => {
    const hostelVal = (s.hostel_block || "A-Block").toLowerCase();
    const matchesHostel =
      hostelFilter === "all" || hostelVal.includes(hostelFilter.toLowerCase());
    if (!matchesHostel) return false;
    if (!query) return true;
    return (
      (s.name && s.name.toLowerCase().includes(query)) ||
      (s.roll_number && s.roll_number.toLowerCase().includes(query)) ||
      (s.department && s.department.toLowerCase().includes(query)) ||
      (s.hostel_block && s.hostel_block.toLowerCase().includes(query))
    );
  });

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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={smartMessGlassTheme.colors.warmOrange}
            />
          }
        >
          {/* Frameless Top Header (Glowing Orange Dot + SUPERVISOR DIRECTORY + Student Directory + 48x48 Buttons) */}
          <View style={styles.navBar}>
            <View style={styles.navLeftWrap}>
              <View style={styles.titleRow}>
                <View style={styles.navAccentDot} />
                <Text style={styles.navEyebrowText}>SUPERVISOR DIRECTORY</Text>
              </View>
              <Text style={styles.navMainTitle} accessibilityRole="header">
                Student Directory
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
                onPress={onRefresh}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Refresh student directory"
              >
                <Text style={styles.navRefreshText}>↻</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 1. Floating Roster Summary Card (Upper Porcelain over Orange Glow) */}
          <GlassCard style={styles.headerCard}>
            <View style={styles.rosterSummaryRow}>
              <View style={styles.rosterTitleWrap}>
                <Text style={styles.headerTitle}>Student Directory & Roster</Text>
                <Text style={styles.countLabel}>Total Registered Active</Text>
              </View>
              <View
                style={styles.countBadge}
                accessibilityLabel={`Total registered students: ${students.length}`}
              >
                <Text style={styles.countBadgeText}>{students.length}</Text>
              </View>
            </View>

            <LiquidSegmentedTabs
              tabs={HOSTEL_TABS}
              activeKey={hostelFilter}
              onChange={(key) => setHostelFilter(key as "all" | "A-Block" | "B-Block")}
              accessibilityLabel="Filter by hostel block"
            />
          </GlassCard>

          {/* 2. SDF LiquidSearchBar with rising match count badge */}
          <LiquidSearchBar
            value={search}
            onChangeText={setSearch}
            matchCount={filtered.length}
            placeholder="Search by name, roll no, or hostel..."
            accessibilityLabel="Search students by name, roll number, or hostel"
          />

          {error && students.length === 0 ? (
            <GlassCard strong style={styles.stateCard}>
              <Text style={styles.errorText}>{error}</Text>
              <GoldButton
                title="Retry"
                variant="primary"
                onPress={() => fetchStudents(false)}
                accessibilityLabel="Retry loading student directory"
                style={styles.stateBtn}
              />
            </GlassCard>
          ) : loading ? (
            <GlassCard strong style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={smartMessGlassTheme.colors.warmOrange}
              />
              <Text style={styles.loadingText}>Loading student directory...</Text>
            </GlassCard>
          ) : filtered.length === 0 ? (
            <GlassCard strong style={styles.stateCard}>
              <Text style={styles.emptyTitle}>No Matching Students</Text>
              <Text style={styles.emptyText}>
                {query || hostelFilter !== "all"
                  ? "Try another name, roll number, or hostel block."
                  : "No student records are currently registered."}
              </Text>
              {(query.length > 0 || hostelFilter !== "all") && (
                <GoldButton
                  title="Clear Filters"
                  variant="secondary"
                  onPress={() => {
                    setSearch("");
                    setHostelFilter("all");
                  }}
                  accessibilityLabel="Clear student search and hostel filters"
                  style={styles.stateBtn}
                />
              )}
            </GlassCard>
          ) : (
            <View style={styles.studentCardsStack}>
              {filtered.map((std, idx) => {
                const initial = (std.name || std.roll_number || "S")[0].toUpperCase();
                const isActive = (std.status || "active").toLowerCase() === "active";
                const pointsCount = parseMealCount(std.points, 0) ?? 0;

                return (
                  <GlassCard
                    key={std.roll_number || std.id || std._id || idx}
                    strong
                    style={styles.studentCard}
                    accessibilityLabel={`${std.name || std.roll_number || "Student"}, roll ${std.roll_number || "unassigned"}, department ${std.department || "General"}, hostel ${std.hostel_block || "A-Block"}, ${pointsCount} points, ${isActive ? "Active" : "Inactive"}`}
                  >
                    {/* Header Row */}
                    <View style={styles.cardHeader}>
                      <View style={styles.avatarRing}>
                        <Text style={styles.avatarText}>{initial}</Text>
                      </View>

                      <View style={styles.studentDetails}>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {std.name || std.roll_number || "Student"}
                        </Text>
                        <Text style={styles.studentRoll} numberOfLines={1}>
                          {std.roll_number || "No Roll Number"}
                        </Text>
                        {std.roll_number ? (
                          <View style={{ marginTop: 6, alignSelf: "flex-start" }}>
                            <LiquidCopyPill
                              valueToCopy={std.roll_number}
                              label="Copy ID"
                              copiedLabel="✓ Copied"
                            />
                          </View>
                        ) : null}
                        <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                          <Text style={{ fontSize: 11, fontWeight: "600", color: "#64748B" }}>
                            NFC UID: {std.nfc_card_id ? std.nfc_card_id : "Unassigned"}
                          </Text>
                          {std.nfc_card_id ? (
                            <LiquidCopyPill
                              valueToCopy={std.nfc_card_id}
                              label="Copy NFC"
                              copiedLabel="✓ Copied"
                            />
                          ) : null}
                        </View>
                      </View>

                      <View
                        style={[
                          styles.statusPill,
                          !isActive && styles.statusPillInactive,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor: isActive
                                ? smartMessGlassTheme.colors.emerald
                                : smartMessGlassTheme.colors.warmOrange,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            !isActive && styles.statusPillTextInactive,
                          ]}
                        >
                          {isActive ? "ACTIVE" : "INACTIVE"}
                        </Text>
                      </View>
                    </View>

                    {/* 3-Column Meta Info Grid (DEPT / HOSTEL / POINTS) */}
                    <View style={styles.metaGrid}>
                      <View style={styles.metaTile}>
                        <Text style={styles.metaLabel}>DEPT</Text>
                        <Text
                          style={styles.metaValue}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {std.department || "General"}
                        </Text>
                      </View>

                      <View style={styles.metaTile}>
                        <Text style={styles.metaLabel}>HOSTEL</Text>
                        <Text style={styles.metaValue} numberOfLines={1}>
                          {std.hostel_block || "A-Block"}
                        </Text>
                      </View>

                      <View style={[styles.metaTile, styles.pointsTile]}>
                        <Text style={styles.pointsLabel}>POINTS</Text>
                        <Text style={styles.pointsValue} numberOfLines={1}>
                          🏆 {pointsCount} XP
                        </Text>
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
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
  titleRow: {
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
    gap: 14,
  },
  rosterSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rosterTitleWrap: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  countLabel: {
    color: "#5C2818",
    fontSize: 13,
    fontWeight: "500",
  },
  countBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.90)",
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  countBadgeText: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  // State Cards (Loading / Empty / Error)
  stateCard: {
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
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
  emptyTitle: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  emptyText: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  stateBtn: {
    marginTop: 4,
    minWidth: 140,
  },

  // Student Directory Cards (Detached Lower Porcelain Cards)
  studentCardsStack: {
    gap: 12,
  },
  studentCard: {
    padding: 18,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#5C2818",
    fontSize: 17,
    fontWeight: "800",
  },
  studentDetails: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  studentRoll: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderWidth: 1,
    borderColor: smartMessGlassTheme.colors.greenPillBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  statusPillInactive: {
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    color: smartMessGlassTheme.colors.emerald,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  statusPillTextInactive: {
    color: smartMessGlassTheme.colors.warmOrange,
  },

  // 3-Column Meta Grid
  metaGrid: {
    flexDirection: "row",
    gap: 8,
  },
  metaTile: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.56)",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: smartMessGlassTheme.colors.snellRimStart,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 3,
  },
  pointsTile: {
    backgroundColor: smartMessGlassTheme.colors.goldPillBg,
    borderColor: smartMessGlassTheme.colors.goldPillBorder,
  },
  metaLabel: {
    color: smartMessGlassTheme.colors.textSecondary,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  metaValue: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 12.5,
    fontWeight: "700",
  },
  pointsLabel: {
    color: "#5C2818",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  pointsValue: {
    color: smartMessGlassTheme.colors.textPrimary,
    fontSize: 12.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
});

export default StudentManagementScreen;
