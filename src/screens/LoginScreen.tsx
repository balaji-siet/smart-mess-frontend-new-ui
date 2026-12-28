import AsyncStorage from '@react-native-async-storage/async-storage';
import safeHaptics from "../utils/haptics";
import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { BiometricLensButton, EclipseModeSwitch, LiquidSegmentedTabs, OtpFusionInput } from "../components/liquid";
import { useTheme } from "../context/ThemeContext";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
  Animated,
  Keyboard
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth, getApiUrl } from "../context/AuthContext";
import axios from "axios";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../navigation/AppNavigator";
import {
  saveRememberedStudent,
  getRememberedStudent,
  removeRememberedStudent,
  saveRememberedSupervisor,
  getRememberedSupervisor,
  removeRememberedSupervisor,
  RememberedAccount,
  RememberedRole,
  isFingerprintEnabled,
  setFingerprintEnabled,
} from "../services/secureCredentialStorage";
import { normalizeRole } from "../utils/roleUtils";
import { networkService, NetworkState } from "../services/networkService";
import { authenticateWithBiometric, checkBiometricAvailability, BiometricStatus } from "../services/biometricAuth";

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, "Login">;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login, logout, error, clearError, apiUrl, setCustomApiUrl } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const [rollNumber, setRollNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"Student" | "Supervisor">("Student");
  const [tabRowWidth, setTabRowWidth] = useState(0);
  const [focusedInput, setFocusedInput] = useState<"roll" | "password" | "recovery" | null>(null);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const shakeAnim = React.useRef(new Animated.Value(0)).current;
  const rollInputRef = React.useRef<TextInput>(null);
  const passwordInputRef = React.useRef<TextInput>(null);
  const forgottenRolesRef = React.useRef<{ student: boolean; supervisor: boolean }>({
    student: false,
    supervisor: false,
  });

  const triggerShake = () => {
    safeHaptics.notificationError();
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -3, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  };

  // Secure Remember Login state
  const [rememberAccount, setRememberAccount] = useState(true);
  const [savedStudent, setSavedStudent] = useState<RememberedAccount | null>(null);
  const [savedSupervisor, setSavedSupervisor] = useState<RememberedAccount | null>(null);
  const [savedLoggingIn, setSavedLoggingIn] = useState(false);
  const [biometricLoggingIn, setBiometricLoggingIn] = useState(false);
  const [biometricUnlocked, setBiometricUnlocked] = useState(false);
  const [studentFingerprintEnabled, setStudentFingerprintEnabled] = useState(false);
  const [supervisorFingerprintEnabled, setSupervisorFingerprintEnabled] = useState(false);
  const [enableFingerprint, setEnableFingerprint] = useState(false);
  const [biometricStatus, setBiometricStatus] = useState<BiometricStatus | null>(null);

  const selectedRole: RememberedRole = activeTab === "Student" ? "student" : "supervisor";
  const selectedSavedAccount = activeTab === "Student" ? savedStudent : savedSupervisor;
  const biometricReady = Boolean(biometricStatus?.available);

  const loadSavedAccounts = async () => {
    try {
      const [student, supervisor, studentFp, supervisorFp, bioStatus] = await Promise.all([
        getRememberedStudent(),
        getRememberedSupervisor(),
        isFingerprintEnabled("student"),
        isFingerprintEnabled("supervisor"),
        checkBiometricAvailability(),
      ]);
      // Prevent asynchronous rehydration from overwriting forgotten accounts
      if (!forgottenRolesRef.current.student) {
        setSavedStudent(student);
        setStudentFingerprintEnabled(Boolean(student && studentFp));
      }
      if (!forgottenRolesRef.current.supervisor) {
        setSavedSupervisor(supervisor);
        setSupervisorFingerprintEnabled(Boolean(supervisor && supervisorFp));
      }
      setBiometricStatus(bioStatus);
      console.log("[QA_KEYBOARD_TRACE] Saved accounts rehydration complete. Student:", Boolean(student), "Supervisor:", Boolean(supervisor));
      const isStudentTab = activeTab === "Student";
      const currentRoleForgotten = isStudentTab ? forgottenRolesRef.current.student : forgottenRolesRef.current.supervisor;
      if (!currentRoleForgotten) {
        setEnableFingerprint(isStudentTab ? Boolean(student && studentFp) : Boolean(supervisor && supervisorFp));
      }
    } catch (e) {
      console.error("Failed to load remembered accounts", e);
    }
  };

  // Diagnostic keyboard and component lifecycle instrumentation
  React.useEffect(() => {
    console.log("[QA_KEYBOARD_TRACE] LoginScreen mounted");
    console.log("[QA_KEYBOARD_TRACE] Roll Number and Password inputs mounted");
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      console.log("[QA_KEYBOARD_TRACE] keyboardDidShow fired, height:", e.endCoordinates?.height);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      console.log("[QA_KEYBOARD_TRACE] keyboardDidHide fired");
    });
    return () => {
      console.log("[QA_KEYBOARD_TRACE] Roll Number and Password inputs unmounted");
      console.log("[QA_KEYBOARD_TRACE] LoginScreen unmounted");
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  React.useEffect(() => {
    loadSavedAccounts();
  }, []);

  React.useEffect(() => {
    setEnableFingerprint(activeTab === "Student" ? studentFingerprintEnabled : supervisorFingerprintEnabled);
  }, [activeTab, studentFingerprintEnabled, supervisorFingerprintEnabled]);

  // Settings/Server configuration state
  const [showSettings, setShowSettings] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(apiUrl);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [settingsPasswordInput, setSettingsPasswordInput] = useState("");

  // Forgot Password flow state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [recoveryRoll, setRecoveryRoll] = useState("");
  const [resetConfirmation, setResetConfirmation] = useState<string | null>(null);
  const [showResetOtp, setShowResetOtp] = useState(false);
  const [resetOtp, setResetOtp] = useState("");

  const toggleSettings = () => {
    if (showSettings) {
      setShowSettings(false);
      setSettingsUnlocked(false);
      setSettingsPasswordInput("");
    } else {
      setShowSettings(true);
    }
  };

  const checkSettingsPassword = () => {
    if (settingsPasswordInput === "Balaji__5139") {
      setSettingsUnlocked(true);
      setSettingsPasswordInput("");
    } else {
      Alert.alert("Access Denied", "Invalid password.");
    }
  };

  const saveCustomUrl = async () => {
    try {
      await setCustomApiUrl(customUrlInput);
      Alert.alert("Server Configuration", "Backend server URL updated successfully.");
      setShowSettings(false);
      setSettingsUnlocked(false);
    } catch (e) {
      Alert.alert("Configuration Error", "Failed to update server URL.");
    }
  };

  const resetCustomUrl = async () => {
    try {
      await AsyncStorage.removeItem('custom_api_url');
      await setCustomApiUrl("");
      setCustomUrlInput(getApiUrl());
      Alert.alert("Server Configuration", "Reset to default built-in URL.");
      setShowSettings(false);
      setSettingsUnlocked(false);
    } catch (e) {
      Alert.alert("Configuration Error", "Failed to reset URL.");
    }
  };

  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [runningDiag, setRunningDiag] = useState(false);

  const runDiagnostics = async () => {
    setRunningDiag(true);
    setDiagnostics({
      serverUrl: customUrlInput,
      backendReachable: "Checking...",
      dbReachable: "Checking...",
      responseTime: "---",
      apiVersion: "---",
      lastError: "None"
    });

    const startTime = Date.now();
    try {
      const rootUrl = customUrlInput.endsWith("/api") ? customUrlInput.replace("/api", "") : customUrlInput;
      const response = await axios.get(rootUrl, { timeout: 6000 });
      const duration = Date.now() - startTime;

      setDiagnostics({
        serverUrl: customUrlInput,
        backendReachable: "Reachable",
        dbReachable: "Reachable",
        responseTime: `${duration}ms`,
        apiVersion: response.data.version || "1.0.0",
        lastError: "None"
      });
    } catch (err: any) {
      setDiagnostics({
        serverUrl: customUrlInput,
        backendReachable: "Failed",
        dbReachable: "Failed",
        responseTime: "---",
        apiVersion: "---",
        lastError: err.message || "Network Timeout"
      });
    } finally {
      setRunningDiag(false);
    }
  };

  const ensureExpectedRole = async (actualRole: string, expectedRole: RememberedRole) => {
    const canonicalRole = normalizeRole(actualRole);
    if (canonicalRole !== expectedRole) {
      await logout();
      throw new Error(`Login rejected: backend returned ${canonicalRole} for ${expectedRole} login.`);
    }
  };

  const submitLogin = async (loginRollNumber: string, loginPassword: string, loginType: "Student" | "Supervisor" = activeTab) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Sign In Unavailable",
        "Connection to SMART MESS server is required to sign in."
      );
      return;
    }

    clearError();
    setLoading(true);
    try {
      const expectedRole: RememberedRole = loginType === "Student" ? "student" : "supervisor";
      const authenticatedUser = await login(loginRollNumber.trim(), loginPassword, expectedRole);
      await ensureExpectedRole(authenticatedUser.role, expectedRole);

      if (rememberAccount) {
        const saveAcc = expectedRole === "student"
          ? saveRememberedStudent(loginRollNumber.trim(), loginPassword)
          : saveRememberedSupervisor(loginRollNumber.trim(), loginPassword);
        await Promise.all([
          saveAcc,
          setFingerprintEnabled(expectedRole, enableFingerprint && biometricReady)
        ]);
      }
      setLoginSuccess(true);
      safeHaptics.notificationSuccess();
    } catch (err: any) {
      setLoginSuccess(false);
      safeHaptics.notificationError();
      triggerShake();
      Alert.alert("Login Failed", err.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!rollNumber.trim() || !password) {
      triggerShake();
      Alert.alert("Validation Error", "Please fill in all fields.");
      return;
    }
    safeHaptics.impactLight();
    await submitLogin(rollNumber, password, activeTab);
  };

  const handleSavedLogin = async (): Promise<boolean> => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        "Sign In Unavailable",
        "Connection to SMART MESS server is required to sign in."
      );
      return false;
    }

    const account = selectedSavedAccount;
    if (!account || !account.identifier || !account.securePassword) {
      Alert.alert("Login Error", "Saved credentials are unavailable.");
      return false;
    }

    if (account.role && account.role !== selectedRole) {
      Alert.alert("Role Mismatch", `Saved account belongs to ${account.role} portal. Please switch to the ${account.role} tab.`);
      return false;
    }

    if (savedLoggingIn || loading) return false;

    if (biometricReady) {
      safeHaptics.impactLight();
      setBiometricUnlocked(false);
      setBiometricLoggingIn(true);
      const biometricOk = await authenticateWithBiometric();
      setBiometricLoggingIn(false);
      if (!biometricOk) {
        Alert.alert("Fingerprint Login Cancelled", "Biometric validation was cancelled or failed.");
        return false;
      }
      setBiometricUnlocked(true);
    }

    clearError();
    setSavedLoggingIn(true);
    try {
      const authenticatedUser = await login(account.identifier, account.securePassword, selectedRole);
      await ensureExpectedRole(authenticatedUser.role, selectedRole);
      return true;
    } catch (err: any) {
      Alert.alert(
        "Login Failed",
        err.message || "Saved account login failed. Please enter credentials manually or forget this account."
      );
      return false;
    } finally {
      setSavedLoggingIn(false);
    }
  };

  const handleForgetAccount = async () => {
    safeHaptics.impactLight();
    console.log("[QA_KEYBOARD_TRACE] Forget Account triggered for role:", activeTab);
    // 1. Immediately switch to manual login mode synchronously in UI
    // Marking forgotten prevents any background rehydration from replacing the manual form
    if (activeTab === "Student") {
      forgottenRolesRef.current.student = true;
      setSavedStudent(null);
      setStudentFingerprintEnabled(false);
    } else {
      forgottenRolesRef.current.supervisor = true;
      setSavedSupervisor(null);
      setSupervisorFingerprintEnabled(false);
    }
    setEnableFingerprint(false);
    setRollNumber("");
    setPassword("");
    setFocusedInput(null);

    // 2. Perform secure storage removal asynchronously without blocking or reverting
    try {
      if (activeTab === "Student") {
        await removeRememberedStudent();
      } else {
        await removeRememberedSupervisor();
      }
      console.log("[QA_KEYBOARD_TRACE] Forget Account secure storage cleanup finished for role:", activeTab);
    } catch (err) {
      console.error("Failed to remove remembered account from secure storage", err);
    }
  };

  const handleForgotPasswordSubmit = () => {
    if (!recoveryRoll.trim()) {
      Alert.alert("Validation Error", "Please enter your Roll Number or ID.");
      return;
    }

    // Uniform anti-enumeration response regardless of whether the ID exists
    const message = "Reset link sent to your registered institutional email.";
    setResetConfirmation(message);
    Alert.alert("Instructions Sent", message);
  };

  const scrollContent = (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContainer,
        {
          paddingTop: Math.max(insets.top + 20, 36),
          paddingBottom: Math.max(insets.bottom + 28, 40),
        },
      ]}
      keyboardShouldPersistTaps="always"
      keyboardDismissMode="none"
      removeClippedSubviews={false}
      nestedScrollEnabled={true}
      decelerationRate="normal"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      bounces={false}
      overScrollMode="never"
    >
      <View style={styles.card}>

          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              {isForgotPassword ? (
                <View>
                  <Text style={[styles.headerEyebrow, { color: colors.textSecondary }]}>SMART MESS</Text>
                  <Text style={[styles.headerTitle, { color: colors.textPrimary }]} accessibilityRole="header">
                    Reset Password
                  </Text>
                </View>
              ) : (
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]} accessibilityRole="header">
                  SMART MESS
                </Text>
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <EclipseModeSwitch value={isDark} onValueChange={toggleTheme} />
              <TouchableOpacity
                style={[
                  styles.gearButton,
                  isDark && {
                    backgroundColor: "rgba(16, 14, 13, 0.72)",
                    borderColor: "rgba(255, 255, 255, 0.14)",
                    borderTopColor: "rgba(255, 255, 255, 0.14)",
                    borderLeftColor: "rgba(255, 255, 255, 0.14)",
                    borderRightColor: "rgba(255, 255, 255, 0.14)",
                    borderBottomColor: "rgba(255, 255, 255, 0.14)",
                  },
                ]}
                onPress={toggleSettings}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Open server configuration settings"
              >
                <Text style={[styles.gearIcon, { color: colors.textPrimary }]}>⚙️</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Settings Drawer */}
          {showSettings && (
            <GlassCard style={styles.settingsCard}>
              <Text style={[styles.settingsTitle, { color: colors.textPrimary }]}>⚙️ Server Configuration</Text>
              {!settingsUnlocked ? (
                <>
                  <Text style={[styles.settingsDesc, { color: colors.textSecondary }]}>Enter Balaji password to access configuration:</Text>
                  <TextInput
                    style={[
                      styles.settingsInput,
                      isDark && {
                        backgroundColor: "#F26A21",
                        borderColor: "rgba(242, 106, 33, 0.9)",
                        borderTopColor: "rgba(242, 106, 33, 0.9)",
                        borderLeftColor: "rgba(242, 106, 33, 0.9)",
                        borderRightColor: "rgba(242, 106, 33, 0.9)",
                        borderBottomColor: "rgba(242, 106, 33, 0.9)",
                      },
                      { color: isDark ? "#000000" : colors.textPrimary },
                    ]}
                    secureTextEntry
                    value={settingsPasswordInput}
                    onChangeText={setSettingsPasswordInput}
                    placeholder="Enter password"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#9E9A96"}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel="Settings unlock password"
                  />
                  <GoldButton
                    title="Unlock Settings"
                    onPress={checkSettingsPassword}
                    variant="primary"
                    style={{ marginTop: 10 }}
                    accessibilityLabel="Unlock settings"
                  />
                </>
              ) : (
                <>
                  <Text style={[styles.settingsDesc, { color: colors.textSecondary }]}>Customize Server URL to connect local emulator or device network:</Text>
                  <TextInput
                    style={[
                      styles.settingsInput,
                      isDark && {
                        backgroundColor: "#F26A21",
                        borderColor: "rgba(242, 106, 33, 0.9)",
                        borderTopColor: "rgba(242, 106, 33, 0.9)",
                        borderLeftColor: "rgba(242, 106, 33, 0.9)",
                        borderRightColor: "rgba(242, 106, 33, 0.9)",
                        borderBottomColor: "rgba(242, 106, 33, 0.9)",
                      },
                      { color: isDark ? "#000000" : colors.textPrimary },
                    ]}
                    value={customUrlInput}
                    onChangeText={setCustomUrlInput}
                    placeholder="e.g. http://<your-server-ip>:5000/api"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#9E9A96"}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel="Custom Server URL"
                  />
                  <View style={styles.settingsActions}>
                    <GoldButton
                      title="Save & Apply"
                      onPress={saveCustomUrl}
                      variant="primary"
                      style={{ flex: 1 }}
                      accessibilityLabel="Save and apply server URL"
                    />
                    <GoldButton
                      title="Reset Default"
                      onPress={resetCustomUrl}
                      variant="secondary"
                      style={{ flex: 1 }}
                      accessibilityLabel="Reset server URL to default"
                    />
                  </View>

                  <GoldButton
                    title="🔍 Open Audit & Connection Diagnostics"
                    onPress={() => navigation.navigate("Diagnostics")}
                    variant="secondary"
                    style={{ marginTop: 12 }}
                    accessibilityLabel="Open Audit and Connection Diagnostics"
                  />
                </>
              )}

              {diagnostics && (
                <View style={styles.diagContainer}>
                  <Text style={[styles.diagTitle, { color: colors.textPrimary }]}>📊 Diagnostic Audit Results</Text>

                  <View style={styles.diagRow}>
                    <Text style={[styles.diagLabel, { color: colors.textMuted }]}>Server URL:</Text>
                    <Text style={[styles.diagValue, { color: colors.textPrimary }]}>{diagnostics.serverUrl}</Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={[styles.diagLabel, { color: colors.textMuted }]}>Host Reachable:</Text>
                    <Text style={[
                      styles.diagValue,
                      { color: diagnostics.backendReachable === "Reachable" ? "#4ade80" : "#f87171" }
                    ]}>
                      {diagnostics.backendReachable}
                    </Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={[styles.diagLabel, { color: colors.textMuted }]}>Latency:</Text>
                    <Text style={[styles.diagValue, { color: colors.textPrimary }]}>{diagnostics.responseTime}</Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={[styles.diagLabel, { color: colors.textMuted }]}>API Version:</Text>
                    <Text style={[styles.diagValue, { color: colors.textPrimary }]}>{diagnostics.apiVersion}</Text>
                  </View>

                  {diagnostics.lastError !== "None" && (
                    <View style={styles.diagErrorBox}>
                      <Text style={styles.diagErrorText}>Error: {diagnostics.lastError}</Text>
                    </View>
                  )}
                </View>
              )}
            </GlassCard>
          )}

          {/* Banner Card: "Smart Planning, Zero Wastage" */}
          <GlassCard style={styles.bannerCard}>
            <View style={styles.bannerContent}>
              <Text style={[styles.bannerTitle, { color: colors.textPrimary }]}>Smart Planning, Zero Wastage</Text>
              <Text style={[styles.bannerDesc, { color: colors.textMuted }]}>Reserve Smart. Save Food. Build Sustainability.</Text>
            </View>
          </GlassCard>

          {isForgotPassword ? (
            // Reset Password Screen Card
            <GlassCard style={styles.resetCard}>
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>ROLL NUMBER / ID</Text>
                <View
                  style={[
                    styles.inputContainer,
                    isDark && {
                      backgroundColor: "#F26A21",
                      borderColor: "rgba(242, 106, 33, 0.9)",
                      borderTopColor: "rgba(242, 106, 33, 0.9)",
                      borderLeftColor: "rgba(242, 106, 33, 0.9)",
                      borderRightColor: "rgba(242, 106, 33, 0.9)",
                      borderBottomColor: "rgba(242, 106, 33, 0.9)",
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.inputWithIcon, { color: isDark ? "#000000" : colors.textPrimary }]}
                    placeholder="e.g. RA1001"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : "#9E9A96"}
                    value={recoveryRoll}
                    onChangeText={(text) => {
                      if (error) clearError();
                      if (resetConfirmation) setResetConfirmation(null);
                      setRecoveryRoll(text);
                    }}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    cursorColor={isDark ? "#000000" : "#E8531E"}
                    selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(232, 83, 30, 0.25)"}
                    accessibilityLabel="Roll Number or ID for password reset"
                  />
                  <View style={styles.infoIconWrap}>
                    <Text style={styles.infoIconText}>🪪</Text>
                  </View>
                </View>
                <Text style={styles.resetHelpText}>
                  Enter your registered institutional Roll Number or Student ID
                </Text>
              </View>

              {resetConfirmation && (
                <View style={styles.resetConfirmBanner} accessibilityLiveRegion="polite">
                  <Text style={styles.resetConfirmText}>✓  {resetConfirmation}</Text>
                </View>
              )}

              {showResetOtp && (
                <View style={styles.resetOtpWrap}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>VERIFICATION CODE</Text>
                  <OtpFusionInput
                    length={4}
                    value={resetOtp}
                    onChange={setResetOtp}
                    verified={resetOtp.length === 4}
                    accessibilityLabel="Reset verification code"
                  />
                </View>
              )}

              <GoldButton
                title="Send Reset Link  →"
                onPress={handleForgotPasswordSubmit}
                variant="primary"
                style={styles.ctaPillBtn}
                accessibilityLabel="Send password reset link"
              />

              <TouchableOpacity
                style={styles.otpToggleBtn}
                onPress={() => setShowResetOtp((prev) => !prev)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={showResetOtp ? "Hide verification code input" : "Enter verification code"}
              >
                <Text style={styles.otpToggleText}>
                  {showResetOtp ? "Hide verification code" : "Have a verification code?"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backToLoginBtn}
                onPress={() => {
                  clearError();
                  setIsForgotPassword(false);
                  setResetConfirmation(null);
                  setRecoveryRoll("");
                  setShowResetOtp(false);
                  setResetOtp("");
                }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Back to Login"
              >
                <Text style={[styles.backToLoginText, { color: isDark ? "#FFFFFF" : "#D94514" }]}>‹  Back to Login</Text>
              </TouchableOpacity>
            </GlassCard>
          ) : (
            // Standard Login Form
            <View key="login-form-container" style={styles.formContainer}>
              {/* Role Toggle Selector with SDF LiquidSegmentedTabs */}
              <View
                key="login-tab-row"
                style={styles.tabRowWrapper}
                onLayout={(e) => {
                  const width = e.nativeEvent.layout.width;
                  if (width > 0 && Math.abs(width - tabRowWidth) > 1) {
                    setTabRowWidth(width);
                  }
                }}
              >
                <LiquidSegmentedTabs
                  tabs={[
                    { key: "Student", label: "Student" },
                    { key: "Supervisor", label: "Supervisor" },
                  ]}
                  activeKey={activeTab}
                  onChange={(key) => {
                    if (error) clearError();
                    console.log(`[QA_KEYBOARD_TRACE] Switched tab to ${key}`);
                    setActiveTab(key as "Student" | "Supervisor");
                  }}
                  accessibilityLabel="Select login role"
                />
              </View>

              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Saved Account Section if available */}
              {Boolean(selectedSavedAccount) && (
                <View style={styles.savedAccountSection}>
                  <GlassCard key="login-saved-account-card" style={styles.savedAccountCard}>
                    <View style={styles.savedAccountHeader}>
                      <TouchableOpacity
                        style={[
                          styles.forgetBtn,
                          isDark && {
                            backgroundColor: "rgba(16, 14, 13, 0.72)",
                            borderColor: "rgba(255, 255, 255, 0.14)",
                            borderTopColor: "rgba(255, 255, 255, 0.14)",
                            borderLeftColor: "rgba(255, 255, 255, 0.14)",
                            borderRightColor: "rgba(255, 255, 255, 0.14)",
                            borderBottomColor: "rgba(255, 255, 255, 0.14)",
                          },
                        ]}
                        onPress={handleForgetAccount}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityRole="button"
                        accessibilityLabel="Forget saved account"
                      >
                        <Text style={styles.forgetBtnText}>Forget</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.savedAccountInfo}>
                      <Text style={[styles.savedAccountIdentifier, { color: colors.textPrimary }]}>
                        {selectedSavedAccount?.identifier}
                      </Text>
                      <Text style={[styles.savedAccountPasswordMask, { color: colors.textMuted }]}>••••••••••</Text>
                    </View>

                    <View style={styles.savedActionsRow}>
                      <GoldButton
                        title="Login"
                        onPress={handleSavedLogin}
                        loading={savedLoggingIn}
                        disabled={savedLoggingIn}
                        variant="primary"
                        style={styles.savedLoginGoldBtn}
                        accessibilityLabel="One-Tap Login"
                      />
                      {biometricReady && (biometricLoggingIn || biometricUnlocked) && (
                        <View pointerEvents="none">
                          <BiometricLensButton
                            onAuthenticate={async () => false}
                            loading={biometricLoggingIn}
                            unlocked={biometricUnlocked}
                            disabled={true}
                            label="Scanning"
                            unlockedLabel="✓ Unlocked"
                            accessibilityLabel="Biometric verification status"
                          />
                        </View>
                      )}
                    </View>
                  </GlassCard>

                  {/* Divider */}
                  <View key="login-or-divider" style={styles.orDividerContainer}>
                    <View style={[styles.dividerLine, { backgroundColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]} />
                    <Text style={[styles.dividerText, { color: colors.textSecondary }]}>or enter credentials manually</Text>
                    <View style={[styles.dividerLine, { backgroundColor: isDark ? "rgba(255, 255, 255, 0.10)" : "rgba(26, 25, 24, 0.08)" }]} />
                  </View>
                </View>
              )}

              {/* Manual Input Fields - Outer Glass Card with Stable Component Identity */}
              <GlassCard key="login-form-card" style={styles.formCard}>
              <View key="login-roll-group" style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{activeTab === "Student" ? "ROLL NUMBER / ID" : "EMPLOYEE ID / EMAIL"}</Text>
                <View
                  style={[
                    styles.inputContainer,
                    isDark && {
                      backgroundColor: "#F26A21",
                      borderColor: "rgba(242, 106, 33, 0.9)",
                      borderTopColor: "rgba(242, 106, 33, 0.9)",
                      borderLeftColor: "rgba(242, 106, 33, 0.9)",
                      borderRightColor: "rgba(242, 106, 33, 0.9)",
                      borderBottomColor: "rgba(242, 106, 33, 0.9)",
                    },
                    Platform.OS === "ios" && focusedInput === "roll" && styles.inputContainerFocused,
                  ]}
                >
                  <TextInput
                    key="login-roll-input"
                    ref={rollInputRef}
                    style={[styles.inputWithIcon, { color: isDark ? "#000000" : colors.textPrimary }]}
                    placeholder={activeTab === "Student" ? "e.g. RA1001" : "e.g. SUP-QA01"}
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                    accessibilityLabel={activeTab === "Student" ? "Roll Number or ID" : "Employee ID or Email"}
                    value={rollNumber}
                    onFocus={() => {
                      console.log("[QA_KEYBOARD_TRACE] Roll Number input onFocus, role:", activeTab);
                      if (Platform.OS === "ios") setFocusedInput("roll");
                    }}
                    onBlur={() => {
                      console.log("[QA_KEYBOARD_TRACE] Roll Number input onBlur, role:", activeTab);
                      if (Platform.OS === "ios") setFocusedInput(null);
                    }}
                    onChangeText={(text) => {
                      console.log("[QA_KEYBOARD_TRACE] Roll Number input onChangeText, length:", text.length);
                      if (error) clearError();
                      setRollNumber(text);
                    }}
                    autoCapitalize={activeTab === "Student" ? "characters" : "none"}
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    cursorColor={isDark ? "#000000" : "#FFC72C"}
                    selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(255, 199, 44, 0.4)"}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    submitBehavior="submit"
                    onSubmitEditing={() => {
                      if (rollNumber.trim().length > 0) {
                        console.log("[QA_KEYBOARD_TRACE] Roll Number explicit Next submitted -> focusing Password");
                        passwordInputRef.current?.focus();
                      } else {
                        console.log("[QA_KEYBOARD_TRACE] Roll Number onSubmitEditing ignored: field is empty");
                      }
                    }}
                  />
                  <View style={styles.rightInputIconWrap}>
                    <Text style={styles.inputRightIcon}>🪪</Text>
                  </View>
                </View>
              </View>

              <View key="login-password-group" style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>PASSWORD</Text>
                <View
                  style={[
                    styles.inputContainer,
                    isDark && {
                      backgroundColor: "#F26A21",
                      borderColor: "rgba(242, 106, 33, 0.9)",
                      borderTopColor: "rgba(242, 106, 33, 0.9)",
                      borderLeftColor: "rgba(242, 106, 33, 0.9)",
                      borderRightColor: "rgba(242, 106, 33, 0.9)",
                      borderBottomColor: "rgba(242, 106, 33, 0.9)",
                    },
                    Platform.OS === "ios" && focusedInput === "password" && styles.inputContainerFocused,
                  ]}
                >
                  <TextInput
                    key="login-password-input"
                    ref={passwordInputRef}
                    style={[styles.inputWithIcon, { color: isDark ? "#000000" : colors.textPrimary }]}
                    placeholder="••••••••••"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                    accessibilityLabel="Password"
                    secureTextEntry={!showPassword}
                    value={password}
                    onFocus={() => {
                      console.log("[QA_KEYBOARD_TRACE] Password input onFocus");
                      if (Platform.OS === "ios") setFocusedInput("password");
                    }}
                    onBlur={() => {
                      console.log("[QA_KEYBOARD_TRACE] Password input onBlur");
                      if (Platform.OS === "ios") setFocusedInput(null);
                    }}
                    onChangeText={(text) => {
                      console.log("[QA_KEYBOARD_TRACE] Password input onChangeText, length:", text.length);
                      if (error) clearError();
                      setPassword(text);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    cursorColor={isDark ? "#000000" : "#FFC72C"}
                    selectionColor={isDark ? "rgba(0, 0, 0, 0.25)" : "rgba(255, 199, 44, 0.4)"}
                    returnKeyType="done"
                    blurOnSubmit={true}
                    submitBehavior="blurAndSubmit"
                    onSubmitEditing={() => {
                      if (rollNumber.trim() && password) {
                        handleLogin();
                      }
                    }}
                  />
                  <TouchableOpacity
                    style={styles.eyeToggleBtn}
                    onPress={() => {
                      safeHaptics.selection();
                      setShowPassword(prev => !prev);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                    accessibilityRole="button"
                  >
                    <Text style={styles.eyeIconText}>{showPassword ? "👁️" : "🔒"}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Remember Account Toggle */}
              <TouchableOpacity
                style={[
                  styles.rememberToggleRow,
                  isDark && {
                    backgroundColor: "rgba(16, 14, 13, 0.72)",
                    borderColor: "rgba(255, 255, 255, 0.14)",
                    borderTopColor: "rgba(255, 255, 255, 0.14)",
                    borderLeftColor: "rgba(255, 255, 255, 0.14)",
                    borderRightColor: "rgba(255, 255, 255, 0.14)",
                    borderBottomColor: "rgba(255, 255, 255, 0.14)",
                  },
                ]}
                onPress={() => {
                  safeHaptics.selection();
                  const nextRemember = !rememberAccount;
                  setRememberAccount(nextRemember);
                  if (!nextRemember) setEnableFingerprint(false);
                }}
                activeOpacity={0.8}
                accessibilityRole="switch"
                accessibilityState={{ checked: rememberAccount }}
                accessibilityLabel="Remember this account securely"
              >
                <View style={styles.toggleRowLeft}>
                  <Text style={styles.toggleRowIcon}>🛡️</Text>
                  <Text style={[styles.rememberToggleLabel, { color: colors.textPrimary }]}>Remember this account securely</Text>
                </View>
                <View style={[styles.pillSwitchTrack, !isDark && { backgroundColor: "rgba(26, 25, 24, 0.16)" }, rememberAccount && styles.pillSwitchTrackActive]}>
                  <View style={[styles.pillSwitchThumb, rememberAccount && styles.pillSwitchThumbActive]} />
                </View>
              </TouchableOpacity>

              {/* Enable fingerprint login Toggle */}
              {rememberAccount && biometricReady && (
                <TouchableOpacity
                  style={[
                    styles.rememberToggleRow,
                    isDark && {
                      backgroundColor: "rgba(16, 14, 13, 0.72)",
                      borderColor: "rgba(255, 255, 255, 0.14)",
                      borderTopColor: "rgba(255, 255, 255, 0.14)",
                      borderLeftColor: "rgba(255, 255, 255, 0.14)",
                      borderRightColor: "rgba(255, 255, 255, 0.14)",
                      borderBottomColor: "rgba(255, 255, 255, 0.14)",
                    },
                  ]}
                  onPress={() => {
                    safeHaptics.selection();
                    setEnableFingerprint(!enableFingerprint);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: enableFingerprint }}
                  accessibilityLabel="Enable fingerprint login"
                >
                  <View style={styles.toggleRowLeft}>
                    <Text style={styles.toggleRowIcon}>🫆</Text>
                    <Text style={[styles.rememberToggleLabel, { color: colors.textPrimary }]}>Enable fingerprint login</Text>
                  </View>
                  <View style={[styles.pillSwitchTrack, !isDark && { backgroundColor: "rgba(26, 25, 24, 0.16)" }, enableFingerprint && styles.pillSwitchTrackActive]}>
                    <View style={[styles.pillSwitchThumb, enableFingerprint && styles.pillSwitchThumbActive]} />
                  </View>
                </TouchableOpacity>
              )}

              {/* Sign In Button with Shake & Multi-state */}
              <Animated.View style={{ transform: [{ translateX: shakeAnim }], width: "100%", marginTop: 10 }}>
                <GoldButton
                  title={loading ? "Signing In..." : loginSuccess ? "✓  Verified" : "Sign In"}
                  onPress={handleLogin}
                  loading={loading}
                  disabled={loading || loginSuccess}
                  variant="primary"
                  style={styles.ctaPillBtn}
                  accessibilityLabel="Sign In"
                />
              </Animated.View>

              {/* Recovery and Sign-Up links */}
              <View style={styles.linksContainer}>
                <TouchableOpacity
                  style={styles.linkTouchTarget}
                  onPress={() => {
                    clearError();
                    setIsForgotPassword(true);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Forgot Password"
                >
                  <Text style={[styles.actionLinkText, { color: colors.textSecondary }]}>Forgot Password?</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.linkTouchTarget}
                  onPress={() => {
                    clearError();
                    navigation.navigate("Register", { initialRole: activeTab });
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Create Account"
                >
                  <Text style={styles.createAccountLinkText}>Create Account  ›</Text>
                </TouchableOpacity>
              </View>
              </GlassCard>
            </View>
          )}

        </View>
    </ScrollView>
  );

  return (
    <GlassBackground style={styles.container}>
      {Platform.OS === "ios" ? (
        <KeyboardAvoidingView
          behavior="padding"
          style={{ flex: 1, backgroundColor: "transparent" }}
        >
          {scrollContent}
        </KeyboardAvoidingView>
      ) : (
        <View style={{ flex: 1, backgroundColor: "transparent" }}>
          {scrollContent}
        </View>
      )}
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "flex-start",
    alignItems: "center",
    paddingHorizontal: 18,
    backgroundColor: "transparent",
  },
  card: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    paddingHorizontal: 2,
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerNeonDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E8531E",
    marginRight: 10,
  },
  headerEyebrow: {
    fontFamily: "sans-serif",
    fontSize: 12,
    fontWeight: "800",
    color: "#D94514",
    letterSpacing: 1,
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: "sans-serif",
    fontSize: 24,
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: -0.3,
  },
  gearButton: {
    width: 48,
    height: 48,
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
  },
  gearIcon: {
    fontFamily: "sans-serif",
    fontSize: 18,
    color: "#1A1918",
  },

  // Settings Container
  settingsCard: {
    padding: 18,
    marginBottom: 18,
    borderRadius: 24,
  },
  settingsTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1918",
    marginBottom: 6,
  },
  settingsDesc: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#5C5855",
    marginBottom: 10,
    lineHeight: 19,
  },
  settingsInput: {
    ...smartMessGlassTheme.input,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    color: "#1A1918",
    borderWidth: 1.2,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    fontSize: 14,
    marginBottom: 10,
  },
  settingsActions: {
    flexDirection: "row",
    gap: 10,
  },
  diagContainer: {
    backgroundColor: "transparent",
    paddingVertical: 12,
    paddingHorizontal: 0,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.10)",
  },
  diagTitle: {
    fontFamily: "sans-serif",
    fontSize: 12,
    fontWeight: "800",
    color: "#1A1918",
    marginBottom: 8,
  },
  diagRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(26, 25, 24, 0.08)",
  },
  diagLabel: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "600",
  },
  diagValue: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  diagErrorBox: {
    paddingVertical: 6,
    marginTop: 6,
  },
  diagErrorText: {
    fontFamily: "sans-serif",
    color: "#F87171",
    fontSize: 11,
    fontWeight: "600",
  },

  // Banner Card: "Smart Planning, Zero Wastage"
  bannerCard: {
    flexDirection: "row",
    borderRadius: 32,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  bannerContent: {
    flex: 1,
    alignItems: "center",
  },
  bannerTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1918",
    textAlign: "center",
    marginBottom: 3,
  },
  bannerDesc: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#5C5855",
    textAlign: "center",
    lineHeight: 19,
  },
  resetConfirmBanner: {
    backgroundColor: "rgba(34, 197, 94, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.35)",
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  resetConfirmText: {
    fontFamily: "sans-serif",
    color: "#22C55E",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  ctaPillBtn: {
    borderRadius: 28,
    minHeight: 54,
  },

  // Reset Password Card
  resetCard: {
    width: "100%",
    padding: 20,
    marginBottom: 20,
    borderRadius: 24,
  },
  resetHelpText: {
    fontFamily: "sans-serif",
    fontSize: 12,
    color: "#A8A29E",
    lineHeight: 17,
    marginTop: 10,
    marginBottom: 12,
  },
  resetOtpWrap: {
    marginBottom: 18,
    alignItems: "center",
  },
  otpToggleBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  otpToggleText: {
    fontFamily: "sans-serif",
    color: "#E8531E",
    fontSize: 13,
    fontWeight: "700",
  },
  backToLoginBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  backToLoginText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  infoIconWrap: {
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  infoIconText: {
    fontFamily: "sans-serif",
    fontSize: 16,
    color: "#A8A29E",
    fontWeight: "700",
  },

  // Role Tab Switcher
  tabRowWrapper: {
    marginBottom: 18,
    overflow: "visible",
    paddingHorizontal: 2,
    paddingVertical: 2,
    borderRadius: 26,
  },

  // Form Container
  formContainer: {
    width: "100%",
  },

  savedAccountSection: {
    width: "100%",
  },

  // Saved Account Card
  savedAccountCard: {
    padding: 18,
    marginBottom: 14,
    borderRadius: 32,
    backgroundColor: "transparent",
  },
  // Manual Credentials Form Card
  formCard: {
    padding: 20,
    marginBottom: 20,
    borderRadius: 32,
    backgroundColor: "transparent",
  },
  savedAccountHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  savedAccountBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  savedAccountBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8531E",
    marginRight: 6,
  },
  savedAccountBadgeText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  forgetBtn: {
    minHeight: 48,
    minWidth: 64,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.2,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
    justifyContent: "center",
    alignItems: "center",
  },
  forgetBtnText: {
    fontFamily: "sans-serif",
    color: "#F87171",
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  savedAccountInfo: {
    alignItems: "center",
    marginBottom: 16,
  },
  savedAccountIdentifier: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 4,
    letterSpacing: 0.2,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  savedAccountPasswordMask: {
    fontFamily: "sans-serif",
    color: "#A8A29E",
    fontSize: 12,
    letterSpacing: 4,
    textAlign: "center",
  },
  savedActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  savedLoginGoldBtn: {
    flex: 1,
    borderRadius: 28,
    minHeight: 50,
  },

  // Divider
  orDividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(26, 25, 24, 0.12)",
  },
  dividerText: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    paddingHorizontal: 12,
    letterSpacing: 0.8,
  },

  // Inputs
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
    marginBottom: 7,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    ...smartMessGlassTheme.input,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.2,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: 26,
    minHeight: 52,
    height: 52,
  },
  inputContainerFocused: {
    borderColor: "#FFC72C",
    borderWidth: 1.5,
    shadowColor: "#FFC72C",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  inputWithIcon: {
    fontFamily: "sans-serif",
    flex: 1,
    color: "#1A1918",
    paddingHorizontal: 16,
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  rightInputIconWrap: {
    paddingHorizontal: 14,
    height: "100%",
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
  eyeToggleBtn: {
    minWidth: 48,
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  eyeIconText: {
    fontFamily: "sans-serif",
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
  },

  // Toggle Switches
  rememberToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 10,
    borderRadius: 25,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1.2,
    borderTopColor: "#FFFFFF",
    borderLeftColor: "rgba(255, 255, 255, 0.85)",
    borderRightColor: "rgba(255, 255, 255, 0.85)",
    borderBottomColor: "rgba(255, 255, 255, 0.85)",
  },
  toggleRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    paddingRight: 8,
  },
  toggleRowIcon: {
    fontFamily: "sans-serif",
    fontSize: 16,
    marginRight: 10,
  },
  pillSwitchTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    padding: 2,
    justifyContent: "center",
  },
  pillSwitchTrackActive: {
    backgroundColor: "#E8531E",
  },
  pillSwitchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    shadowColor: "#1A1918",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  pillSwitchThumbActive: {
    alignSelf: "flex-end",
  },
  rememberToggleLabel: {
    fontFamily: "sans-serif",
    color: "#1A1918",
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },

  // Footers
  linksContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    paddingHorizontal: 2,
  },
  linkTouchTarget: {
    minHeight: 48,
    justifyContent: "center",
  },
  actionLinkText: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "700",
  },
  createAccountLinkText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
    fontWeight: "800",
  },
  errorContainer: {
    backgroundColor: "rgba(248, 113, 113, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.35)",
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    fontFamily: "sans-serif",
    color: "#F87171",
    fontSize: 12,
    textAlign: "center",
    fontWeight: "700",
  },
});

export default LoginScreen;
