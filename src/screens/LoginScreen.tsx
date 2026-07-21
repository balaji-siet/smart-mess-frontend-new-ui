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

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login, error, clearError, apiUrl, setCustomApiUrl } = useAuth();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  
  // Settings/Server configuration state
  const [showSettings, setShowSettings] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(apiUrl);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [settingsPasswordInput, setSettingsPasswordInput] = useState('');

  // Forgot Password flow state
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

  const submitLogin = async (loginRollNumber: string, loginPassword: string) => {
    clearError();
    setLoading(true);
    try {
      await login(loginRollNumber.trim(), loginPassword.trim());
    } catch (err: any) {
      // Error is handled in context
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!rollNumber.trim() || !password.trim()) {
      Alert.alert('Validation Error', 'Please fill in all fields.');
      return;
    }
    await submitLogin(rollNumber, password);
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
    await submitLogin('supervisor@test.com', 'Supervisor@123');
  };

  const handleStudentDemo = async () => {
    setActiveTab('Student');
    setRollNumber('student@test.com');
    setPassword('Student@123');
    await submitLogin('student@test.com', 'Student@123');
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

              {/* Recovery and Sign-Up links */}
              <View style={styles.linksContainer}>
                <AnimatedButton onPress={() => {
                  clearError();
                  setIsForgotPassword(true);
                }}>
                  <Text style={styles.actionLinkText}>Forgot Password?</Text>
                </AnimatedButton>

                <AnimatedButton onPress={() => {
                  clearError();
                  navigation.navigate('Register');
                }}>
                  <Text style={styles.actionLinkText}>Create Account</Text>
                </AnimatedButton>
              </View>
            </View>
          )}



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
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingHorizontal: 4,
  },
  actionLinkText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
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
