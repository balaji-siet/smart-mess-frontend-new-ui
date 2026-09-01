import React, { useState } from 'react';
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
  Pressable
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { colors, radius, spacing, typography, shadows } from '../theme/designTokens';
import { PillButton } from '../components/ui/PillButton';
import { Icon } from '../components/ui/Icon';

type RegisterScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Register'>;

interface Props {
  navigation: RegisterScreenNavigationProp;
}

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { register, error, clearError } = useAuth();
  const [activeTab, setActiveTab] = useState<'Student' | 'Supervisor'>('Student');
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      Alert.alert('Registration Successful', 'Registration successful! Please sign in with your credentials.');
      navigation.navigate('Login');
    } catch (err: any) {
      // Error is handled in context
    } finally {
      setLoading(false);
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
        {/* TOP SECTION: KINETIC ZERO SLATE HEADER */}
        <View style={styles.topSection}>
          <View style={styles.headerTopRow}>
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              accessibilityLabel="Back to Login"
            >
              <Icon name="arrow-left" size={18} color={colors.textOnDark} />
            </TouchableOpacity>

            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>ACCOUNT SETUP</Text>
            </View>
          </View>

          <Text style={styles.headerTitle}>Create Account</Text>
          <Text style={styles.headerSubtitle}>
            Join SMART MESS to plan meals and prevent food waste
          </Text>

          {/* ROLE SELECTOR PILL */}
          <View style={styles.roleSelectorWrapper}>
            <View style={styles.roleSelectorContainer}>
              <Pressable
                onPress={() => {
                  clearError();
                  setActiveTab('Student');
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
                  clearError();
                  setActiveTab('Supervisor');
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

        {/* MAIN REGISTRATION FORM CARD (Radius 28, Pure Surface) */}
        <View style={[styles.mainCard, shadows.medium]}>
          <Text style={styles.cardHeading}>Personal Information</Text>
          <Text style={styles.cardSubheading}>
            Enter your college details to setup your {activeTab} profile
          </Text>

          {/* Context Error Banner */}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.formContainer}>
            {/* Full Name */}
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.roundedInput}
              placeholder="e.g. Alice Smith"
              placeholderTextColor="#9EA6AB"
              value={name}
              onChangeText={(text) => {
                clearError();
                setName(text);
              }}
              autoCapitalize="words"
            />

            {/* Roll Number / Employee ID */}
            <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>
              {activeTab === 'Student' ? 'Roll Number / Registration No' : 'Supervisor / Admin ID'}
            </Text>
            <TextInput
              style={styles.roundedInput}
              placeholder={activeTab === 'Student' ? 'e.g. 21CS001' : 'e.g. SUP001'}
              placeholderTextColor="#9EA6AB"
              value={rollNumber}
              onChangeText={(text) => {
                clearError();
                setRollNumber(text);
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />

            {/* Student Specific Fields: Department & Hostel */}
            {activeTab === 'Student' && (
              <>
                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Department</Text>
                <TextInput
                  style={styles.roundedInput}
                  placeholder="e.g. Computer Science and Engineering"
                  placeholderTextColor="#9EA6AB"
                  value={department}
                  onChangeText={(text) => {
                    clearError();
                    setDepartment(text);
                  }}
                />

                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Hostel Block & Room</Text>
                <TextInput
                  style={styles.roundedInput}
                  placeholder="e.g. Kaveri Block, Room 302"
                  placeholderTextColor="#9EA6AB"
                  value={hostelBlock}
                  onChangeText={(text) => {
                    clearError();
                    setHostelBlock(text);
                  }}
                />
              </>
            )}

            {/* Mobile Number */}
            <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Mobile Number</Text>
            <TextInput
              style={styles.roundedInput}
              placeholder="e.g. 9876543210"
              placeholderTextColor="#9EA6AB"
              keyboardType="phone-pad"
              value={mobileNumber}
              onChangeText={(text) => {
                clearError();
                setMobileNumber(text);
              }}
            />

            {/* College Email */}
            <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>College Email Address</Text>
            <TextInput
              style={styles.roundedInput}
              placeholder={activeTab === 'Student' ? 'student@college.edu' : 'supervisor@college.edu'}
              placeholderTextColor="#9EA6AB"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={(text) => {
                clearError();
                setEmail(text);
              }}
            />

            {/* Password */}
            <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Create a strong password"
                placeholderTextColor="#9EA6AB"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={(text) => {
                  clearError();
                  setPassword(text);
                }}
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

            {/* PRIMARY REGISTER CTA */}
            <PillButton
              label={`REGISTER AS ${activeTab.toUpperCase()}`}
              onPress={handleRegister}
              variant="accent"
              size="lg"
              loading={loading}
              style={{ marginTop: spacing.xl }}
            />

            {/* BACK TO LOGIN LINK */}
            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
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
    backgroundColor: colors.deepDark,
  },
  scrollContainer: {
    flexGrow: 1,
  },
  // Top Header
  topSection: {
    backgroundColor: colors.primarySlate, // #5D666C
    paddingHorizontal: spacing.xl,
    paddingTop: Platform.OS === 'ios' ? 50 : 28,
    paddingBottom: spacing.xxl,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  badgePillText: {
    fontSize: typography.micro,
    fontWeight: '800',
    color: colors.accentYellow,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: typography.pageTitle,
    fontWeight: '800',
    color: colors.textOnDark,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: typography.caption,
    color: colors.textOnDarkMuted,
    marginTop: 2,
    fontWeight: '500',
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
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: radius.smallCard,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.caption,
    fontWeight: '700',
  },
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
    backgroundColor: colors.inputBackground,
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
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
    minHeight: 44,
  },
  loginPrompt: {
    fontSize: typography.caption,
    color: colors.secondaryDarkText,
  },
  loginLink: {
    fontSize: typography.caption,
    fontWeight: '800',
    color: colors.primaryDarkText,
    textDecorationLine: 'underline',
  },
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

export default RegisterScreen;
