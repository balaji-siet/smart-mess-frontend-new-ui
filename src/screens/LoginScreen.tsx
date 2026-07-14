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
import { useAuth } from '../context/AuthContext';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login, error, clearError } = useAuth();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  
  // Forgot Password flow state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [recoveryRoll, setRecoveryRoll] = useState('');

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
    if (roll === 'RA1001') {
      Alert.alert(
        'Demo Account Credentials',
        'Student Account:\nRoll Number: RA1001\nPassword: Secret123'
      );
    } else if (roll === 'ADMIN') {
      Alert.alert(
        'Demo Account Credentials',
        'Supervisor Account:\nRoll Number: admin\nPassword: shakthi_mess_supervisor_token_xyz'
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
    setRollNumber('admin');
    setPassword('shakthi_mess_supervisor_token_xyz');
    await submitLogin('admin', 'shakthi_mess_supervisor_token_xyz');
  };

  const handleStudentDemo = async () => {
    setActiveTab('Student');
    setRollNumber('RA1001');
    setPassword('Secret123');
    await submitLogin('RA1001', 'Secret123');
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
            <View style={styles.headerBtnPlaceholder} />
          </View>

          {/* Yellow Banner Card: "Stay on Track" Style */}
          <View style={styles.bannerCard}>
            <View style={styles.bannerLeftIcon}>
              <Text style={styles.bannerIconText}>📢</Text>
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerTitle}>Stay Configured</Text>
              <Text style={styles.bannerDesc}>Please reserve meals before 10:00 PM for tomorrow's scheduling.</Text>
            </View>
            <View style={styles.bannerIndicator} />
          </View>

          {/* Role selection tabs styled like the filter pills */}
          <View style={styles.tabRow}>
            <AnimatedButton 
              style={[styles.tabButton, activeTab === 'Student' ? styles.tabButtonActive : {}]}
              onPress={handleStudentDemo}
            >
              <Text style={[styles.tabText, activeTab === 'Student' ? styles.tabTextActive : {}]}>Student Demo</Text>
            </AnimatedButton>
            <AnimatedButton 
              style={[styles.tabButton, activeTab === 'Supervisor' ? styles.tabButtonActive : {}]}
              onPress={handleSupervisorDemo}
            >
              <Text style={[styles.tabText, activeTab === 'Supervisor' ? styles.tabTextActive : {}]}>Supervisor Demo</Text>
            </AnimatedButton>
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
              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Roll Number / ID</Text>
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
    backgroundColor: '#2d353f',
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
    backgroundColor: '#1a1f26',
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
    backgroundColor: '#1a1f26',
    borderRadius: 24,
    padding: 16,
    marginBottom: 28,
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
    backgroundColor: '#232931',
    borderWidth: 1,
    borderColor: '#2e3640',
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
    backgroundColor: '#1a1f26',
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#232931',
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
