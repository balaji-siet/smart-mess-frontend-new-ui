import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import { useReducedMotion } from "react-native-reanimated";
import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { isValidPassword } from "../utils/validationUtils";
import { GoldButton } from "./GoldButton";
import { useSafeScreenCaptureGuard } from "../utils/useSafeScreenCaptureGuard";

interface Props {
  visible: boolean;
  onClose: () => void;
  defaultIdentifier?: string;
}

const LockGraphic = () => (
  <View style={styles.lockGraphic}>
    <View style={styles.lockShackle} />
    <View style={styles.lockBody}>
      <View style={styles.lockHoleDot} />
      <View style={styles.lockHoleLine} />
    </View>
  </View>
);

const ChangePasswordModal: React.FC<Props> = ({ visible, onClose, defaultIdentifier = "" }) => {
  useSafeScreenCaptureGuard("change-password-modal", visible);
  const reducedMotion = useReducedMotion();
  const { apiUrl } = useAuth();
  const { isDark, colors } = useTheme();
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (defaultIdentifier) {
      setIdentifier(defaultIdentifier);
    }
  }, [defaultIdentifier]);

  const handleSubmit = async () => {
    if (!identifier.trim()) {
      Alert.alert("Validation Error", "Roll Number or Email is required.");
      return;
    }
    if (!currentPassword) {
      Alert.alert("Validation Error", "Current password is required.");
      return;
    }
    if (!isValidPassword(newPassword)) {
      Alert.alert("Validation Error", "New password must contain at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Validation Error", "New password and confirmation do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${apiUrl}/auth/change-password`,
        {
          identifier: identifier.trim(),
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        { timeout: 10000 }
      );

      Alert.alert(
        "Success",
        response.data?.message || "Password changed successfully. Please log in with your new password.",
        [
          {
            text: "OK",
            onPress: () => {
              setCurrentPassword("");
              setNewPassword("");
              setConfirmPassword("");
              onClose();
            },
          },
        ]
      );
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.error ||
        err.message ||
        "Failed to change password. Please verify current password.";
      Alert.alert("Change Password Failed", errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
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
            styles.modalCard,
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

          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* Hero Lock Squircle + Title & Subtitle */}
            <View style={styles.heroHeaderRow}>
              <View style={[styles.lockIconBox, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}>
                <LockGraphic />
              </View>
              <View style={styles.heroHeaderTextWrap}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]} accessibilityRole="header">Change Password</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                  Enter your current credentials and choose a secure new password.
                </Text>
              </View>
            </View>

            {/* ROLL NUMBER / EMAIL */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textMuted }]}>ROLL NUMBER / EMAIL</Text>
              <View style={[styles.inputBoxRow, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)" }]}>
                <TextInput
                  style={[styles.inputField, styles.tabularInput, { color: isDark ? "#000000" : "#1A1918" }]}
                  placeholder="Enter roll number or email"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                  cursorColor={isDark ? "#000000" : "#E8531E"}
                  selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Roll Number or Email"
                />
                <View style={styles.inputIconWrap}>
                  <Text style={[styles.inputRightIcon, { color: isDark ? "#000000" : "#1A1918", opacity: isDark ? 1 : 0.75 }]}>👤</Text>
                </View>
              </View>
            </View>

            {/* CURRENT PASSWORD */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textMuted }]}>CURRENT PASSWORD</Text>
              <View style={[styles.inputBoxRow, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)" }]}>
                <TextInput
                  style={[styles.inputField, { color: isDark ? "#000000" : "#1A1918" }]}
                  placeholder="Current Password"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                  secureTextEntry={!showCurrentPassword}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor={isDark ? "#000000" : "#E8531E"}
                  selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                  accessibilityLabel="Current Password"
                />
                <TouchableOpacity
                  style={styles.inputIconWrap}
                  onPress={() => setShowCurrentPassword((prev) => !prev)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={showCurrentPassword ? "Hide current password" : "Show current password"}
                >
                  <Text style={[styles.inputRightIcon, { color: isDark ? "#000000" : "#1A1918", opacity: isDark ? 1 : 0.75 }]}>{showCurrentPassword ? "👁️" : "👁️‍🗨️"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* NEW PASSWORD (min 8 chars) */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.textMuted }]}>NEW PASSWORD </Text>
                <Text style={[styles.labelSubText, { color: colors.textMuted }]}>(MIN 8 CHARS)</Text>
              </View>
              <View style={[styles.inputBoxRow, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)" }]}>
                <TextInput
                  style={[styles.inputField, { color: isDark ? "#000000" : "#1A1918" }]}
                  placeholder="New Password"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                  secureTextEntry={!showNewPassword}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor={isDark ? "#000000" : "#E8531E"}
                  selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                  accessibilityLabel="New Password"
                />
                <TouchableOpacity
                  style={styles.inputIconWrap}
                  onPress={() => setShowNewPassword((prev) => !prev)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={showNewPassword ? "Hide new password" : "Show new password"}
                >
                  <Text style={[styles.inputRightIcon, { color: isDark ? "#000000" : "#1A1918", opacity: isDark ? 1 : 0.75 }]}>{showNewPassword ? "👁️" : "👁️‍🗨️"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* CONFIRM NEW PASSWORD */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textMuted }]}>CONFIRM NEW PASSWORD</Text>
              <View style={[styles.inputBoxRow, { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(28, 26, 24, 0.12)" }]}>
                <TextInput
                  style={[styles.inputField, { color: isDark ? "#000000" : "#1A1918" }]}
                  placeholder="Confirm New Password"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#6A6663"}
                  secureTextEntry={!showConfirmPassword}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor={isDark ? "#000000" : "#E8531E"}
                  selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                  accessibilityLabel="Confirm New Password"
                />
                <TouchableOpacity
                  style={styles.inputIconWrap}
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                >
                  <Text style={[styles.inputRightIcon, { color: isDark ? "#000000" : "#1A1918", opacity: isDark ? 1 : 0.75 }]}>{showConfirmPassword ? "👁️" : "👁️‍🗨️"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Action Buttons Row */}
            <View style={styles.buttonRow}>
              <GoldButton
                title="Cancel"
                onPress={onClose}
                disabled={loading}
                variant="secondary"
                style={styles.cancelGoldBtn}
                accessibilityLabel="Cancel"
              />

              <GoldButton
                title="Update Password  ✓"
                onPress={handleSubmit}
                loading={loading}
                disabled={loading}
                variant="primary"
                style={styles.submitGoldBtn}
                accessibilityLabel="Update Password"
              />
            </View>
          </ScrollView>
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
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderRadius: 32,
    borderWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.18)",
    borderLeftColor: "rgba(255, 255, 255, 0.18)",
    borderRightColor: "rgba(232, 83, 30, 0.24)",
    borderBottomColor: "rgba(217, 119, 69, 0.18)",
    overflow: "hidden",
    shadowColor: "#5C2818",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 10,
    zIndex: 10,
  },
  scrollContent: {
    padding: 22,
    paddingTop: 22,
  },
  heroStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  securityPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(232, 83, 30, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(232, 83, 30, 0.24)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  securityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
    marginRight: 6,
  },
  securityPillText: {
    fontFamily: "sans-serif",
    fontSize: 10,
    fontWeight: "800",
    color: "#5C2818",
    letterSpacing: 0.7,
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  syncedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#15803D",
    marginRight: 6,
  },
  syncedPillText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    fontWeight: "700",
    color: "#15803D",
  },
  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 20,
  },
  heroHeaderTextWrap: {
    flex: 1,
  },
  lockIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  lockGraphic: {
    alignItems: "center",
    justifyContent: "center",
  },
  lockShackle: {
    width: 16,
    height: 13,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 2.5,
    borderColor: "#E8531E",
    borderBottomWidth: 0,
    marginBottom: -2,
  },
  lockBody: {
    width: 24,
    height: 18,
    borderRadius: 6,
    borderWidth: 2.5,
    borderColor: "#E8531E",
    alignItems: "center",
    justifyContent: "center",
  },
  lockHoleDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E8531E",
  },
  lockHoleLine: {
    width: 2,
    height: 4,
    backgroundColor: "#E8531E",
    marginTop: 1,
  },
  modalTitle: {
    fontFamily: "sans-serif",
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontFamily: "sans-serif",
    fontSize: 13,
    color: "#5C2818",
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    color: "#524E4B",
    marginBottom: 6,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  labelSubText: {
    fontFamily: "sans-serif",
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#524E4B",
    fontWeight: "700",
  },
  inputBoxRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(28, 26, 24, 0.12)",
    borderRadius: 26,
    minHeight: 52,
  },
  tabularInput: {
    fontVariant: ["tabular-nums"],
  },
  inputField: {
    fontFamily: "sans-serif",
    flex: 1,
    paddingHorizontal: 16,
    color: "#1A1918",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  inputIconWrap: {
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  inputRightIcon: {
    fontFamily: "sans-serif",
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    opacity: 0.75,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
    marginBottom: 4,
  },
  cancelGoldBtn: {
    flex: 1,
    borderRadius: 28,
    minHeight: 52,
  },
  submitGoldBtn: {
    flex: 1.5,
    borderRadius: 28,
    minHeight: 52,
  },
});

export default ChangePasswordModal;
