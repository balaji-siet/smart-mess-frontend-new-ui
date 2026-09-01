import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  TextInput, 
  View, 
  KeyboardAvoidingView, 
  Platform, 
  ScrollView, 
  ActivityIndicator, 
  Alert, 
  TouchableOpacity,
  Pressable
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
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
  setFingerprintEnabled 
} from '../services/secureCredentialStorage';
import { normalizeRole } from '../utils/roleUtils';
import { networkService, NetworkState } from '../services/networkService';
import { authenticateWithBiometric, checkBiometricAvailability, BiometricStatus } from '../services/biometricAuth';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { StatusPill } from '../components/ui/StatusPill';
import { Icon } from '../components/ui/Icon';

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login, error, clearError, apiUrl, setCustomApiUrl } = useAuth();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  
  // Secure Remember Login state
  const [rememberAccount, setRememberAccount] = useState(true);
  const [savedStudent, setSavedStudent] = useState<RememberedAccount | null>(null);
  const [savedSupervisor, setSavedSupervisor] = useState<RememberedAccount | null>(null);
  const [savedLoggingIn, setSavedLoggingIn] = useState(false);
  const [biometricLoggingIn, setBiometricLoggingIn] = useState(false);
  const [studentFingerprintEnabled, setStudentFingerprintEnabled] = useState(false);
  const [supervisorFingerprintEnabled, setSupervisorFingerprintEnabled] = useState(false);
  const [enableFingerprint, setEnableFingerprint] = useState(false);
  const [biometricStatus, setBiometricStatus] = useState<BiometricStatus | null>(null);

  // Network State
  const [netState, setNetState] = useState<NetworkState>(networkService.getState());

  const selectedRole: RememberedRole = activeTab === 'Student' ? 'student' : 'supervisor';
  const selectedSavedAccount = activeTab === 'Student' ? savedStudent : savedSupervisor;
  const selectedFingerprintEnabled = activeTab === 'Student' ? studentFingerprintEnabled : supervisorFingerprintEnabled;
  const biometricReady = Boolean(biometricStatus?.available);

  useEffect(() => {
    const onNetChange = (state: NetworkState) => setNetState(state);
    networkService.on('change', onNetChange);
    setNetState(networkService.getState());
    return () => {
      networkService.off('change', onNetChange);
    };
  }, []);

  const loadSavedAccounts = async () => {
    try {
      const student = await getRememberedStudent();
      const supervisor = await getRememberedSupervisor();
      const [studentFp, supervisorFp, bioStatus] = await Promise.all([
        isFingerprintEnabled('student'),
        isFingerprintEnabled('supervisor'),
        checkBiometricAvailability(),
      ]);
      setSavedStudent(student);
      setSavedSupervisor(supervisor);
      setStudentFingerprintEnabled(Boolean(student && studentFp));
      setSupervisorFingerprintEnabled(Boolean(supervisor && supervisorFp));
      setBiometricStatus(bioStatus);
      setEnableFingerprint(activeTab === 'Student' ? Boolean(student && studentFp) : Boolean(supervisor && supervisorFp));
    } catch (e) {
      console.error('Failed to load remembered accounts', e);
    }
  };

  useEffect(() => {
    loadSavedAccounts();
  }, [activeTab]);

  // Server configuration settings state
  const [showSettings, setShowSettings] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(apiUrl);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [settingsPasswordInput, setSettingsPasswordInput] = useState('');

  // Forgot Password state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [recoveryRoll, setRecoveryRoll] = useState('');

  const toggleSettings = () => {
    if (showSettings) {
      setShowSettings(false);
      setSettingsUnlocked(false);
      setSettingsPasswordInput('');
    } else {
      setShowSettings(true);
    }
  };

  const checkSettingsPassword = () => {
    if (settingsPasswordInput === 'Balaji__5139') {
      setSettingsUnlocked(true);
      setSettingsPasswordInput('');
    } else {
      Alert.alert('Access Denied', 'Invalid password.');
    }
  };

  const saveCustomUrl = async () => {
    try {
      await setCustomApiUrl(customUrlInput);
      Alert.alert('Server Configuration', 'Backend server URL updated successfully.');
      setShowSettings(false);
      setSettingsUnlocked(false);
    } catch (e) {
      Alert.alert('Configuration Error', 'Failed to update server URL.');
    }
  };

  const resetCustomUrl = async () => {
    try {
      await setCustomApiUrl('http://10.0.2.2:5000/api');
      setCustomUrlInput('http://10.0.2.2:5000/api');
      Alert.alert('Server Configuration', 'Backend server URL reset to default emulator gateway.');
      setShowSettings(false);
      setSettingsUnlocked(false);
    } catch (e) {
      Alert.alert('Configuration Error', 'Failed to reset server URL.');
    }
  };

  const ensureExpectedRole = async (actualRole: string | undefined, expectedRole: RememberedRole) => {
    const normalizedActual = normalizeRole(actualRole);
    if (normalizedActual !== expectedRole) {
      throw new Error(`Account role mismatch: expected ${expectedRole}, got ${normalizedActual || 'unknown'}.`);
    }
  };

  const submitLogin = async (loginRollNumber: string, loginPassword: string, loginType: 'Student' | 'Supervisor') => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Sign In Unavailable',
        'Connection to SMART MESS server is required to sign in. Please check your network or connect to the campus Wi-Fi.'
      );
      return;
    }

    clearError();
    setLoading(true);
    try {
      const expectedRole: RememberedRole = loginType === 'Student' ? 'student' : 'supervisor';
      const authenticatedUser = await login(loginRollNumber.trim(), loginPassword.trim());
      await ensureExpectedRole(authenticatedUser.role, expectedRole);
      
      if (rememberAccount) {
        if (expectedRole === 'student') {
          await saveRememberedStudent(loginRollNumber.trim(), loginPassword.trim());
        } else {
          await saveRememberedSupervisor(loginRollNumber.trim(), loginPassword.trim());
        }
        await setFingerprintEnabled(expectedRole, enableFingerprint && biometricReady);
        await loadSavedAccounts();
      }
    } catch (err: any) {
      Alert.alert('Login Failed', err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!rollNumber.trim() || !password.trim()) {
      Alert.alert('Validation Error', 'Please fill in all fields.');
      return;
    }
    await submitLogin(rollNumber, password, activeTab);
  };

  const handleSavedLogin = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert('Sign In Unavailable', 'Connection to SMART MESS server is required to sign in.');
      return;
    }

    const account = selectedSavedAccount;
    if (!account || !account.identifier || !account.securePassword) {
      Alert.alert('Login Error', 'Saved credentials are unavailable.');
      return;
    }

    if (savedLoggingIn || loading) return;

    clearError();
    setSavedLoggingIn(true);
    try {
      const authenticatedUser = await login(account.identifier, account.securePassword);
      await ensureExpectedRole(authenticatedUser.role, selectedRole);
    } catch (err: any) {
      Alert.alert(
        'Login Failed',
        err.message || 'Saved account login failed. Please enter credentials manually or forget this account.'
      );
    } finally {
      setSavedLoggingIn(false);
    }
  };

  const handleFingerprintLogin = async () => {
    if (biometricLoggingIn || savedLoggingIn || loading) return;

    if (!selectedSavedAccount || !selectedFingerprintEnabled || !biometricReady) {
      Alert.alert('Fingerprint Unavailable', biometricStatus?.reason || 'Fingerprint login is not available for this account.');
      return;
    }

    clearError();
    setBiometricLoggingIn(true);
    try {
      const biometricOk = await authenticateWithBiometric();
      if (!biometricOk) {
        Alert.alert('Fingerprint Login Cancelled', 'Manual login is still available.');
        return;
      }

      const authenticatedUser = await login(selectedSavedAccount.identifier, selectedSavedAccount.securePassword);
      await ensureExpectedRole(authenticatedUser.role, selectedRole);
    } catch (err: any) {
      Alert.alert(
        'Fingerprint Login Failed',
        err.message || 'Connection to SMART MESS server is required to complete fingerprint login.'
      );
    } finally {
      setBiometricLoggingIn(false);
    }
  };

  const handleForgetAccount = async () => {
    if (activeTab === 'Student') {
      await removeRememberedStudent();
      setSavedStudent(null);
      setStudentFingerprintEnabled(false);
    } else {
      await removeRememberedSupervisor();
      setSavedSupervisor(null);
      setSupervisorFingerprintEnabled(false);
    }
    setEnableFingerprint(false);
  };

  const handleForgotPasswordSubmit = () => {
    if (!recoveryRoll.trim()) {
      Alert.alert('Validation Error', 'Please enter your Roll Number.');
      return;
    }
    
    const roll = recoveryRoll.trim().toUpperCase();
    if (roll === 'STUDENT' || roll === 'STUDENT@TEST.COM') {
      Alert.alert('Demo Account Credentials', 'Student Account:\nEmail: student@test.com\nPassword: Student@123');
    } else if (roll === 'SUPERVISOR' || roll === 'SUPERVISOR@TEST.COM') {
      Alert.alert('Demo Account Credentials', 'Supervisor Account:\nEmail: supervisor@test.com\nPassword: Supervisor@123');
    } else {
      Alert.alert('Instructions Sent', 'A password reset link has been dispatched to your registered college email.');
    }
    setIsForgotPassword(false);
    setRecoveryRoll('');
  };

  const getNetworkStatusType = () => {
    switch (netState) {
      case NetworkState.ONLINE:
        return 'online';
      case NetworkState.LOCAL_NETWORK:
        return 'local';
      case NetworkState.SERVER_UNAVAILABLE:
        return 'unavailable';
      case NetworkState.OFFLINE:
      default:
        return 'offline';
    }
  };

  const getNetworkStatusLabel = () => {
    switch (netState) {
      case NetworkState.ONLINE:
        return 'Online';
      case NetworkState.LOCAL_NETWORK:
        return 'Local Network';
      case NetworkState.SERVER_UNAVAILABLE:
        return 'Server Unavailable';
      case NetworkState.OFFLINE:
      default:
        return 'Offline';
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContainer} 
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER (~28%) */}
        <View style={styles.topSection}>
          <View style={styles.topBar}>
            <StatusPill 
              label={getNetworkStatusLabel()} 
              type={getNetworkStatusType()} 
              size="sm" 
            />
            <TouchableOpacity 
              style={styles.gearButton} 
              onPress={toggleSettings}
              accessibilityRole="button"
              accessibilityLabel="Server Configuration"
            >
              <Icon name="settings" size={16} color={colors.textOnDarkMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.brandTitle}>SMART MESS</Text>
          <Text style={styles.brandSubtitle}>Food Wastage Reduction System</Text>
          <Text style={styles.brandTagline}>Plan meals smarter. Reduce food waste.</Text>

          {/* ROLE SELECTOR: KINETIC ZERO PILL SELECTOR */}
          <View style={styles.roleSelectorWrapper}>
            <View style={styles.roleSelectorContainer}>
              <Pressable
                onPress={() => {
                  setActiveTab('Student');
                  clearError();
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'Student' }}
                style={[
                  styles.rolePill,
                  activeTab === 'Student' ? styles.rolePillActive : styles.rolePillInactive,
                ]}
              >
                <Text
                  style={[
                    styles.rolePillText,
                    activeTab === 'Student' ? styles.rolePillTextActive : styles.rolePillTextInactive,
                  ]}
                >
                  Student
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setActiveTab('Supervisor');
                  clearError();
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'Supervisor' }}
                style={[
                  styles.rolePill,
                  activeTab === 'Supervisor' ? styles.rolePillActive : styles.rolePillInactive,
                ]}
              >
                <Text
                  style={[
                    styles.rolePillText,
                    activeTab === 'Supervisor' ? styles.rolePillTextActive : styles.rolePillTextInactive,
                  ]}
                >
                  Supervisor
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SERVER CONFIG ACCORDION (If toggled) */}
        {showSettings && (
          <View style={styles.settingsModal}>
            <Text style={styles.settingsModalTitle}>⚙ Server Configuration</Text>
            {!settingsUnlocked ? (
              <>
                <Text style={styles.settingsModalDesc}>Enter configuration password to unlock:</Text>
                <TextInput
                  style={styles.settingsInput}
                  secureTextEntry
                  value={settingsPasswordInput}
                  onChangeText={setSettingsPasswordInput}
                  placeholder="Password"
                  placeholderTextColor="#889299"
                  autoCapitalize="none"
                />
                <PillButton
                  label="Unlock Settings"
                  onPress={checkSettingsPassword}
                  variant="dark"
                  size="sm"
                  style={{ marginTop: spacing.sm }}
                />
              </>
            ) : (
              <>
                <Text style={styles.settingsModalDesc}>Target API Base URL:</Text>
                <TextInput
                  style={styles.settingsInput}
                  value={customUrlInput}
                  onChangeText={setCustomUrlInput}
                  placeholder="http://10.0.2.2:5000/api"
                  placeholderTextColor="#889299"
                  autoCapitalize="none"
                />
                <View style={styles.settingsActionsRow}>
                  <PillButton
                    label="Save"
                    onPress={saveCustomUrl}
                    variant="accent"
                    size="sm"
                    style={{ flex: 1, marginRight: spacing.xs }}
                  />
                  <PillButton
                    label="Reset"
                    onPress={resetCustomUrl}
                    variant="dark"
                    size="sm"
                    style={{ flex: 1 }}
                  />
                </View>
              </>
            )}
          </View>
        )}

        {/* MAIN LOGIN CARD: LARGE ROUNDED LIGHT CARD (Radius 28, Pure Surface) */}
        <View style={[styles.mainCard, shadows.medium]}>
          <Text style={styles.cardHeading}>Welcome Back</Text>
          <Text style={styles.cardSubheading}>
            Sign in to continue to SMART MESS
          </Text>

          {/* ONE-TAP SAVED ACCOUNT CARD (If saved account exists) */}
          {selectedSavedAccount && !isForgotPassword && (
            <View style={styles.savedAccountContainer}>
              <View style={styles.savedAccountHeader}>
                <View style={styles.savedAccountIconCircle}>
                  <Icon name="user" size={14} color={colors.primaryDarkText} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.savedAccountTitle}>
                    {selectedSavedAccount.identifier}
                  </Text>
                  <Text style={styles.savedAccountSub}>
                    Remembered {activeTab} Account
                  </Text>
                </View>
                <TouchableOpacity onPress={handleForgetAccount} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Text style={styles.forgetBtnText}>Forget</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.savedActionRow}>
                <PillButton
                  label={`Sign In as ${selectedSavedAccount.identifier}`}
                  onPress={handleSavedLogin}
                  variant="dark"
                  loading={savedLoggingIn}
                  size="md"
                  style={{ flex: 1 }}
                />

                {selectedFingerprintEnabled && biometricReady && (
                  <TouchableOpacity
                    style={[styles.fingerprintQuickBtn, shadows.subtle]}
                    onPress={handleFingerprintLogin}
                    disabled={biometricLoggingIn}
                    accessibilityRole="button"
                    accessibilityLabel="Sign in with Fingerprint"
                  >
                    {biometricLoggingIn ? (
                      <ActivityIndicator size="small" color={colors.primaryDarkText} />
                    ) : (
                      <Icon name="fingerprint" size={24} color={colors.primaryDarkText} />
                    )}
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or enter credentials</Text>
                <View style={styles.dividerLine} />
              </View>
            </View>
          )}

          {/* FORGOT PASSWORD FORM */}
          {isForgotPassword ? (
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>
                {activeTab === 'Student' ? 'Roll Number / Email' : 'Supervisor ID / Email'}
              </Text>
              <TextInput
                style={styles.roundedInput}
                placeholder={activeTab === 'Student' ? 'e.g. 21CS001' : 'e.g. SUP001'}
                placeholderTextColor="#9EA6AB"
                value={recoveryRoll}
                onChangeText={setRecoveryRoll}
                autoCapitalize="none"
              />

              <PillButton
                label="Send Reset Instructions"
                onPress={handleForgotPasswordSubmit}
                variant="accent"
                size="lg"
                style={{ marginTop: spacing.lg }}
              />

              <TouchableOpacity
                style={styles.centerLinkBtn}
                onPress={() => setIsForgotPassword(false)}
              >
                <Text style={styles.secondaryLinkText}>← Back to Login</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* MANUAL LOGIN FORM */
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>
                {activeTab === 'Student' ? 'Roll Number / Email' : 'Supervisor ID / Email'}
              </Text>
              <TextInput
                style={styles.roundedInput}
                placeholder={activeTab === 'Student' ? 'e.g. 21CS001' : 'supervisor@test.com'}
                placeholderTextColor="#9EA6AB"
                value={rollNumber}
                onChangeText={setRollNumber}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>
                Password
              </Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Enter your password"
                  placeholderTextColor="#9EA6AB"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle password visibility"
                >
                  <Icon 
                    name={showPassword ? 'eye-off' : 'eye'} 
                    size={18} 
                    color={colors.secondaryDarkText} 
                  />
                </TouchableOpacity>
              </View>

              {/* REMEMBER ACCOUNT & FINGERPRINT TOGGLES */}
              <View style={styles.togglesRow}>
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setRememberAccount(!rememberAccount)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberAccount }}
                >
                  <View style={[styles.checkboxBox, rememberAccount && styles.checkboxBoxActive]}>
                    {rememberAccount && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <Text style={styles.toggleLabel}>Remember Account</Text>
                </TouchableOpacity>

                {biometricReady && (
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setEnableFingerprint(!enableFingerprint)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: enableFingerprint }}
                  >
                    <View style={[styles.checkboxBox, enableFingerprint && styles.checkboxBoxActive]}>
                      {enableFingerprint && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <Text style={styles.toggleLabel}>Fingerprint</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* PRIMARY LOGIN BUTTON: FULL WIDTH ACCENT YELLOW */}
              <PillButton
                label="LOGIN"
                onPress={handleLogin}
                variant="accent"
                size="lg"
                loading={loading}
                style={{ marginTop: spacing.lg }}
              />

              {/* BIOMETRIC QUICK BUTTON (When remembered account has fingerprint enabled) */}
              {selectedSavedAccount && selectedFingerprintEnabled && biometricReady && (
                <PillButton
                  label="Login with Fingerprint"
                  onPress={handleFingerprintLogin}
                  variant="dark"
                  size="md"
                  loading={biometricLoggingIn}
                  icon={<Icon name="fingerprint" size={18} color={colors.textOnDark} style={{ marginRight: spacing.xs }} />}
                  style={{ marginTop: spacing.sm }}
                />
              )}

              {/* FORGOT PASSWORD LINK */}
              <TouchableOpacity
                style={styles.forgotBtn}
                onPress={() => setIsForgotPassword(true)}
              >
                <Text style={styles.forgotBtnText}>Forgot Password?</Text>
              </TouchableOpacity>

              {/* STUDENT REGISTRATION LINK (Student Tab Only) */}
              {activeTab === 'Student' && (
                <View style={styles.registerRow}>
                  <Text style={styles.registerPrompt}>New Student? </Text>
                  <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                    <Text style={styles.registerLink}>Create Account</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>

        {/* BOTTOM SAFETY & SYSTEM IDENTIFIER */}
        <View style={styles.bottomSection}>
          <Text style={styles.versionText}>
            SMART MESS v9.0.0 • Hardware-Free Food Wastage Reduction
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.deepDark, // Dark slate base
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  // Top 28% Slate Header
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 54 : 36,
    paddingBottom: spacing.xxl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  gearButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: typography.hero, // 36
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.accentYellow,
    marginTop: 2,
    letterSpacing: 0.3,
  },
  brandTagline: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 4,
  },
  // Role Selector
  roleSelectorWrapper: {
    marginTop: spacing.lg,
  },
  roleSelectorContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    padding: 4,
  },
  rolePill: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePillActive: {
    backgroundColor: colors.accentYellow,
  },
  rolePillInactive: {
    backgroundColor: 'transparent',
  },
  rolePillText: {
    fontSize: typography.body,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  rolePillTextActive: {
    color: colors.primaryDarkText,
  },
  rolePillTextInactive: {
    color: colors.textOnDark,
  },
  // Main Card
  mainCard: {
    backgroundColor: colors.pureSurface, // #F7F8F6
    marginHorizontal: spacing.md,
    marginTop: -spacing.lg,
    borderRadius: radius.card, // 28
    padding: spacing.xl,
  },
  cardHeading: {
    fontSize: typography.sectionTitle,
    fontWeight: '800',
    color: colors.primaryDarkText,
    letterSpacing: -0.3,
  },
  cardSubheading: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
    marginTop: 2,
    marginBottom: spacing.lg,
  },
  // Inputs
  formContainer: {
    width: '100%',
  },
  inputLabel: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.primaryDarkText,
    marginBottom: spacing.xs,
    letterSpacing: 0.2,
  },
  roundedInput: {
    backgroundColor: colors.inputBackground, // #F0F2F3
    borderRadius: radius.input, // 20
    minHeight: 50,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    minHeight: 50,
  },
  passwordInput: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.primaryDarkText,
  },
  eyeBtn: {
    paddingHorizontal: spacing.md,
    height: 50,
    justifyContent: 'center',
  },
  // Toggles
  togglesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44, // Accessibility
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.secondaryDarkText,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  checkboxBoxActive: {
    backgroundColor: colors.accentYellow,
    borderColor: colors.accentYellow,
  },
  checkmark: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.primaryDarkText,
  },
  toggleLabel: {
    fontSize: typography.caption,
    fontWeight: '600',
    color: colors.secondaryDarkText,
  },
  // Saved Account Box
  savedAccountContainer: {
    backgroundColor: colors.lightSurface,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.subtleBorderLight,
  },
  savedAccountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  savedAccountIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedAccountTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.primaryDarkText,
  },
  savedAccountSub: {
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
  },
  forgetBtnText: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.error,
  },
  savedActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fingerprintQuickBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentYellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.inputBorder,
  },
  dividerText: {
    marginHorizontal: spacing.sm,
    fontSize: typography.micro,
    color: colors.secondaryDarkText,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  // Links
  forgotBtn: {
    alignSelf: 'center',
    marginTop: spacing.md,
    minHeight: 44,
    justifyContent: 'center',
  },
  forgotBtnText: {
    fontSize: typography.caption,
    fontWeight: '600',
    color: colors.secondaryDarkText,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xs,
    minHeight: 44,
  },
  registerPrompt: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
  },
  registerLink: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.primaryDarkText,
    textDecorationLine: 'underline',
  },
  centerLinkBtn: {
    alignSelf: 'center',
    marginTop: spacing.lg,
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryLinkText: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.secondaryDarkText,
  },
  // Settings Modal / Accordion
  settingsModal: {
    backgroundColor: colors.deepDark,
    borderRadius: radius.card,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.subtleBorderDark,
  },
  settingsModalTitle: {
    fontSize: typography.cardTitle,
    fontWeight: '700',
    color: colors.textOnDark,
    marginBottom: spacing.xs,
  },
  settingsModalDesc: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginBottom: spacing.sm,
  },
  settingsInput: {
    backgroundColor: colors.darkInput,
    borderRadius: radius.input,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    color: colors.textOnDark,
    fontSize: typography.body,
  },
  settingsActionsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
  // Bottom Section
  bottomSection: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  versionText: {
    fontSize: typography.micro,
    color: colors.textOnDarkMuted,
    letterSpacing: 0.3,
  },
});

export default LoginScreen;
