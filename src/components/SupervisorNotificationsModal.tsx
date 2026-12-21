import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import { useReducedMotion } from "react-native-reanimated";
import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatSyncTimestamp } from "../utils/dateUtils";
import { GoldButton } from "./GoldButton";
import { LiquidSegmentedTabs } from "./liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { safeHaptics } from "../utils/haptics";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  target_audience?: string;
  created_at?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onNotificationCountChange?: (count: number) => void;
}

export const SupervisorNotificationsModal: React.FC<Props> = ({
  visible,
  onClose,
  onNotificationCountChange,
}) => {
  const reducedMotion = useReducedMotion();
  const { apiUrl, token } = useAuth();
  const { isDark, colors } = useTheme();
  const [activeTab, setActiveTab] = useState<"feed" | "broadcast">("broadcast");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"supervisors" | "all" | "students">("supervisors");
  const [dispatchStatusText, setDispatchStatusText] = useState<string | null>(null);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await axios.get(`${apiUrl}/notifications`, { headers, timeout: 8000 });
      if (Array.isArray(res.data)) {
        setNotifications(res.data);
        if (onNotificationCountChange) {
          onNotificationCountChange(res.data.length);
        }
      }
    } catch (err: any) {
      console.warn("Failed to fetch supervisor notifications:", err?.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fetchNotifications();
    }
  }, [visible]);

  const handleSendNotice = async () => {
    if (!title.trim()) {
      Alert.alert("Validation Error", "Please enter a title for the notice.");
      return;
    }
    if (!message.trim()) {
      Alert.alert("Validation Error", "Please enter a message description.");
      return;
    }

    setSending(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      await axios.post(
        `${apiUrl}/notifications/create`,
        {
          title: title.trim(),
          message: message.trim(),
          target_audience: audience,
        },
        { headers, timeout: 8000 }
      );

      setDispatchStatusText(`Notice dispatched to ${audience.toUpperCase()}.`);
      Alert.alert("Notice Dispatched", "Your operational notice was posted successfully.");
      setTitle("");
      setMessage("");
      setActiveTab("feed");
      fetchNotifications();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || "Failed to dispatch notice.";
      Alert.alert("Dispatch Error", msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalOverlay}
      >
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: isDark ? "rgba(10, 8, 7, 0.72)" : "rgba(255, 248, 242, 0.72)" },
          ]}
        />
        <MotiView
          from={
            reducedMotion
              ? { opacity: 1, scale: 1, translateY: 0 }
              : { opacity: 0, scale: 0.94, translateY: 10 }
          }
          animate={{ opacity: 1, scale: 1, translateY: 0 }}
          transition={{ type: "timing", duration: reducedMotion ? 0 : 240 }}
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.cardLower,
              borderTopColor: colors.inputBorder,
              borderLeftColor: colors.inputBorder,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: isDark ? "rgba(16, 14, 13, 0.84)" : "rgba(255, 255, 255, 0.72)" },
            ]}
          />
          <LinearGradient
            colors={[
              "rgba(255, 255, 255, 0.08)",
              "rgba(255, 255, 255, 0.0)",
              "rgba(217, 119, 69, 0.14)",
            ]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                Supervisor Notifications
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.closeCircleBtn, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}
              onPress={onClose}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
            >
              <Text style={[styles.closeIcon, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Floating Hero Broadcast Card */}
          <View style={[styles.heroBroadcastCard, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}>
            <View style={styles.iconBox}>
              <Text style={styles.megaphoneEmoji}>📣</Text>
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>Operational Broadcasts</Text>
              <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                Operational broadcasts & mess alert logs
              </Text>
            </View>
          </View>

          {/* Segmented Mode Switcher */}
          <LiquidSegmentedTabs
            tabs={[
              { key: "feed", label: `Active Notices (${notifications.length})` },
              { key: "broadcast", label: "+ New Notice" },
            ]}
            activeKey={activeTab}
            onChange={(key) => {
              safeHaptics.selection();
              setActiveTab(key as "feed" | "broadcast");
            }}
            accessibilityLabel="Notification views"
            style={{ marginBottom: 14 }}
          />

          {/* Body Section */}
          {activeTab === "feed" ? (
            <View style={styles.feedContainer}>
              <View style={styles.feedControls}>
                <View style={styles.feedTitleWrap}>
                  <Text style={[styles.feedPanelTitle, { color: colors.textPrimary }]}>Dispatched Alert Logs</Text>
                </View>
                <TouchableOpacity
                  style={[styles.refreshBtn, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}
                  onPress={fetchNotifications}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh Feed"
                >
                  <Text style={[styles.refreshBtnText, { color: isDark ? "#FF9E57" : "#D94514" }]}>↻ Refresh</Text>
                </TouchableOpacity>
              </View>

              {loading ? (
                <View style={styles.centerContainer}>
                  <ActivityIndicator size="large" color={smartMessGlassTheme.colors.warmOrange} />
                  <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Fetching active broadcasts...</Text>
                </View>
              ) : notifications.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <View style={[styles.emptyIconCircle, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}>
                    <Text style={styles.emptyEmoji}>📭</Text>
                  </View>
                  <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Active Notices</Text>
                  <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                    Create a new notice to broadcast operational updates to staff or students.
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
                  {notifications.map((item) => (
                    <View key={item.id} style={[styles.noticeCard, { backgroundColor: colors.secondaryPillBg, borderColor: colors.hairline }]}>
                      <View style={styles.noticeCardHeader}>
                        <Text style={[styles.noticeTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <View style={styles.audienceBadge}>
                          <Text style={[styles.audienceBadgeText, { color: isDark ? "#FF9E57" : "#D94514" }]}>
                            {(item.target_audience || "all").toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.noticeMessage, { color: colors.textSecondary }]}>{item.message}</Text>
                      {item.created_at && (
                        <Text style={[styles.noticeDate, { color: colors.textMuted }]}>
                          🕒 {formatSyncTimestamp(item.created_at)}
                        </Text>
                      )}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          ) : (
            <ScrollView
              style={styles.broadcastForm}
              contentContainerStyle={{ paddingBottom: 10 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.formIntro, { color: colors.textSecondary }]}>
                Broadcast an operational announcement to staff, students, or all mess members.
              </Text>

              {/* Notice Title Field */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>NOTICE TITLE</Text>
              <View style={[styles.titleInputWrap, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)" }]}>
                <TextInput
                  style={[styles.titleInput, { color: isDark ? "#000000" : "#1A1918" }]}
                  value={title}
                  onChangeText={(txt) => {
                    setTitle(txt);
                    if (dispatchStatusText) setDispatchStatusText(null);
                  }}
                  placeholder="e.g. Lunch Cutoff Extended 15 Mins"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                  cursorColor={isDark ? "#000000" : "#E8531E"}
                  selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                  accessibilityLabel="Notice Title"
                />
                <Text style={[styles.inputTrailingIcon, { color: isDark ? "#000000" : "#1A1918" }]}>🔔</Text>
              </View>

              {/* Target Audience Segmented Pill Selector */}
              <Text style={[styles.inputLabel, { marginTop: 14, color: colors.textMuted }]}>TARGET AUDIENCE</Text>
              <View style={styles.audienceRow} accessibilityRole="radiogroup" accessibilityLabel="Target Audience">
                {(["supervisors", "all", "students"] as const).map((aud) => {
                  const isSelected = audience === aud;
                  return (
                    <TouchableOpacity
                      key={aud}
                      style={[
                        styles.audienceOptionBtn,
                        !isSelected && { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder },
                        isSelected && styles.audienceOptionBtnActive,
                      ]}
                      onPress={() => {
                        safeHaptics.selection();
                        setAudience(aud);
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="radio"
                      accessibilityLabel={`Audience ${aud}`}
                      accessibilityState={{ checked: isSelected }}
                    >
                      <Text
                        style={[
                          styles.audienceOptionText,
                          !isSelected && { color: colors.textSecondary },
                          isSelected && styles.audienceOptionTextActive,
                        ]}
                      >
                        {aud.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Message Details Field */}
              <Text style={[styles.inputLabel, { marginTop: 14, color: colors.textMuted }]}>MESSAGE DETAILS</Text>
              <TextInput
                style={[styles.textAreaInput, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)", color: isDark ? "#000000" : "#1A1918" }]}
                value={message}
                onChangeText={(txt) => {
                  setMessage(txt);
                  if (dispatchStatusText) setDispatchStatusText(null);
                }}
                placeholder="Enter details of the operational notice..."
                placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                cursorColor={isDark ? "#000000" : "#E8531E"}
                selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                multiline
                numberOfLines={4}
                accessibilityLabel="Message Details"
              />

              {dispatchStatusText ? (
                <View style={styles.dispatchStatusChip} accessibilityLiveRegion="polite">
                  <Text style={styles.dispatchStatusIcon}>✓</Text>
                  <Text style={[styles.dispatchStatusText, { color: isDark ? "#FFFFFF" : "#1A1918" }]}>{dispatchStatusText}</Text>
                </View>
              ) : null}

              {/* Dispatch Notice Button */}
              <GoldButton
                title="🚀  Dispatch Notice"
                onPress={handleSendNotice}
                loading={sending}
                disabled={sending}
                variant="primary"
                accessibilityLabel="Dispatch Notice"
                style={styles.dispatchGoldBtn}
              />
            </ScrollView>
          )}

          {/* Footer Close Button */}
          <GoldButton
            title="Close"
            onPress={onClose}
            variant="secondary"
            accessibilityLabel="Close"
            style={styles.footerCloseGoldBtn}
          />
        </MotiView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5, 5, 5, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalContent: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "90%",
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.18)",
    borderLeftColor: "rgba(255, 255, 255, 0.18)",
    borderRightColor: "rgba(232, 83, 30, 0.24)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    borderRadius: 32,
    padding: 20,
    overflow: "hidden",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 12,
    zIndex: 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
    gap: 10,
  },
  headerGlowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E8531E",
    shadowColor: "#E8531E",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 6,
    elevation: 3,
  },
  heroBroadcastCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.68)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.96)",
    borderLeftColor: "rgba(255, 255, 255, 0.72)",
    borderRightColor: "rgba(255, 255, 255, 0.36)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    padding: 14,
    marginBottom: 14,
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(252, 213, 190, 0.52)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  megaphoneEmoji: {
    fontFamily: "sans-serif",
    fontSize: 20,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: "sans-serif",
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  heroTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.1,
  },
  headerSubtitle: {
    fontFamily: "sans-serif",
    fontSize: 13,
    color: "#5C2818",
    marginTop: 2,
    lineHeight: 18,
  },
  closeCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.62)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  closeIcon: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  feedContainer: {
    minHeight: 220,
    maxHeight: 380,
  },
  feedControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  feedTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  feedPanelTitle: {
    fontFamily: "sans-serif",
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
  },
  syncedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#15803D",
  },
  syncedText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#15803D",
  },
  refreshBtn: {
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.2,
    borderColor: "rgba(26, 25, 24, 0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  refreshBtnText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
  },
  centerContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  loadingText: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 12,
    marginTop: 10,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: "rgba(255, 255, 255, 0.68)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.88)",
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyEmoji: {
    fontFamily: "sans-serif",
    fontSize: 22,
  },
  emptyTitle: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  emptySubtitle: {
    fontFamily: "sans-serif",
    color: "#6A6663",
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  listScroll: {
    maxHeight: 320,
  },
  noticeCard: {
    padding: 14,
    marginBottom: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.62)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.90)",
  },
  noticeCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 24,
    marginBottom: 6,
  },
  noticeTitle: {
    fontFamily: "sans-serif",
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#FFFFFF",
    flex: 1,
    marginRight: 8,
  },
  audienceBadge: {
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.28)",
    paddingHorizontal: 10,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9999,
  },
  audienceBadgeText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
    color: "#D94514",
  },
  noticeMessage: {
    fontFamily: "sans-serif",
    fontSize: 13,
    color: "#524E4B",
    lineHeight: 18,
    marginBottom: 8,
  },
  noticeDate: {
    fontFamily: "sans-serif",
    fontSize: 11,
    color: "#6A6663",
    fontVariant: ["tabular-nums"],
  },
  broadcastForm: {
    maxHeight: 400,
  },
  formIntro: {
    fontFamily: "sans-serif",
    fontSize: 13.5,
    color: "#524E4B",
    marginBottom: 14,
    lineHeight: 19,
  },
  inputLabel: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#6A6663",
    letterSpacing: 0.8,
    marginBottom: 6,
    paddingLeft: 8,
  },
  titleInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "rgba(28, 26, 24, 0.12)",
    borderRadius: 9999,
    minHeight: 52,
    paddingHorizontal: 16,
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  titleInput: {
    fontFamily: "sans-serif",
    flex: 1,
    color: "#1A1918",
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "500",
    paddingVertical: 10,
  },
  inputTrailingIcon: {
    fontSize: 16,
    marginLeft: 8,
  },
  audienceRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.62)",
    borderRadius: 9999,
    padding: 4,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.16)",
    gap: 4,
  },
  audienceOptionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  audienceOptionBtnActive: {
    backgroundColor: "#D94514",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  audienceOptionText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#5C2818",
    letterSpacing: 0.6,
  },
  audienceOptionTextActive: {
    fontFamily: "sans-serif",
    color: "#FFFFFF",
    fontWeight: "700",
  },
  textAreaInput: {
    fontFamily: "sans-serif",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "rgba(28, 26, 24, 0.12)",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: "#1A1918",
    fontSize: 14,
    minHeight: 112,
    textAlignVertical: "top",
  },
  dispatchStatusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "rgba(252, 213, 190, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
  },
  dispatchStatusIcon: {
    fontSize: 16,
    fontWeight: "800",
    color: "#15803D",
  },
  dispatchStatusText: {
    fontFamily: "sans-serif",
    fontSize: 13,
    color: "#1A1918",
    fontWeight: "600",
    flex: 1,
  },
  dispatchGoldBtn: {
    minHeight: 54,
    borderRadius: 9999,
    marginTop: 16,
    marginBottom: 6,
  },
  footerCloseGoldBtn: {
    minHeight: 52,
    borderRadius: 9999,
    marginTop: 8,
  },
});

export default SupervisorNotificationsModal;
