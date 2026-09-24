import React, { useState } from 'react';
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
  Image
} from 'react-native';
import { useAuth, getApiUrl } from '../context/AuthContext';
import axios from 'axios';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';
import ChangePasswordModal from '../components/ChangePasswordModal';
import DevicePinModal from '../components/DevicePinModal';
import { checkDeviceCapability } from '../services/deviceSecurityService';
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
} from '../services/secureCredentialStorage';
import { normalizeRole } from '../utils/roleUtils';
import { networkService, NetworkState } from '../services/networkService';
import { authenticateWithBiometric, checkBiometricAvailability, BiometricStatus } from '../services/biometricAuth';
import { useFingerprintAuth } from '../hooks/useFingerprintAuth';

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login, logout, error, clearError, apiUrl, setCustomApiUrl } = useAuth();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  
  // Secure Remember Login state
  const [rememberAccount, setRememberAccount] = useState(true);
  const [savedStudent, setSavedStudent] = useState<RememberedAccount | null>(null);
  const [savedSupervisor, setSavedSupervisor] = useState<RememberedAccount | null>(null);
  const [savedLoggingIn, setSavedLoggingIn] = useState(false);
  const [biometricLoggingIn, setBiometricLoggingIn] = useState(false);
  const [enableFingerprint, setEnableFingerprint] = useState(false);
  const [biometricStatus, setBiometricStatus] = useState<BiometricStatus | null>(null);

  const selectedRole: RememberedRole = activeTab === 'Student' ? 'student' : 'supervisor';
  const selectedSavedAccount = activeTab === 'Student' ? savedStudent : savedSupervisor;
  const biometricReady = Boolean(biometricStatus?.available);

  // ─── Centralized Fingerprint Visibility Hook ───
  const fingerprint = useFingerprintAuth(selectedRole);

  const loadSavedAccounts = async () => {
    try {
      const student = await getRememberedStudent();
      const supervisor = await getRememberedSupervisor();
      const bioStatus = await checkBiometricAvailability();
      setSavedStudent(student);
      setSavedSupervisor(supervisor);
      setBiometricStatus(bioStatus);
      setEnableFingerprint(fingerprint.isEnabled);
    } catch (e) {
      console.error('Failed to load remembered accounts', e);
    }
  };

  React.useEffect(() => {
    loadSavedAccounts();
    fingerprint.refresh();
  }, [activeTab]);
  
  // Settings/Server configuration state
  const [showSettings, setShowSettings] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(apiUrl);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [settingsPasswordInput, setSettingsPasswordInput] = useState('');

  // Forgot Password flow state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [recoveryRoll, setRecoveryRoll] = useState('');
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);

  // Device PIN fallback state for non-biometric devices
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinModalTitle, setPinModalTitle] = useState('Authorize Action');
  const [pinPendingAction, setPinPendingAction] = useState<(() => void) | null>(null);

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
      await setCustomApiUrl('');
      setCustomUrlInput(getApiUrl());
      Alert.alert('Server Configuration', 'Reset to default built-in URL.');
      setShowSettings(false);
      setSettingsUnlocked(false);
    } catch (e) {
      Alert.alert('Configuration Error', 'Failed to reset URL.');
    }
  };

  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [runningDiag, setRunningDiag] = useState(false);

  const runDiagnostics = async () => {
    setRunningDiag(true);
    setDiagnostics({
      serverUrl: customUrlInput,
      backendReachable: 'Checking...',
      dbReachable: 'Checking...',
      responseTime: '---',
      apiVersion: '---',
      lastError: 'None'
    });

    const startTime = Date.now();
    try {
      // Fetch root ping info
      const rootUrl = customUrlInput.endsWith('/api') ? customUrlInput.replace('/api', '') : customUrlInput;
      const response = await axios.get(rootUrl, { timeout: 6000 });
      const duration = Date.now() - startTime;

      setDiagnostics({
        serverUrl: customUrlInput,
        backendReachable: 'Reachable',
        dbReachable: 'Reachable',
        responseTime: `${duration}ms`,
        apiVersion: response.data.version || '1.0.0',
        lastError: 'None'
      });
    } catch (err: any) {
      setDiagnostics({
        serverUrl: customUrlInput,
        backendReachable: 'Failed',
        dbReachable: 'Failed',
        responseTime: '---',
        apiVersion: '---',
        lastError: err.message || 'Network Timeout'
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

  const submitLogin = async (loginRollNumber: string, loginPassword: string, loginType: 'Student' | 'Supervisor' = activeTab) => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Sign In Unavailable',
        'Connection to SMART MESS server is required to sign in.'
      );
      return;
    }

    clearError();
    setLoading(true);
    try {
      const expectedRole: RememberedRole = loginType === 'Student' ? 'student' : 'supervisor';
      const authenticatedUser = await login(loginRollNumber.trim(), loginPassword.trim());
      await ensureExpectedRole(authenticatedUser.role, expectedRole);
      
      // Save credentials in secure storage if remember account is checked
      if (rememberAccount) {
        if (expectedRole === 'student') {
          await saveRememberedStudent(loginRollNumber.trim(), loginPassword.trim());
        } else {
          await saveRememberedSupervisor(loginRollNumber.trim(), loginPassword.trim());
        }
        await setFingerprintEnabled(expectedRole, enableFingerprint && biometricReady);
        await loadSavedAccounts();
        await fingerprint.refresh();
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

  const executeSavedLogin = async (account: RememberedAccount) => {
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

  const handleSavedLogin = async () => {
    const isOffline = !networkService.isBackendReachable() && networkService.getState() !== NetworkState.LOCAL_NETWORK;
    if (isOffline) {
      Alert.alert(
        'Sign In Unavailable',
        'Connection to SMART MESS server is required to sign in.'
      );
      return;
    }

    const account = selectedSavedAccount;
    if (!account || !account.identifier || !account.securePassword) {
      Alert.alert('Login Error', 'Saved credentials are unavailable.');
      return;
    }

    if (savedLoggingIn || loading) return;

    // Device-Aware Authentication Policy:
    // CASE A: Biometric hardware supported & enrolled -> Fingerprint ONLY
    // CASE B: Supported but not enrolled -> Blocked with enrollment requirement
    // CASE C: Unsupported hardware -> SMART MESS 4-digit PIN
    const deviceCapability = await checkDeviceCapability();
    if (deviceCapability === 'biometric_ready') {
      const biometricOk = await authenticateWithBiometric('Authorize One-Tap Login');
      if (!biometricOk) {
        // Biometric cancelled or failed -> stay on Login screen with zero sessions created
        return;
      }
      await executeSavedLogin(account);
    } else if (deviceCapability === 'biometric_not_enrolled') {
      Alert.alert(
        'Fingerprint Required',
        'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
      );
      return;
    } else {
      // CASE C: Non-biometric device -> prompt for SMART MESS 4-digit PIN
      setPinPendingAction(() => () => executeSavedLogin(account));
      setPinModalTitle('Enter PIN for One-Tap Login');
      setShowPinModal(true);
    }
  };

  const handleCreateAccountPress = async () => {
    clearError();
    const deviceCapability = await checkDeviceCapability();
    if (deviceCapability === 'biometric_ready') {
      const biometricOk = await authenticateWithBiometric('Authorize Account Creation');
      if (!biometricOk) return;
      navigation.navigate('Register');
    } else if (deviceCapability === 'biometric_not_enrolled') {
      Alert.alert(
        'Fingerprint Required',
        'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
      );
    } else {
      setPinPendingAction(() => () => navigation.navigate('Register'));
      setPinModalTitle('Enter PIN to Create Account');
      setShowPinModal(true);
    }
  };

  const handleForgotPasswordPress = async () => {
    clearError();
    const deviceCapability = await checkDeviceCapability();
    if (deviceCapability === 'biometric_ready') {
      const biometricOk = await authenticateWithBiometric('Authorize Password Recovery');
      if (!biometricOk) return;
      setIsForgotPassword(true);
    } else if (deviceCapability === 'biometric_not_enrolled') {
      Alert.alert(
        'Fingerprint Required',
        'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
      );
    } else {
      setPinPendingAction(() => () => setIsForgotPassword(true));
      setPinModalTitle('Enter PIN for Password Recovery');
      setShowPinModal(true);
    }
  };

  const handleChangePasswordPress = async () => {
    clearError();
    const deviceCapability = await checkDeviceCapability();
    if (deviceCapability === 'biometric_ready') {
      const biometricOk = await authenticateWithBiometric('Authorize Password Change');
      if (!biometricOk) return;
      setShowChangePasswordModal(true);
    } else if (deviceCapability === 'biometric_not_enrolled') {
      Alert.alert(
        'Fingerprint Required',
        'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
      );
    } else {
      setPinPendingAction(() => () => setShowChangePasswordModal(true));
      setPinModalTitle('Enter PIN for Password Change');
      setShowPinModal(true);
    }
  };


  const handleForgetAccount = async () => {
    if (activeTab === 'Student') {
      await removeRememberedStudent();
      setSavedStudent(null);
    } else {
      await removeRememberedSupervisor();
      setSavedSupervisor(null);
    }
    setEnableFingerprint(false);
    await fingerprint.refresh();
  };

  const handleForgotPasswordSubmit = () => {
    if (!recoveryRoll.trim()) {
      Alert.alert('Validation Error', 'Please enter your Roll Number.');
      return;
    }
    
    const roll = recoveryRoll.trim().toUpperCase();
    if (roll === 'STUDENT' || roll === 'STUDENT@TEST.COM') {
      Alert.alert(
        'Demo Account Credentials',
        'Student Account:\nEmail: student@test.com\nPassword: Student@123'
      );
    } else if (roll === 'SUPERVISOR' || roll === 'SUPERVISOR@TEST.COM') {
      Alert.alert(
        'Demo Account Credentials',
        'Supervisor Account:\nEmail: supervisor@test.com\nPassword: Supervisor@123'
      );
    } else {
      Alert.alert(
        'Instructions Sent',
        'A simulation password reset link has been dispatched to your registered college email address.'
      );
    }
    setIsForgotPassword(false);
    setRecoveryRoll('');
  };

  const handleSupervisorDemo = async () => {
    setActiveTab('Supervisor');
    setRollNumber('supervisor@test.com');
    setPassword('Supervisor@123');
    await submitLogin('supervisor@test.com', 'Supervisor@123', 'Supervisor');
  };

  const handleStudentDemo = async () => {
    setActiveTab('Student');
    setRollNumber('student@test.com');
    setPassword('Student@123');
    await submitLogin('student@test.com', 'Student@123', 'Student');
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <AnimatedCard style={styles.card} delay={100}>
          
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerBtnPlaceholder} />
            <Text style={styles.headerTitle}>
              {isForgotPassword ? 'Reset Password' : 'Portal Login'}
            </Text>
            <AnimatedButton style={styles.gearButton} onPress={toggleSettings}>
              <Text style={styles.gearIcon}>⚙️</Text>
            </AnimatedButton>
          </View>

          {showSettings && (
            <View style={styles.settingsContainer}>
              <Text style={styles.settingsTitle}>⚙️ Server Configuration</Text>
              {!settingsUnlocked ? (
                <>
                  <Text style={styles.settingsDesc}>Enter Balaji password to access configuration:</Text>
                  <TextInput 
                    style={styles.settingsInput}
                    secureTextEntry
                    value={settingsPasswordInput}
                    onChangeText={setSettingsPasswordInput}
                    placeholder="Enter password"
                    placeholderTextColor="#64748b"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <AnimatedButton style={[styles.settingsSaveBtn, { marginTop: 10 }]} onPress={checkSettingsPassword}>
                    <Text style={styles.settingsSaveText}>Unlock Settings</Text>
                  </AnimatedButton>
                </>
              ) : (
                <>
                  <Text style={styles.settingsDesc}>Customize Server URL to connect local emulator or device network:</Text>
                  <TextInput 
                    style={styles.settingsInput}
                    value={customUrlInput}
                    onChangeText={setCustomUrlInput}
                    placeholder="e.g. http://<your-server-ip>:5000/api"
                    placeholderTextColor="#64748b"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <View style={styles.settingsActions}>
                    <AnimatedButton style={styles.settingsSaveBtn} onPress={saveCustomUrl}>
                      <Text style={styles.settingsSaveText}>Save & Apply</Text>
                    </AnimatedButton>
                    <AnimatedButton style={styles.settingsResetBtn} onPress={resetCustomUrl}>
                      <Text style={styles.settingsResetText}>Reset Default</Text>
                    </AnimatedButton>
                  </View>

                  <AnimatedButton 
                    style={styles.diagnosticsBtn} 
                    onPress={() => navigation.navigate('Diagnostics')}
                  >
                    <Text style={styles.diagnosticsBtnText}>
                      🔍 Open Audit & Connection Diagnostics
                    </Text>
                  </AnimatedButton>
                </>
              )}

              {diagnostics && (
                <View style={styles.diagContainer}>
                  <Text style={styles.diagTitle}>📊 Diagnostic Audit Results</Text>
                  
                  <View style={styles.diagRow}>
                    <Text style={styles.diagLabel}>Server URL:</Text>
                    <Text style={styles.diagValue}>{diagnostics.serverUrl}</Text>
                  </View>
                  
                  <View style={styles.diagRow}>
                    <Text style={styles.diagLabel}>Host Reachable:</Text>
                    <Text style={[
                      styles.diagValue, 
                      { color: diagnostics.backendReachable === 'Reachable' ? '#4ade80' : '#f87171' }
                    ]}>
                      {diagnostics.backendReachable}
                    </Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={styles.diagLabel}>DB Reachable:</Text>
                    <Text style={[
                      styles.diagValue, 
                      { color: diagnostics.dbReachable === 'Reachable' ? '#4ade80' : '#f87171' }
                    ]}>
                      {diagnostics.dbReachable}
                    </Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={styles.diagLabel}>Latency:</Text>
                    <Text style={styles.diagValue}>{diagnostics.responseTime}</Text>
                  </View>

                  <View style={styles.diagRow}>
                    <Text style={styles.diagLabel}>API Version:</Text>
                    <Text style={styles.diagValue}>{diagnostics.apiVersion}</Text>
                  </View>

                  {diagnostics.lastError !== 'None' && (
                    <View style={styles.diagErrorBox}>
                      <Text style={styles.diagErrorText}>Error: {diagnostics.lastError}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Yellow Banner Card: "Stay on Track" Style */}
          <View style={styles.bannerCard}>
            <View style={styles.bannerLeftIcon}>
              <Text style={styles.bannerIconText}>📢</Text>
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerTitle}>Smart Planning, Zero Wastage</Text>
              <Text style={styles.bannerDesc}>Reserve Smart. Save Food. Build Sustainability.</Text>
            </View>
            <View style={styles.bannerIndicator} />
          </View>

          {isForgotPassword ? (
            // Forgot Password Screen Form
            <View style={styles.formContainer}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Roll Number / ID</Text>
                <TextInput 
                  style={styles.input}
                  placeholder="e.g. RA1001"
                  placeholderTextColor="#64748b"
                  value={recoveryRoll}
                  onChangeText={(text) => {
                    clearError();
                    setRecoveryRoll(text);
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>

              <AnimatedButton 
                style={styles.loginBtn} 
                onPress={handleForgotPasswordSubmit}
              >
                <Text style={styles.loginBtnText}>Send Reset Link</Text>
              </AnimatedButton>

              <View style={styles.registerLinkContainer}>
                <AnimatedButton onPress={() => {
                  clearError();
                  setIsForgotPassword(false);
                }}>
                  <Text style={styles.registerLink}>Back to Login</Text>
                </AnimatedButton>
              </View>
            </View>
          ) : (
            // Standard Login Form
            <View style={styles.formContainer}>
              {/* Role Toggle Selector */}
              <View style={styles.tabRow}>
                <AnimatedButton 
                  style={[styles.tabButton, activeTab === 'Student' ? styles.tabButtonActive : {}]}
                  onPress={() => {
                    clearError();
                    setActiveTab('Student');
                  }}
                >
                  <Text style={[styles.tabText, activeTab === 'Student' ? styles.tabTextActive : {}]}>Student</Text>
                </AnimatedButton>
                <AnimatedButton 
                  style={[styles.tabButton, activeTab === 'Supervisor' ? styles.tabButtonActive : {}]}
                  onPress={() => {
                    clearError();
                    setActiveTab('Supervisor');
                  }}
                >
                  <Text style={[styles.tabText, activeTab === 'Supervisor' ? styles.tabTextActive : {}]}>Supervisor</Text>
                </AnimatedButton>
              </View>

              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Saved Account Card if available */}
              {(activeTab === 'Student' ? savedStudent : savedSupervisor) && (
                <View style={styles.savedAccountCard}>
                  <View style={styles.savedAccountHeader}>
                    <View style={styles.savedAccountBadge}>
                      <Text style={styles.savedAccountBadgeText}>
                        {activeTab === 'Student' ? '🎓 SAVED STUDENT ACCOUNT' : '🛡️ SAVED SUPERVISOR ACCOUNT'}
                      </Text>
                    </View>
                    <AnimatedButton onPress={handleForgetAccount}>
                      <Text style={styles.forgetBtnText}>Forget</Text>
                    </AnimatedButton>
                  </View>
                  
                  <View style={styles.savedAccountInfo}>
                    <Text style={styles.savedAccountIdentifier}>
                      {(activeTab === 'Student' ? savedStudent : savedSupervisor)?.identifier}
                    </Text>
                    <Text style={styles.savedAccountPasswordMask}>••••••••••••</Text>
                  </View>

                  <AnimatedButton 
                    style={[styles.savedLoginBtn, savedLoggingIn ? styles.loginBtnDisabled : {}]}
                    onPress={handleSavedLogin}
                  >
                    {savedLoggingIn ? (
                      <ActivityIndicator color="#111827" />
                    ) : (
                      <Text style={styles.savedLoginBtnText}>
                        ⚡ One-Tap Login
                      </Text>
                    )}
                  </AnimatedButton>
                </View>
              )}

              {(activeTab === 'Student' ? savedStudent : savedSupervisor) && (
                <View style={styles.orDividerContainer}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or enter credentials manually</Text>
                  <View style={styles.dividerLine} />
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>{activeTab === 'Student' ? 'Roll Number / ID' : 'Employee ID / Email'}</Text>
                <TextInput 
                  style={styles.input}
                  placeholder="e.g. RA1001"
                  placeholderTextColor="#64748b"
                  value={rollNumber}
                  onChangeText={(text) => {
                    clearError();
                    setRollNumber(text);
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <TextInput 
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor="#64748b"
                  secureTextEntry
                  value={password}
                  onChangeText={(text) => {
                    clearError();
                    setPassword(text);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {/* Remember Account Toggle */}
              <AnimatedButton 
                style={styles.rememberToggleRow}
                onPress={() => {
                  const nextRemember = !rememberAccount;
                  setRememberAccount(nextRemember);
                  if (!nextRemember) setEnableFingerprint(false);
                }}
              >
                <View style={[styles.checkboxBox, rememberAccount && styles.checkboxBoxChecked]}>
                  {rememberAccount && <Text style={styles.checkboxCheckmark}>✓</Text>}
                </View>
                <Text style={styles.rememberToggleLabel}>Remember this account securely</Text>
              </AnimatedButton>

              {/* Fingerprint Enable Toggle — only when biometric hardware enrolled & remember is on */}
              {rememberAccount && fingerprint.isSupported && fingerprint.isEnrolled && (
                <AnimatedButton 
                  style={styles.rememberToggleRow}
                  onPress={() => {
                    const next = !enableFingerprint;
                    setEnableFingerprint(next);
                    fingerprint.setEnabled(next);
                  }}
                >
                  <View style={[styles.checkboxBox, enableFingerprint && styles.checkboxBoxChecked]}>
                    {enableFingerprint && <Text style={styles.checkboxCheckmark}>✓</Text>}
                  </View>
                  <Text style={styles.rememberToggleLabel}>🔒 Enable Fingerprint Login</Text>
                </AnimatedButton>
              )}

              {/* Fingerprint settings status when hardware is present but not enrolled */}
              {rememberAccount && fingerprint.isSupported && !fingerprint.isEnrolled && (
                <View style={styles.fingerprintSettingsHint}>
                  <Text style={styles.fingerprintSettingsHintText}>
                    🔒 Add a fingerprint in your phone settings to enable fingerprint login.
                  </Text>
                </View>
              )}

              {/* Fingerprint settings status when hardware is not supported */}
              {rememberAccount && !fingerprint.isSupported && fingerprint.shouldShowSettingsFingerprint && (
                <View style={styles.fingerprintSettingsHint}>
                  <Text style={styles.fingerprintSettingsHintText}>
                    🔒 Fingerprint authentication is not supported on this device.
                  </Text>
                </View>
              )}

              <AnimatedButton 
                style={[styles.loginBtn, loading ? styles.loginBtnDisabled : {}]} 
                onPress={handleLogin}
              >
                {loading ? (
                  <ActivityIndicator color="#111827" />
                ) : (
                  <Text style={styles.loginBtnText}>Sign In</Text>
                )}
              </AnimatedButton>

              {/* Vertically Stacked Full-Width Action Buttons */}
              <View style={styles.linksContainer}>
                <AnimatedButton 
                  style={styles.fullWidthActionBtn}
                  onPress={handleForgotPasswordPress}
                >
                  <Text style={styles.actionLinkText}>Forgot Password</Text>
                </AnimatedButton>

                <AnimatedButton 
                  style={styles.fullWidthActionBtn}
                  onPress={handleChangePasswordPress}
                >
                  <Text style={styles.actionLinkText}>Change Password</Text>
                </AnimatedButton>

                <AnimatedButton 
                  style={styles.fullWidthActionBtn}
                  onPress={handleCreateAccountPress}
                >
                  <Text style={styles.actionLinkText}>Create Account</Text>
                </AnimatedButton>
              </View>
            </View>
          )}

          <ChangePasswordModal
            visible={showChangePasswordModal}
            onClose={() => setShowChangePasswordModal(false)}
            defaultIdentifier={rollNumber || (activeTab === 'Student' ? savedStudent?.identifier : savedSupervisor?.identifier) || ''}
          />

          <DevicePinModal
            visible={showPinModal}
            actionTitle={pinModalTitle}
            accountIdentifier={rollNumber || (activeTab === 'Student' ? savedStudent?.identifier : savedSupervisor?.identifier) || 'global'}
            onSuccess={() => {
              if (pinPendingAction) {
                pinPendingAction();
                setPinPendingAction(null);
              }
            }}
            onClose={() => {
              setShowPinModal(false);
              setPinPendingAction(null);
            }}
          />



        </AnimatedCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: 'rgba(35, 41, 49, 0.45)',
    borderRadius: 36,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.35,
    shadowRadius: 36,
    elevation: 12,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px) saturate(160%)',
        webkitBackdropFilter: 'blur(20px) saturate(160%)',
      }
    })
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#edf96b',
    letterSpacing: 0.5,
  },
  headerBtnPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'transparent',
  },
  gearButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2d353f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearIcon: {
    fontSize: 16,
  },
  settingsContainer: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#edf96b',
  },
  settingsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 4,
  },
  settingsDesc: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 10,
    lineHeight: 14,
  },
  settingsInput: {
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    marginBottom: 10,
  },
  settingsActions: {
    flexDirection: 'row',
    gap: 8,
  },
  settingsSaveBtn: {
    flex: 1,
    backgroundColor: '#edf96b',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  settingsSaveText: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '800',
  },
  settingsResetBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  settingsResetText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  bannerCard: {
    flexDirection: 'row',
    backgroundColor: '#edf96b',
    borderRadius: 24,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#edf96b',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
  },
  bannerLeftIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bannerIconText: {
    fontSize: 18,
  },
  bannerContent: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1a1f26',
    marginBottom: 2,
  },
  bannerDesc: {
    fontSize: 11,
    color: '#4a5568',
    lineHeight: 15,
  },
  bannerIndicator: {
    width: 8,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#1a1f26',
    marginLeft: 8,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 18,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 14,
  },
  tabButtonActive: {
    backgroundColor: '#edf96b',
  },
  tabText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#1a1f26',
  },
  diagnosticsBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  diagnosticsBtnText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '800',
  },
  diagContainer: {
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    borderRadius: 16,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  diagTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 8,
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  diagLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  diagValue: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  diagErrorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  diagErrorText: {
    color: '#f87171',
    fontSize: 10,
    fontWeight: '600',
  },
  errorContainer: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#991b1b',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  formContainer: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 24,
    padding: 16,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  savedAccountCard: {
    backgroundColor: 'rgba(237, 249, 107, 0.08)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(237, 249, 107, 0.3)',
  },
  savedAccountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  savedAccountBadge: {
    backgroundColor: 'rgba(237, 249, 107, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  savedAccountBadgeText: {
    color: '#edf96b',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  forgetBtnText: {
    color: '#f87171',
    fontSize: 11,
    fontWeight: '700',
  },
  savedAccountInfo: {
    marginBottom: 12,
  },
  savedAccountIdentifier: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  savedAccountPasswordMask: {
    color: '#94a3b8',
    fontSize: 12,
    letterSpacing: 2,
  },
  savedLoginBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  savedLoginBtnText: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '800',
  },
  // ─── Fingerprint Visibility Styles ───
  fingerprintLoginBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  fingerprintBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fingerprintIcon: {
    fontSize: 16,
  },
  fingerprintLoginBtnText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '800',
  },
  fingerprintStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 8,
    gap: 6,
  },
  fingerprintStatusIcon: {
    fontSize: 14,
    opacity: 0.5,
  },
  fingerprintStatusText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  fingerprintDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  fingerprintSettingsHint: {
    paddingHorizontal: 4,
    paddingVertical: 4,
    marginBottom: 4,
  },
  fingerprintSettingsHintText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
  },
  orDividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dividerText: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    paddingHorizontal: 10,
    letterSpacing: 0.5,
  },
  rememberToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
    paddingHorizontal: 2,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#64748b',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
  },
  checkboxBoxChecked: {
    backgroundColor: '#edf96b',
    borderColor: '#edf96b',
  },
  checkboxCheckmark: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '900',
    marginTop: -2,
  },
  rememberToggleLabel: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    color: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  loginBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  loginBtnDisabled: {
    opacity: 0.5,
  },
  loginBtnText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
  registerLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 14,
  },
  registerLink: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
  },
  linksContainer: {
    width: '100%',
    marginTop: 14,
    gap: 10,
  },
  fullWidthActionBtn: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLinkText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  featuresTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
    paddingLeft: 4,
  },
  featureItem: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  featureIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  featureEmoji: {
    fontSize: 20,
  },
  featureContent: {
    flex: 1,
  },
  featureName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 3,
  },
  featureDesc: {
    fontSize: 10,
    color: '#94a3b8',
    lineHeight: 14,
  },
  featureTime: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
    marginLeft: 8,
  },
});

export default LoginScreen;
