const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

console.log('================================================================');
console.log('SMART MESS — FRONTEND LOGIN, BIOMETRIC & FEATURE REGRESSION');
console.log('================================================================');

const loginPath = path.join(__dirname, '../screens/LoginScreen.tsx');
const homePath = path.join(__dirname, '../screens/HomeScreen.tsx');
const supervisorPath = path.join(__dirname, '../screens/SupervisorDashboardScreen.tsx');
const changePasswordModalPath = path.join(__dirname, '../components/ChangePasswordModal.tsx');

const loginContent = fs.readFileSync(loginPath, 'utf8');
const homeContent = fs.readFileSync(homePath, 'utf8');
const supervisorContent = fs.readFileSync(supervisorPath, 'utf8');
const changePasswordModalContent = fs.readFileSync(changePasswordModalPath, 'utf8');

console.log('\n[1] LoginScreen Biometric & UX Hardening:');
// 1. One-tap login triggers biometric AFTER press
assert(
  loginContent.includes('const handleSavedLogin = async () => {') &&
  loginContent.includes("authenticateWithBiometric('Authorize One-Tap Login')"),
  'handleSavedLogin triggers biometric authentication after tap'
);

// 2. Standalone fingerprint button above One-Tap Login removed in favor of Unified One-Tap Login
assert(
  !loginContent.includes('Sign in with Fingerprint') &&
  !loginContent.includes('handleFingerprintLogin'),
  'Redundant standalone fingerprint button above One-Tap Login removed in favor of Unified One-Tap Login'
);

// 3. Mandatory biometric for Create Account
assert(
  loginContent.includes('handleCreateAccountPress') &&
  loginContent.includes("authenticateWithBiometric('Authorize Account Creation')"),
  'Create Account requires mandatory biometric verification'
);

// 4. Mandatory biometric for Forgot Password
assert(
  loginContent.includes('handleForgotPasswordPress') &&
  loginContent.includes("authenticateWithBiometric('Authorize Password Recovery')"),
  'Forgot Password requires mandatory biometric verification'
);

// 5. Mandatory biometric for Change Password
assert(
  loginContent.includes('handleChangePasswordPress') &&
  loginContent.includes("authenticateWithBiometric('Authorize Password Change')"),
  'Change Password requires mandatory biometric verification'
);

// 6. ChangePasswordModal integration
assert(
  loginContent.includes('ChangePasswordModal') &&
  loginContent.includes('showChangePasswordModal'),
  'ChangePasswordModal is integrated in LoginScreen'
);

console.log('\n[2] ChangePasswordModal Component:');
assert(
  changePasswordModalContent.includes('current_password') &&
  changePasswordModalContent.includes('new_password') &&
  changePasswordModalContent.includes('confirm_password'),
  'ChangePasswordModal contains current, new, and confirm password fields'
);
assert(
  changePasswordModalContent.includes('/auth/change-password'),
  'ChangePasswordModal submits to /api/auth/change-password'
);

console.log('\n[3] HomeScreen Student Meal Reservation Dashboard:');
assert(
  homeContent.includes('Meal Reservations') &&
  homeContent.includes("navigation.navigate('Reservation')"),
  'HomeScreen displays Meal Reservations action card navigating to Reservation screen'
);
assert(
  homeContent.includes('mealStatuses'),
  'HomeScreen tracks per-meal reservation status'
);
assert(
  homeContent.includes('ChangePasswordModal'),
  'HomeScreen integrates ChangePasswordModal for secure password change'
);
assert(
  !homeContent.includes('quickActionsRow'),
  'HomeScreen does NOT render quick action cards below reservation cards'
);
assert(
  homeContent.includes("Rate Today's Food"),
  'HomeScreen renders Rate Today\'s Food feedback section'
);
assert(
  homeContent.includes('expo-image-picker'),
  'HomeScreen imports expo-image-picker for food photo upload'
);
assert(
  homeContent.includes('launchImageLibraryAsync'),
  'HomeScreen supports launchImageLibraryAsync for photo selection'
);
assert(
  homeContent.includes('Top Hostel Participants'),
  'HomeScreen renders Top Hostel Participants leaderboard'
);


console.log('\n[4] SupervisorDashboard Food Feedback & Photo Viewer:');
assert(
  supervisorContent.includes('Food Feedback & Ratings'),
  'SupervisorDashboard displays Food Feedback & Ratings section'
);
assert(
  supervisorContent.includes('/feedback/summary'),
  'SupervisorDashboard fetches true feedback summary'
);
assert(
  supervisorContent.includes('averageRating') &&
  supervisorContent.includes('totalFeedback'),
  'SupervisorDashboard displays real aggregate rating and total count'
);
assert(
  supervisorContent.includes('selectedPhotoUrl') &&
  supervisorContent.includes('photoModalOverlay'),
  'SupervisorDashboard has tap-to-enlarge full-screen photo modal'
);

console.log('\n================================================================');
console.log(`TOTAL CHECKS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
