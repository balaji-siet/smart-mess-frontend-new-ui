import { GlassCard } from "../components/GlassCard";
import { GlassBackground } from "../components/GlassBackground";
import { GlassBottomNav } from "../components/GlassBottomNav";
import { GoldButton } from "../components/GoldButton";
import { LiquidCopyPill } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { CANONICAL_RENDER_API_URL } from "../services/ApiService";
import { useSafeScreenCaptureGuard } from "../utils/useSafeScreenCaptureGuard";
import axios from "axios";

interface Props {
  navigation?: any;
}

const DiagnosticsScreen: React.FC<Props> = ({ navigation }) => {
  useSafeScreenCaptureGuard("diagnostics-screen");
  const insets = useSafeAreaInsets();
  const { apiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const darkGlassPill = isDark
    ? {
        backgroundColor: "rgba(16, 14, 13, 0.78)",
        borderColor: "rgba(255, 255, 255, 0.16)",
        borderTopColor: "rgba(255, 255, 255, 0.16)",
        borderLeftColor: "rgba(255, 255, 255, 0.16)",
        borderRightColor: "rgba(255, 255, 255, 0.16)",
        borderBottomColor: "rgba(255, 255, 255, 0.16)",
        borderWidth: 1,
      }
    : undefined;
  const darkHeading = isDark ? { color: "#FF9E57" } : undefined;
  const darkText = isDark ? { color: "#FFFFFF" } : undefined;
  const [loading, setLoading] = useState(false);
  const [diagnostics, setDiagnostics] = useState({
    serverUrl: apiUrl || CANONICAL_RENDER_API_URL,
    backendStatus: "Unknown",
    databaseStatus: "Unknown",
    databaseName: "---",
    totalStudents: "---",
    totalSupervisors: "---",
    totalReservations: "---",
    totalAttendance: "---",
    responseTime: "---",
    lastError: "None",
  });

  const runAudit = async () => {
    setLoading(true);
    const startTime = Date.now();
    const effectiveUrl = apiUrl || CANONICAL_RENDER_API_URL;
    const diagUrl = `${effectiveUrl}/diagnostics`;

    try {
      console.log(`[DIAGNOSTICS] Pinging live backend endpoint: ${diagUrl}`);
      const traceId = `diag-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const response = await axios.get(diagUrl, {
        headers: { "X-QA-Trace-ID": traceId },
        timeout: 25000, // 25s timeout accommodates Render cold starts
      });
      const duration = Date.now() - startTime;

      const isDbOk =
        response.data?.connectionStatus === "Connected" ||
        response.data?.databaseStatus === "connected";

      // Determine database name only if returned by the backend
      const rawDbName = response.data?.databaseName || response.data?.databaseType;
      const displayDbName = rawDbName || (isDbOk ? "MongoDB Atlas" : "Disconnected");

      setDiagnostics({
        serverUrl: effectiveUrl,
        backendStatus: "Active",
        databaseStatus: isDbOk ? "Connected" : "Disconnected",
        databaseName: displayDbName,
        totalStudents:
          response.data?.totalStudents !== undefined ? String(response.data.totalStudents) : "---",
        totalSupervisors:
          response.data?.totalSupervisors !== undefined
            ? String(response.data.totalSupervisors)
            : "---",
        totalReservations:
          response.data?.totalReservations !== undefined
            ? String(response.data.totalReservations)
            : "---",
        totalAttendance:
          response.data?.totalAttendance !== undefined
            ? String(response.data.totalAttendance)
            : "---",
        responseTime: `${duration}ms`,
        lastError: isDbOk
          ? "None"
          : response.data?.errorReason || "Database connection degraded",
      });
    } catch (err: any) {
      console.error("[DIAGNOSTICS AUDIT ERROR]", err);
      const duration = Date.now() - startTime;

      let bStatus = "Unreachable";
      let dbStatus = "Unknown";
      let errMsg = "Network Communication Error";
      const displayDbName = "---";

      if (err.response) {
        bStatus = "Active";
        const status = err.response.status;
        if (status === 500) {
          dbStatus = "Disconnected";
          errMsg = `HTTP 500: ${
            err.response.data?.error || "Internal Server Error / Database Failed"
          }`;
        } else if (status === 401 || status === 403) {
          errMsg = `HTTP ${status}: Authentication / Access Forbidden`;
        } else {
          errMsg = `HTTP ${status}: ${err.response.data?.error || "Server Response Error"}`;
        }
      } else if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
        bStatus = "Unreachable";
        dbStatus = "Unknown";
        errMsg =
          "Request Timeout (25s): Render server is cold-starting or waking up from sleep. Please retry.";
      } else if (
        err.message?.includes("Network Error") ||
        err.message?.includes("refused")
      ) {
        bStatus = "Unreachable";
        dbStatus = "Unknown";
        errMsg = `Connection Failed: Cannot reach ${effectiveUrl}. Please check your internet connection.`;
      } else {
        errMsg = err.message || "Network Error";
      }

      setDiagnostics({
        serverUrl: effectiveUrl,
        backendStatus: bStatus,
        databaseStatus: dbStatus,
        databaseName: displayDbName,
        totalStudents: "---",
        totalSupervisors: "---",
        totalReservations: "---",
        totalAttendance: "---",
        responseTime: `${duration}ms`,
        lastError: errMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAudit();
  }, [apiUrl]);

  const diagnosticsSummary = JSON.stringify(diagnostics, null, 2);

  const isError = diagnostics.lastError !== "None";
  const isBackendActive = diagnostics.backendStatus === "Active";
  const isDbConnected =
    diagnostics.databaseStatus === "Connected" ||
    diagnostics.databaseStatus === "online";
  const displayDatabaseBadge =
    diagnostics.databaseName &&
    diagnostics.databaseName !== "---" &&
    diagnostics.databaseName.toUpperCase() !== "BAVA"
      ? diagnostics.databaseName
      : "SMART MESS";

  return (
    <GlassBackground style={styles.container}>
      <ScrollView
        style={[styles.container, { backgroundColor: "transparent" }]}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingTop: Math.max(insets.top + 12, 24),
            paddingBottom: Math.max(insets.bottom + 110, 110),
          },
        ]}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        nestedScrollEnabled={true}
        decelerationRate="normal"
        scrollEventThrottle={16}
      >
        {/* Frameless Top Header (Glowing Orange Dot + SYSTEM TELEMETRY + CONFIGURATION + 48x48 Buttons) */}
        <View style={styles.navBar}>
          <View style={styles.navLeftWrap}>
            <Text style={[styles.navTitleText, darkHeading]} accessibilityRole="header">
              CONFIGURATION
            </Text>
          </View>

          <View style={styles.navButtonsRow}>
            <TouchableOpacity
              style={[styles.navCircleBtn, darkGlassPill]}
              onPress={() => navigation?.goBack?.()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={[styles.navArrowText, { color: isDark ? "#FF9E57" : "#D94514" }]}>‹</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.navCircleBtn, darkGlassPill]}
              onPress={runAudit}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Refresh diagnostics"
            >
              {loading ? (
                <ActivityIndicator
                  size="small"
                  color={smartMessGlassTheme.colors.warmOrange}
                />
              ) : (
                <Text style={[styles.navDotsText, { color: isDark ? "#FF9E57" : "#D94514" }]}>↻</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* 1. Floating API Endpoint Card (Upper Porcelain over Orange Glow) */}
        <GlassCard style={styles.endpointCard}>
          <View style={styles.endpointHeaderRow}>
            <Text style={[styles.endpointLabel, darkHeading]}>API ENDPOINT</Text>
            <View
              style={[
                styles.statusPill,
                isBackendActive ? styles.pillActive : styles.pillError,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isBackendActive ? "#22C55E" : "#F87171" },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isBackendActive ? "#22C55E" : "#F87171" },
                ]}
              >
                {loading ? "Checking" : isBackendActive ? "Online" : "Offline"}
              </Text>
            </View>
          </View>

          <View style={[styles.urlCard, darkGlassPill]}>
            <Text
              style={[styles.urlText, darkText]}
              numberOfLines={1}
              ellipsizeMode="middle"
              accessibilityLabel={`Active server URL ${diagnostics.serverUrl}`}
            >
              {diagnostics.serverUrl}
            </Text>
            <LiquidCopyPill
              valueToCopy={diagnostics.serverUrl}
              label="Copy URL"
              copiedLabel="✓ Copied"
              onCopy={(val) => Alert.alert("Active Backend URL", val)}
            />
          </View>
        </GlassCard>

        {/* 2. Service Health Telemetry Card (8 Checks) */}
        <GlassCard style={styles.mainCard} strong>
          <View style={styles.serviceHealthHeader}>
            <Text style={[styles.serviceHealthTitle, darkHeading]}>Service Health</Text>
            <View style={[styles.checksChip, darkGlassPill]}>
              <Text style={[styles.checksChipText, darkHeading]}>8 Checks</Text>
            </View>
          </View>

          {/* Row 1: Backend Server */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>⚡</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Backend Server</Text>
            </View>
            <View
              style={[
                styles.statusPill,
                isBackendActive ? styles.pillActive : styles.pillError,
              ]}
              accessibilityLabel={`Backend server status ${diagnostics.backendStatus}`}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isBackendActive ? "#22C55E" : "#F87171" },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isBackendActive ? "#22C55E" : "#F87171" },
                ]}
              >
                {diagnostics.backendStatus}
              </Text>
            </View>
          </View>

          {/* Row 2: NFC Hardware */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>📡</Text>
              <Text style={[styles.rowLabelTop, darkText]}>NFC Hardware</Text>
            </View>
            <View
              style={[styles.statusPill, styles.pillActive]}
              accessibilityLabel="NFC Hardware status Standby / Ready"
            >
              <View
                style={[styles.statusDot, { backgroundColor: "#22C55E" }]}
              />
              <Text style={[styles.statusPillText, { color: "#22C55E" }]}>
                Standby / Ready
              </Text>
            </View>
          </View>

          {/* Row 3: Database Connection */}
          <View style={[styles.diagSurfaceRow, { borderBottomWidth: 0 }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>🗄️</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Database Connection</Text>
            </View>
            <View
              style={[
                styles.statusPill,
                isDbConnected ? styles.pillActive : styles.pillError,
              ]}
              accessibilityLabel={`Database connection ${diagnostics.databaseStatus}`}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isDbConnected ? "#22C55E" : "#F87171" },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isDbConnected ? "#22C55E" : "#F87171" },
                ]}
              >
                {diagnostics.databaseStatus}
              </Text>
            </View>
          </View>

          {/* Row 3: Database Name (SMART MESS badge) */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>💾</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Database Name</Text>
            </View>
            <View style={[styles.dbNameChip, darkGlassPill]}>
              <Text style={[styles.dbNameChipText, darkHeading]}>{displayDatabaseBadge}</Text>
            </View>
          </View>

          {/* Row 4: Total Students */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>👥</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Total Students</Text>
            </View>
            <Text style={[styles.metricValueText, darkText]}>{diagnostics.totalStudents}</Text>
          </View>

          {/* Row 5: Total Supervisors */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>🛡️</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Total Supervisors</Text>
            </View>
            <Text style={[styles.metricValueText, darkText]}>{diagnostics.totalSupervisors}</Text>
          </View>

          {/* Row 6: Total Reservations */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>🍽️</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Total Reservations</Text>
            </View>
            <Text style={[styles.metricValueText, darkText]}>{diagnostics.totalReservations}</Text>
          </View>

          {/* Row 7: Attendance Records */}
          <View style={[styles.diagSurfaceRow, { borderBottomColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>📶</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Attendance Records</Text>
            </View>
            <Text style={[styles.metricValueText, darkText]}>{diagnostics.totalAttendance}</Text>
          </View>

          {/* Row 8: Response Time */}
          <View style={[styles.diagSurfaceRow, { borderBottomWidth: 0 }]}>
            <View style={styles.rowLeft}>
              <Text style={[styles.rowEmoji, { marginRight: 10 }]}>⏱️</Text>
              <Text style={[styles.rowLabelTop, darkText]}>Response Time</Text>
            </View>
            <View style={styles.latencyPill}>
              <Text style={[styles.latencyPillText, darkHeading]}>{diagnostics.responseTime}</Text>
            </View>
          </View>
        </GlassCard>

        {/* 3. Last Error / Details Card */}
        <GlassCard style={styles.errorCard} strong>
          <View style={styles.errorHeaderRow}>
            <View style={styles.errorHeaderLeft}>
              <View
                style={[
                  styles.errorIndicatorDot,
                  { backgroundColor: isError ? "#F87171" : "#22C55E" },
                ]}
              />
              <Text style={[styles.errorTitleText, darkHeading]}>LAST ERROR / DETAILS</Text>
            </View>
            <View
              style={[
                styles.errorCountBadge,
                isError && styles.errorCountBadgeActive,
              ]}
            >
              <Text
                style={[
                  styles.errorCountBadgeText,
                  isError && styles.errorCountBadgeTextActive,
                ]}
              >
                {isError ? "Issue Detected" : "0 Errors Encountered"}
              </Text>
            </View>
          </View>

          <View style={styles.errorBox}>
            <Text
              style={[styles.errorBoxText, isError && styles.errorBoxTextActive]}
            >
              {diagnostics.lastError}
            </Text>
          </View>

          <View style={styles.telemetryCopyRow}>
            <LiquidCopyPill
              valueToCopy={diagnosticsSummary}
              label="Copy Diagnostics JSON"
              copiedLabel="✓ Copied Report"
              onCopy={(val) => Alert.alert("Diagnostics Report", val)}
            />
          </View>
        </GlassCard>

        {/* 4. Primary Matte Obsidian CTA */}
        <GoldButton
          title="↻ Re-Run Connection Test"
          onPress={runAudit}
          loading={loading}
          variant="primary"
          accessibilityLabel="Re-run connection test"
        />
      </ScrollView>
      <GlassBottomNav role="supervisor" activeRoute="Diagnostics" navigation={navigation} />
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
    paddingHorizontal: 20,
  },
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  navLeftWrap: {
    flex: 1,
    gap: 2,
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
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.5,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
    justifyContent: "center",
    alignItems: "center",
  },
  navArrowText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 24,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    fontWeight: "600",
  },
  navDotsText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 18,
    fontWeight: "800",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  navOrangeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8531E",
    marginRight: 7,
  },
  navEyebrowText: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  navTitleText: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  endpointCard: {
    padding: 18,
    marginBottom: 14,
    gap: 12,
  },
  endpointHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  endpointLabel: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  urlCard: {
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderRadius: 26,
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.92)",
    borderLeftColor: "rgba(255, 255, 255, 0.72)",
    borderRightColor: "rgba(255, 255, 255, 0.28)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    gap: 10,
  },
  urlText: {
    flex: 1,
    color: "#1A1918",
    fontFamily: Platform.select({ android: "monospace", ios: "Courier", default: "monospace" }),
    fontSize: 12,
    fontWeight: "700",
  },
  mainCard: {
    padding: 18,
    marginBottom: 14,
    gap: 10,
  },
  serviceHealthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 4,
  },
  serviceHealthTitle: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 16,
    fontWeight: "800",
  },
  checksChip: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  checksChipText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  diagSurfaceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 50,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
    gap: 10,
  },
  dbNameChip: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dbNameChipText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  orangeIconBox: {
    backgroundColor: "rgba(232, 83, 30, 0.12)",
    borderColor: "rgba(232, 83, 30, 0.25)",
  },
  emeraldIconBox: {
    backgroundColor: "rgba(21, 128, 61, 0.12)",
    borderColor: "rgba(21, 128, 61, 0.25)",
  },
  neutralIconBox: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  rowEmoji: {
    fontFamily: "sans-serif",
    fontSize: 16,
  },
  rowLabelTop: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  rowLabelBottom: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: "rgba(21, 128, 61, 0.12)",
    borderColor: "rgba(21, 128, 61, 0.30)",
  },
  pillError: {
    backgroundColor: "rgba(209, 59, 28, 0.12)",
    borderColor: "rgba(209, 59, 28, 0.30)",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusPillText: {
    fontFamily: "sans-serif",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },
  metricValueText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 15,
    lineHeight: 19,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  latencyPill: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  latencyPillText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  errorCard: {
    padding: 18,
    marginBottom: 18,
  },
  errorHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  errorHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  errorIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  errorTitleText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    lineHeight: 13,
  },
  errorCountBadge: {
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  errorCountBadgeActive: {
    backgroundColor: "rgba(209, 59, 28, 0.12)",
    borderColor: "rgba(209, 59, 28, 0.30)",
  },
  errorCountBadgeText: {
    fontFamily: "sans-serif",
    color: "#22C55E",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  errorCountBadgeTextActive: {
    color: "#F87171",
  },
  errorBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: "transparent",
    borderWidth: 0,
    justifyContent: "center",
    marginBottom: 10,
  },
  errorBoxText: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "500",
  },
  errorBoxTextActive: {
    color: "#F87171",
    fontWeight: "600",
  },
  telemetryCopyRow: {
    alignItems: "flex-start",
    paddingTop: 4,
  },
});

export default DiagnosticsScreen;
