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
  Alert
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import AnimatedCard from '../components/AnimatedCard';
import AnimatedButton from '../components/AnimatedButton';

type RegisterScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Register'>;

interface Props {
  navigation: RegisterScreenNavigationProp;
}

const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { register, error, clearError } = useAuth();
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    // Validation
    if (!name.trim() || !rollNumber.trim() || !mobileNumber.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Validation Error', 'All standard fields are required.');
      return;
    }

    if (activeTab === 'Student' && (!department.trim() || !hostelBlock.trim())) {
      Alert.alert('Validation Error', 'Department and Hostel Block are required for Students.');
      return;
    }

    setLoading(true);
    try {
      await register(
        name.trim(),
        rollNumber.trim(),
        activeTab === 'Student' ? department.trim() : 'Administration',
        email.trim().toLowerCase(),
        password.trim(),
        activeTab === 'Student' ? hostelBlock.trim() : 'Admin-Block',
        mobileNumber.trim(),
        activeTab === 'Supervisor' ? 'admin' : 'student'
      );
      Alert.alert('Registration Successful', 'Registration successful! Please log in.');
      navigation.navigate('Login');
    } catch (err: any) {
      // Error is handled in context
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <AnimatedCard style={styles.card} delay={100}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerBtnPlaceholder} />
            <Text style={styles.headerTitle}>Register</Text>
            <View style={styles.headerBtnPlaceholder} />
          </View>

          {/* Yellow Banner Card: "Stay on Track" Style */}
          <View style={styles.bannerCard}>
            <View style={styles.bannerLeftIcon}>
              <Text style={styles.bannerIconText}>📝</Text>
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerTitle}>Account Setup</Text>
              <Text style={styles.bannerDesc}>Provide your valid details to access Mess features.</Text>
            </View>
            <View style={styles.bannerIndicator} />
          </View>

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

          {/* Error Message Box */}
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Form input elements */}
          <View style={styles.formContainer}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput 
                style={styles.input}
                placeholder="e.g. Alice Smith"
                placeholderTextColor="#64748b"
                value={name}
                onChangeText={(text) => {
                  clearError();
                  setName(text);
                }}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{activeTab === 'Student' ? 'Roll Number' : 'Employee ID'}</Text>
              <TextInput 
                style={styles.input}
                placeholder={activeTab === 'Student' ? 'e.g. RA1001' : 'e.g. EMP101'}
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

            {activeTab === 'Student' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Department</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder="e.g. CSE"
                    placeholderTextColor="#64748b"
                    value={department}
                    onChangeText={(text) => {
                      clearError();
                      setDepartment(text);
                    }}
                    autoCapitalize="characters"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Hostel Block</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder="e.g. A-Block"
                    placeholderTextColor="#64748b"
                    value={hostelBlock}
                    onChangeText={(text) => {
                      clearError();
                      setHostelBlock(text);
                    }}
                  />
                </View>
              </>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mobile Number</Text>
              <TextInput 
                style={styles.input}
                placeholder="e.g. 9876543210"
                placeholderTextColor="#64748b"
                value={mobileNumber}
                onChangeText={(text) => {
                  clearError();
                  setMobileNumber(text);
                }}
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput 
                style={styles.input}
                placeholder="e.g. alice@college.edu"
                placeholderTextColor="#64748b"
                value={email}
                onChangeText={(text) => {
                  clearError();
                  setEmail(text);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput 
                style={styles.input}
                placeholder="********"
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
              style={[styles.registerBtn, loading ? styles.registerBtnDisabled : {}]} 
              onPress={handleRegister}
            >
              {loading ? (
                <ActivityIndicator color="#111827" />
              ) : (
                <Text style={styles.registerBtnText}>Create Account</Text>
              )}
            </AnimatedButton>

            <View style={styles.loginLinkContainer}>
              <Text style={styles.loginText}>Already registered? </Text>
              <AnimatedButton onPress={() => {
                clearError();
                navigation.navigate('Login');
              }}>
                <Text style={styles.loginLink}>Sign In</Text>
              </AnimatedButton>
            </View>
          </View>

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
    marginVertical: 20,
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
  registerBtn: {
    backgroundColor: '#edf96b',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  registerBtnDisabled: {
    opacity: 0.5,
  },
  registerBtnText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
  loginLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 14,
  },
  loginText: {
    color: '#64748b',
    fontSize: 12,
  },
  loginLink: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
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
});

export default RegisterScreen;
