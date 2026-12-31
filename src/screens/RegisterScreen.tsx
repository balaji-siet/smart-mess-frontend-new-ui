import { GlassBackground } from "../components/GlassBackground";
import { GlassCard } from "../components/GlassCard";
import { GoldButton } from "../components/GoldButton";
import { LiquidSegmentedTabs, OtpFusionInput } from "../components/liquid";
import { smartMessGlassTheme } from "../theme/smartMessGlassTheme";
import { safeHaptics } from "../utils/haptics";
import React, { useState, useLayoutEffect, useRef } from "react";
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
  Modal,
  Pressable
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";
import { RootStackParamList } from "../navigation/AppNavigator";
import { isValidEmail, isValidPassword, validateIndianMobile } from "../utils/validationUtils";

type RegisterScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, "Register">;
type RegisterScreenRouteProp = RouteProp<RootStackParamList, "Register">;

interface Props {
  navigation: RegisterScreenNavigationProp;
  route?: RegisterScreenRouteProp;
}

const RegisterScreen: React.FC<Props> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { register, verifySupervisorCode, error, clearError } = useAuth();
  const { isDark, colors } = useTheme();
  const [activeTab, setActiveTab] = useState<"Student" | "Supervisor">(
    route?.params?.initialRole === "Supervisor" ? "Supervisor" : "Student"
  );
  const [supervisorPasscode, setSupervisorPasscode] = useState("");
  const [supervisorPasscodeVerified, setSupervisorPasscodeVerified] = useState(false);
  const [verifyingPasscode, setVerifyingPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [hostelBlock, setHostelBlock] = useState("");
  const [activePicker, setActivePicker] = useState<"department" | "hostelBlock" | null>(null);
  const DEPARTMENTS = ["CSE", "EEE", "ECE", "MECH", "CYS", "BIO", "DS", "ML", "CIVIL", "AGRI", "IT", "VLSI"] as const;
  const HOSTEL_BLOCKS = ["A", "B", "C", "D", "E"] as const;
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [authorizationCode, setAuthorizationCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // Input refs for smooth focus chaining
  const nameInputRef = useRef<TextInput>(null);
  const rollInputRef = useRef<TextInput>(null);
  const departmentInputRef = useRef<TextInput>(null);
  const hostelBlockInputRef = useRef<TextInput>(null);
  const mobileInputRef = useRef<TextInput>(null);
  const authCodeInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const clearFieldError = (fieldKey: string) => {
    if (fieldErrors[fieldKey]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    }
    if (error) clearError();
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    let firstInvalidRef: React.RefObject<TextInput | null> | null = null;

    // 1. Full Name
    if (!name.trim()) {
      errors.name = "Full name is required.";
      if (!firstInvalidRef) firstInvalidRef = nameInputRef;
    }

    // 2. Roll Number / Employee ID
    if (!rollNumber.trim()) {
      errors.rollNumber = activeTab === "Student" ? "Roll number is required." : "Employee ID is required.";
      if (!firstInvalidRef) firstInvalidRef = rollInputRef;
    }

    // 3. Department & Hostel Block (Student only)
    if (activeTab === "Student") {
      if (!department.trim()) {
        errors.department = "Department is required.";
        if (!firstInvalidRef) firstInvalidRef = departmentInputRef;
      }
      if (!hostelBlock.trim()) {
        errors.hostelBlock = "Hostel block is required.";
        if (!firstInvalidRef) firstInvalidRef = hostelBlockInputRef;
      }
    }

    // 4. Mobile Number (10-digit Indian mobile, starts with 6-9, supports +91/91)
    const phoneResult = validateIndianMobile(mobileNumber);
    if (!mobileNumber.trim()) {
      errors.mobileNumber = "Mobile number is required.";
      if (!firstInvalidRef) firstInvalidRef = mobileInputRef;
    } else if (!phoneResult.isValid) {
      errors.mobileNumber = "Enter a valid 10-digit mobile number.";
      if (!firstInvalidRef) firstInvalidRef = mobileInputRef;
    }

    // 5. Email Address
    if (!email.trim()) {
      errors.email = "Email address is required.";
      if (!firstInvalidRef) firstInvalidRef = emailInputRef;
    } else if (!isValidEmail(email)) {
      errors.email = "Enter a valid email address.";
      if (!firstInvalidRef) firstInvalidRef = emailInputRef;
    }

    // 6. Authorization Code (Supervisor only)
    if (activeTab === "Supervisor") {
      if (!authorizationCode.trim()) {
        errors.authorizationCode = "Admin authorization code is required.";
        if (!firstInvalidRef) firstInvalidRef = authCodeInputRef;
      }
    }

    // 7. Password (minimum 8 characters, reject 0-7, never trimmed)
    if (!password) {
      errors.password = "Password is required.";
      if (!firstInvalidRef) firstInvalidRef = passwordInputRef;
    } else if (!isValidPassword(password)) {
      errors.password = "Password must contain at least 8 characters.";
      if (!firstInvalidRef) firstInvalidRef = passwordInputRef;
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
      firstInvalidRef,
      phoneResult
    };
  };

  const handleRegister = async () => {
    if (loading) return;

    const { isValid, errors, firstInvalidRef, phoneResult } = validateForm();
    if (!isValid) {
      setFieldErrors(errors);
      safeHaptics.notificationError();
      firstInvalidRef?.current?.focus();
      return;
    }

    setLoading(true);
    try {
      await register(
        name.trim(),
        rollNumber.trim(),
        activeTab === "Student" ? department.trim() : "Administration",
        email.trim().toLowerCase(),
        password, // Raw password preserved; never automatically trimmed
        activeTab === "Student" ? hostelBlock.trim() : undefined,
        phoneResult.digits || mobileNumber.trim(),
        activeTab === "Supervisor" ? "supervisor" : "student",
        activeTab === "Supervisor" ? (authorizationCode.trim() || supervisorPasscode.trim()) : undefined
      );
      safeHaptics.notificationSuccess();
      Alert.alert("Registration Successful", "Registration successful! Please log in.");
      navigation.navigate("Login");
    } catch (err: any) {
      safeHaptics.notificationError();
      const msg = err?.message || err?.error || error || "Registration failed. Try again.";
      if (/password/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, password: msg }));
        passwordInputRef.current?.focus();
      } else if (/email/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, email: msg }));
        emailInputRef.current?.focus();
      } else if (/mobile|phone/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, mobileNumber: msg }));
        mobileInputRef.current?.focus();
      } else if (/auth|provision|code|key/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, authorizationCode: msg }));
        authCodeInputRef.current?.focus();
      } else if (/roll|employee/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, rollNumber: msg }));
        rollInputRef.current?.focus();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassBackground style={styles.container}>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          zIndex: 20,
          backgroundColor: isDark ? "rgba(16, 14, 13, 0.72)" : "rgba(255, 245, 238, 0.78)",
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, backgroundColor: "transparent" }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContainer,
            {
              paddingTop: Math.max(insets.top + 12, 24),
              paddingBottom: Math.max(insets.bottom + 28, 40),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          nestedScrollEnabled={true}
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          <View style={styles.contentWrap}>

            {/* Frameless Top Header */}
            <View style={styles.topBar}>
              <View style={styles.topLeftGroup}>
                <TouchableOpacity
                  style={[
                    styles.backBtn,
                    { backgroundColor: "transparent", borderWidth: 1.25, borderColor: isDark ? "rgba(255, 255, 255, 0.35)" : "rgba(26, 25, 24, 0.18)" },
                    isDark && {
                      backgroundColor: "rgba(16, 14, 13, 0.78)",
                      borderColor: "rgba(255, 255, 255, 0.16)",
                      borderTopColor: "rgba(255, 255, 255, 0.16)",
                      borderLeftColor: "rgba(255, 255, 255, 0.16)",
                      borderRightColor: "rgba(255, 255, 255, 0.16)",
                      borderBottomColor: "rgba(255, 255, 255, 0.16)",
                      borderWidth: 1,
                    },
                  ]}
                  onPress={() => navigation.goBack()}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Back to Sign In"
                >
                  <Text style={[styles.backIcon, { color: isDark ? "#FFFFFF" : "#D94514" }]}>‹</Text>
                </TouchableOpacity>

                <View style={styles.topTitleWrap}>
                  <Text style={[styles.topBarTitle, { color: colors.textPrimary }]} numberOfLines={1} accessibilityRole="header">
                    Sign Up
                  </Text>
                </View>
              </View>
            </View>

            {/* 1. Floating Hero Register Card */}
            <GlassCard style={styles.heroCard}>
              <View style={styles.titleSection}>
                <View style={[styles.portalPill, isDark && { backgroundColor: "rgba(16, 14, 13, 0.72)", borderColor: "rgba(255, 255, 255, 0.14)" }]}>
                  <Text style={[styles.portalSubTitle, { color: isDark ? "#FFFFFF" : "#D94514" }]}>
                    {activeTab === "Student" ? "STUDENT PORTAL" : "SUPERVISOR PORTAL"}
                  </Text>
                </View>
                <View style={[styles.newAccountBadge, isDark && { backgroundColor: "rgba(16, 14, 13, 0.72)", borderColor: "rgba(255, 255, 255, 0.14)" }]}>
                  <Text style={[styles.newAccountBadgeText, { color: isDark ? "#FFFFFF" : "#D94514" }]}>New Account</Text>
                </View>
              </View>

              <Text style={[styles.pageTitle, { color: colors.textPrimary }]} accessibilityRole="header">Register</Text>
            </GlassCard>

            {/* 2. Floating Role Segmented Control */}
            <LiquidSegmentedTabs
              tabs={[
                { key: "Student", label: "🎓 Student" },
                { key: "Supervisor", label: "🛡️ Supervisor" },
              ]}
              activeKey={activeTab}
              onChange={(key) => {
                clearError();
                setFieldErrors({});
                setPasscodeError(null);
                setActiveTab(key as "Student" | "Supervisor");
              }}
              style={styles.roleTabs}
              accessibilityLabel="Account role"
            />

            {/* 3. Floating Registration Form Card */}
            <GlassCard style={styles.card} strong>
              {/* Error Message Box */}
              {(error || passcodeError) && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{passcodeError || error}</Text>
                </View>
              )}

              {activeTab === "Supervisor" && !supervisorPasscodeVerified ? (
                <View style={styles.formContainer}>
                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>SUPERVISOR REGISTRATION PASSCODE</Text>
                    <OtpFusionInput
                      length={4}
                      value={supervisorPasscode}
                      onChange={(code) => {
                        setPasscodeError(null);
                        clearError();
                        setSupervisorPasscode(code);
                      }}
                      onComplete={async (code) => {
                        if (verifyingPasscode) return;
                        const cleaned = code.trim();
                        setVerifyingPasscode(true);
                        setPasscodeError(null);
                        const ok = await verifySupervisorCode(cleaned);
                        setVerifyingPasscode(false);
                        if (ok) {
                          setAuthorizationCode(cleaned);
                          setSupervisorPasscodeVerified(true);
                          safeHaptics.notificationSuccess();
                        } else {
                          safeHaptics.notificationError();
                        }
                      }}
                      verified={supervisorPasscodeVerified}
                      verifiedLabel="Passcode Verified"
                      accessibilityLabel="Supervisor registration passcode"
                    />
                  </View>

                  <GoldButton
                    title="Verify Passcode  →"
                    onPress={async () => {
                      if (verifyingPasscode) return;
                      if (supervisorPasscode.trim().length < 4) {
                        setPasscodeError("Enter the 4-digit supervisor registration passcode.");
                        safeHaptics.notificationError();
                        return;
                      }
                      const cleaned = supervisorPasscode.trim();
                      setVerifyingPasscode(true);
                      setPasscodeError(null);
                      const ok = await verifySupervisorCode(cleaned);
                      setVerifyingPasscode(false);
                      if (ok) {
                        setAuthorizationCode(cleaned);
                        setSupervisorPasscodeVerified(true);
                        safeHaptics.notificationSuccess();
                      } else {
                        safeHaptics.notificationError();
                      }
                    }}
                    loading={verifyingPasscode}
                    disabled={verifyingPasscode}
                    variant="primary"
                    style={styles.registerBtn}
                    accessibilityLabel="Verify Supervisor Passcode"
                  />

                  <View style={styles.loginLinkContainer}>
                    <Text style={[styles.loginText, { color: colors.textSecondary }]}>Already registered? </Text>
                    <TouchableOpacity
                      style={styles.signInLinkBtn}
                      onPress={() => {
                        clearError();
                        navigation.navigate("Login");
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Sign In to existing account"
                    >
                      <Text style={[styles.loginLink, { color: isDark ? "#F26A21" : "#D94514" }]}>Sign In</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
              /* Registration Form */
              <View style={styles.formContainer}>
              {/* Full Name */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>FULL NAME</Text>
                <TextInput
                  ref={nameInputRef}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)", borderRadius: 22, paddingHorizontal: 16, minHeight: 50, color: isDark ? "#000000" : "#1C1917" },
                    focusedField === "name" && styles.inputFocused,
                    !!fieldErrors.name && styles.inputError
                  ]}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor="#E8531E"
                  selectionColor="rgba(232, 83, 30, 0.25)"
                  placeholder="e.g. Alice Smith"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                  accessibilityLabel="Full Name"
                  value={name}
                  onChangeText={(text) => {
                    clearFieldError("name");
                    setName(text);
                  }}
                  returnKeyType="next"
                  onSubmitEditing={() => rollInputRef.current?.focus()}
                />
                {fieldErrors.name && (
                  <Text style={styles.inlineErrorText}>{fieldErrors.name}</Text>
                )}
              </View>

              {/* Roll Number / Staff ID */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  {activeTab === "Student" ? "ROLL NUMBER" : "STAFF ID"}
                </Text>
                <TextInput
                  ref={rollInputRef}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)", borderRadius: 22, paddingHorizontal: 16, minHeight: 50, color: isDark ? "#000000" : "#1C1917" },
                    styles.tabularInput,
                    focusedField === "rollNumber" && styles.inputFocused,
                    !!fieldErrors.rollNumber && styles.inputError
                  ]}
                  onFocus={() => setFocusedField("rollNumber")}
                  onBlur={() => setFocusedField(null)}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor="#E8531E"
                  selectionColor="rgba(232, 83, 30, 0.25)"
                  placeholder={activeTab === "Student" ? "e.g. RA1001" : "e.g. SUP104"}
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                  accessibilityLabel={activeTab === "Student" ? "Roll Number" : "Staff ID"}
                  value={rollNumber}
                  onChangeText={(text) => {
                    clearFieldError("rollNumber");
                    setRollNumber(text);
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => {
                    if (activeTab === "Student") {
                      departmentInputRef.current?.focus();
                    } else {
                      authCodeInputRef.current?.focus();
                    }
                  }}
                />
                {fieldErrors.rollNumber && (
                  <Text style={styles.inlineErrorText}>{fieldErrors.rollNumber}</Text>
                )}
              </View>

              {/* Admin Authorization Code (Supervisor Only) */}
              {activeTab === "Supervisor" && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>ADMIN AUTHORIZATION CODE</Text>
                  <TextInput
                    ref={authCodeInputRef}
                    style={[
                      styles.input,
                    { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)", borderRadius: 22, paddingHorizontal: 16, minHeight: 50, color: isDark ? "#000000" : "#1C1917" },
                      focusedField === "authorizationCode" && styles.inputFocused,
                      !!fieldErrors.authorizationCode && styles.inputError
                    ]}
                    onFocus={() => setFocusedField("authorizationCode")}
                    onBlur={() => setFocusedField(null)}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    cursorColor="#E8531E"
                    selectionColor="rgba(232, 83, 30, 0.25)"
                    placeholder="Enter Admin Provisioning Key"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                    accessibilityLabel="Admin Authorization Code"
                    secureTextEntry
                    value={authorizationCode}
                    onChangeText={(text) => {
                      clearFieldError("authorizationCode");
                      setAuthorizationCode(text);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    onSubmitEditing={() => mobileInputRef.current?.focus()}
                  />
                  {fieldErrors.authorizationCode && (
                    <Text style={styles.inlineErrorText}>{fieldErrors.authorizationCode}</Text>
                  )}
                </View>
              )}

              {/* Department & Hostel Block (Student Only) */}
              {activeTab === "Student" && (
                <>
                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>DEPARTMENT</Text>
                    <TouchableOpacity
                      style={[
                        styles.input,
                        { justifyContent: "center", minHeight: 50, borderRadius: 22, paddingHorizontal: 16, backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)" },
                        !!fieldErrors.department && styles.inputError
                      ]}
                      onPress={() => setActivePicker("department")}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Select Department"
                    >
                      <Text style={{ color: department ? (isDark ? "#000000" : colors.textPrimary) : (isDark ? "rgba(0,0,0,0.65)" : colors.textMuted), fontSize: 15 }}>
                        {department || "Select Department"}
                      </Text>
                    </TouchableOpacity>
                    {fieldErrors.department && (
                      <Text style={styles.inlineErrorText}>{fieldErrors.department}</Text>
                    )}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>HOSTEL BLOCK</Text>
                    <TouchableOpacity
                      style={[
                        styles.input,
                        { justifyContent: "center", minHeight: 50, borderRadius: 22, paddingHorizontal: 16, backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)" },
                        !!fieldErrors.hostelBlock && styles.inputError
                      ]}
                      onPress={() => setActivePicker("hostelBlock")}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Select Hostel Block"
                    >
                      <Text style={{ color: hostelBlock ? (isDark ? "#000000" : colors.textPrimary) : (isDark ? "rgba(0,0,0,0.65)" : colors.textMuted), fontSize: 15 }}>
                        {hostelBlock ? `Block ${hostelBlock}` : "Select Hostel Block"}
                      </Text>
                    </TouchableOpacity>
                    {fieldErrors.hostelBlock && (
                      <Text style={styles.inlineErrorText}>{fieldErrors.hostelBlock}</Text>
                    )}
                  </View>

                  <Modal
                    visible={activePicker !== null}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setActivePicker(null)}
                  >
                    <Pressable
                      style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "center", padding: 24 }}
                      onPress={() => setActivePicker(null)}
                    >
                      <View
                        style={{
                          maxHeight: 420,
                          borderRadius: 24,
                          backgroundColor: isDark ? "#1C1917" : "#FFFFFF",
                          paddingTop: 18,
                          paddingHorizontal: 18,
                          paddingBottom: 18,
                          overflow: "hidden",
                        }}
                      >
                        <Text style={{ color: isDark ? "#FF9E57" : "#D94514", fontSize: 16, fontWeight: "700", marginBottom: 10 }}>
                          {activePicker === "department" ? "Select Department" : "Select Hostel Block"}
                        </Text>
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                          {(activePicker === "department" ? DEPARTMENTS : HOSTEL_BLOCKS).map((opt) => {
                            const selected = activePicker === "department" ? department === opt : hostelBlock === opt;
                            return (
                              <TouchableOpacity
                                key={opt}
                                style={{
                                  minHeight: 48,
                                  justifyContent: "center",
                                  paddingHorizontal: 14,
                                  marginBottom: 8,
                                  borderRadius: 14,
                                  borderWidth: 1,
                                  borderColor: isDark ? "#F26A21" : "#E8531E",
                                  backgroundColor: selected ? "rgba(242, 106, 33, 0.18)" : "transparent",
                                }}
                                onPress={() => {
                                  if (activePicker === "department") {
                                    clearFieldError("department");
                                    setDepartment(opt);
                                  } else {
                                    clearFieldError("hostelBlock");
                                    setHostelBlock(opt);
                                  }
                                  setActivePicker(null);
                                }}
                              >
                                <Text style={{ color: isDark ? "#FFFFFF" : "#1A1918", fontSize: 15, fontWeight: selected ? "700" : "500" }}>
                                  {activePicker === "hostelBlock" ? `Block ${opt}` : opt}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      </View>
                    </Pressable>
                  </Modal>
                </>
              )}

              {/* Mobile Number */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>MOBILE NUMBER</Text>
                <TextInput
                  ref={mobileInputRef}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)", borderRadius: 22, paddingHorizontal: 16, minHeight: 50, color: isDark ? "#000000" : "#1C1917" },
                    styles.tabularInput,
                    focusedField === "mobileNumber" && styles.inputFocused,
                    !!fieldErrors.mobileNumber && styles.inputError
                  ]}
                  onFocus={() => setFocusedField("mobileNumber")}
                  onBlur={() => setFocusedField(null)}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor="#E8531E"
                  selectionColor="rgba(232, 83, 30, 0.25)"
                  placeholder="Enter 10-digit mobile number"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                  accessibilityLabel="Mobile Number"
                  value={mobileNumber}
                  onChangeText={(text) => {
                    clearFieldError("mobileNumber");
                    setMobileNumber(text.replace(/\D/g, "").slice(0, 10));
                  }}
                  keyboardType="number-pad"
                  maxLength={10}
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                />
                {fieldErrors.mobileNumber && (
                  <Text style={styles.inlineErrorText}>{fieldErrors.mobileNumber}</Text>
                )}
              </View>

              {/* Email Address */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>EMAIL ADDRESS</Text>
                <TextInput
                  ref={emailInputRef}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? "#F26A21" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.10)", borderRadius: 22, paddingHorizontal: 16, minHeight: 50, color: isDark ? "#000000" : "#1C1917" },
                    focusedField === "email" && styles.inputFocused,
                    !!fieldErrors.email && styles.inputError
                  ]}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  cursorColor="#E8531E"
                  selectionColor="rgba(232, 83, 30, 0.25)"
                  placeholder="e.g. alice@college.edu"
                  placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                  accessibilityLabel="Email Address"
                  value={email}
                  onChangeText={(text) => {
                    clearFieldError("email");
                    setEmail(text);
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                />
                {fieldErrors.email && (
                  <Text style={styles.inlineErrorText}>{fieldErrors.email}</Text>
                )}
              </View>

              {/* Password with Show/Hide Toggle */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>PASSWORD</Text>
                <View
                  style={[
                    styles.inputContainer,
                    { backgroundColor: isDark ? "#F26A21" : "transparent", borderWidth: isDark ? 1 : 0, borderColor: isDark ? "rgba(242, 106, 33, 0.9)" : "transparent", borderBottomWidth: isDark ? 1 : StyleSheet.hairlineWidth, borderBottomColor: isDark ? "rgba(242, 106, 33, 0.9)" : "rgba(26, 25, 24, 0.08)" },
                    focusedField === "password" && styles.inputFocused,
                    !!fieldErrors.password && styles.inputContainerError
                  ]}
                >
                  <TextInput
                    ref={passwordInputRef}
                    style={[styles.inputWithToggle, { color: isDark ? "#000000" : colors.textPrimary }]}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    cursorColor="#E8531E"
                    selectionColor="rgba(232, 83, 30, 0.25)"
                    placeholder="Create a strong password"
                    placeholderTextColor={isDark ? "rgba(0, 0, 0, 0.65)" : colors.textMuted}
                    accessibilityLabel="Password"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={(text) => {
                      clearFieldError("password");
                      setPassword(text);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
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
                {fieldErrors.password && (
                  <Text style={styles.inlineErrorText}>{fieldErrors.password}</Text>
                )}
              </View>

              {/* Register CTA */}
              <GoldButton
                title="Create Account  →"
                onPress={handleRegister}
                loading={loading}
                disabled={loading}
                variant="primary"
                style={styles.registerBtn}
                accessibilityLabel="Create Account"
              />

              <View style={styles.loginLinkContainer}>
                <Text style={[styles.loginText, { color: colors.textSecondary }]}>Already registered? </Text>
                <TouchableOpacity
                  style={styles.signInLinkBtn}
                  onPress={() => {
                    clearError();
                    navigation.navigate("Login");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Sign In to existing account"
                >
                  <Text style={[styles.loginLink, { color: isDark ? "#F26A21" : "#D94514" }]}>Sign In</Text>
                </TouchableOpacity>
              </View>
              </View>
              )}
            </GlassCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  contentWrap: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    gap: 14,
  },
  heroCard: {
    width: "100%",
    padding: 20,
    borderRadius: 32,
  },
  card: {
    width: "100%",
    padding: 20,
    borderRadius: 32,
  },

  // Top Bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  topLeftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  backBtn: {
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
  backIcon: {
    fontFamily: "sans-serif",
    fontSize: 26,
    lineHeight: 28,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
    color: "#D94514",
    fontWeight: "500",
  },
  settingsIcon: {
    fontFamily: "sans-serif",
    fontSize: 18,
    color: "#D94514",
  },
  topTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
  },
  topBarTitle: {
    fontFamily: "sans-serif",
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: -0.3,
  },
  topOrangeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E8531E",
    marginRight: 8,
  },

  // Sub-header
  titleSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  portalPill: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  portalSubTitle: {
    fontFamily: "sans-serif",
    fontSize: 12,
    fontWeight: "800",
    color: "#D94514",
    letterSpacing: 0.9,
  },
  pageTitle: {
    fontFamily: "sans-serif",
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1918",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  newAccountBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  newAccountBadgeText: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 12,
    fontWeight: "800",
  },

  // Banner Sub-Card
  bannerCard: {
    flexDirection: "row",
    borderRadius: 20,
    padding: 12,
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  bannerLeftIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  bannerIconText: {
    fontFamily: "sans-serif",
    fontSize: 20,
  },
  bannerContent: {
    flex: 1,
  },
  bannerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  bannerTitle: {
    fontFamily: "sans-serif",
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1918",
    marginRight: 6,
  },
  bannerGreenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#22C55E",
  },
  bannerDesc: {
    fontFamily: "sans-serif",
    fontSize: 14,
    color: "#5C5855",
    lineHeight: 19,
  },

  // Role Toggle
  roleTabs: {
    marginVertical: 2,
  },

  // Error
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

  // Form Fields
  formContainer: {
    width: "100%",
  },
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
  inputFocused: {
    borderColor: "#E8531E",
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: "#F87171",
    borderWidth: 1.5,
  },
  input: {
    ...smartMessGlassTheme.input,
    backgroundColor: "#FFFFFF",
    color: "#1A1918",
    borderColor: "rgba(26, 25, 24, 0.12)",
    borderWidth: 1,
    borderRadius: 26,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
    fontSize: 14,
  },
  tabularInput: {
    fontVariant: ["tabular-nums"],
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    ...smartMessGlassTheme.input,
    backgroundColor: "#FFFFFF",
    borderColor: "rgba(26, 25, 24, 0.12)",
    borderWidth: 1,
    borderRadius: 26,
    minHeight: 52,
    height: 52,
  },
  inputContainerError: {
    borderColor: "#F87171",
    borderWidth: 1.5,
  },
  inputWithToggle: {
    fontFamily: "sans-serif",
    flex: 1,
    color: "#1A1918",
    paddingHorizontal: 16,
    fontSize: 14,
    height: "100%",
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
  inlineErrorText: {
    fontFamily: "sans-serif",
    color: "#F87171",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
    marginLeft: 4,
  },

  // CTA Button
  registerBtn: {
    marginTop: 12,
    borderRadius: 28,
    minHeight: 54,
  },

  // Footer Link
  loginLinkContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 14,
  },
  loginText: {
    fontFamily: "sans-serif",
    color: "#5C5855",
    fontSize: 14,
    fontWeight: "500",
  },
  signInLinkBtn: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  loginLink: {
    fontFamily: "sans-serif",
    color: "#D94514",
    fontSize: 14,
    fontWeight: "800",
  },
});

export default RegisterScreen;
