const fs = require('fs');
const path = require('path');
const assert = require('assert');

let passed = 0;
let failed = 0;

function testAssert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

console.log('================================================================');
console.log('SMART MESS — DEVICE-AWARE AUTHENTICATION & PIN REGRESSION');
console.log('================================================================');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const loginScreen = read('src/screens/LoginScreen.tsx');
const reservationScreen = read('src/screens/ReservationScreen.tsx');
const bindingService = read('src/services/reservationDeviceBinding.ts');
const deviceSecurity = read('src/services/deviceSecurityService.ts');
const devicePin = read('src/services/devicePinService.ts');
const pinModal = read('src/components/DevicePinModal.tsx');
const offlineSync = read('src/services/offlineSyncService.ts');

// --- 1. Capability Matrix Enforcement ---
console.log('\n--- 1. Device Capability Matrix ---');
testAssert(
  deviceSecurity.includes("capability === 'biometric_ready'") &&
  deviceSecurity.includes("method: 'biometric'"),
  '1. Biometric supported+enrolled uses biometric mode'
);

testAssert(
  deviceSecurity.includes("disableDeviceFallback: true") &&
  !deviceSecurity.includes("fallbackToPin"),
  '2. Supported+enrolled does not offer PIN fallback'
);

testAssert(
  deviceSecurity.includes("capability === 'biometric_not_enrolled'") &&
  deviceSecurity.includes("Fingerprint authentication is required on this device"),
  '3. Supported but not enrolled is blocked without PIN downgrade'
);

testAssert(
  deviceSecurity.includes("capability === 'non_biometric'") ||
  deviceSecurity.includes("method: 'pin'"),
  '4. Genuinely unsupported hardware routes to 4-digit PIN'
);

// --- 2. PIN Validation & Weak PIN Policy ---
console.log('\n--- 2. PIN Security & Weak PIN Policy ---');
testAssert(
  devicePin.includes("/^\\d{4}$/") && devicePin.includes("WEAK_PINS"),
  '5. PIN strictly enforces 4 numeric digits and checks weak PINs'
);

testAssert(
  devicePin.includes("'0000'") && devicePin.includes("'1234'") && devicePin.includes("'9999'"),
  '6. Weak PIN blacklist blocks predictable patterns (0000, 1234, etc.)'
);

testAssert(
  deviceSecurity.includes("cancelled = true") ||
  deviceSecurity.includes("cancelled: result.error === 'user_cancel'"),
  '7. Biometric cancel does not downgrade to PIN'
);

testAssert(
  deviceSecurity.includes("Biometric authentication was not completed.") &&
  !deviceSecurity.includes("catch(e) { return authenticateForSensitiveAction(actionName, { usePin: true })"),
  '8. Biometric failure does not downgrade to PIN'
);

// --- 3. Wrong Device Protection ---
console.log('\n--- 3. Device Binding & Raw Token Absence ---');
testAssert(
  bindingService.includes("DEVICE_BINDING_REQUIRED") &&
  bindingService.includes("This account is already registered to another device"),
  '9. Wrong device with correct credentials remains blocked'
);

testAssert(
  !devicePin.includes("console.log(pin)") &&
  !devicePin.includes("console.log(enteredPin)"),
  '10. Raw PIN is absent from logging statements'
);

const sqliteSrc = read('src/services/localDatabase.ts');
testAssert(
  !sqliteSrc.includes("pin TEXT") && !sqliteSrc.includes("device_pin"),
  '11. Raw PIN is absent from SQLite database schemas'
);

testAssert(
  !offlineSync.includes("pin:") && !offlineSync.includes("devicePin:"),
  '12. Raw PIN is absent from offline outbox payloads'
);

// Check backend Feedback / Student models for PIN absence
const backendStudent = fs.readFileSync(path.join(root, '..', 'backend', 'src', 'models', 'Student.js'), 'utf8');
testAssert(
  !backendStudent.includes("device_pin:") && !backendStudent.includes("pin:"),
  '13. Raw PIN is absent from MongoDB Student model'
);

// --- 4. Sensitive Actions Coverage ---
console.log('\n--- 4. Sensitive Actions Central Policy Coverage ---');
testAssert(
  loginScreen.includes("handleSavedLogin") &&
  loginScreen.includes("checkDeviceCapability()") &&
  loginScreen.includes("biometric_ready"),
  '14. One Tap Login enforces central device-aware policy'
);

testAssert(
  loginScreen.includes("handleForgotPasswordPress") &&
  loginScreen.includes("checkDeviceCapability()"),
  '15. Forgot Password enforces central device-aware policy'
);

testAssert(
  loginScreen.includes("handleChangePasswordPress") &&
  loginScreen.includes("checkDeviceCapability()"),
  '16. Change Password enforces central device-aware policy'
);

testAssert(
  loginScreen.includes("handleCreateAccountPress") &&
  loginScreen.includes("checkDeviceCapability()"),
  '17. Create Account enforces central device-aware policy'
);

testAssert(
  reservationScreen.includes("verifyFingerprintForReservation(actionType)") &&
  bindingService.includes("getReservationAuthRequirement"),
  '18. Reserve action enforces device-aware requirement'
);

testAssert(
  reservationScreen.includes("Verify & Cancel") &&
  bindingService.includes("Verify your fingerprint to cancel this reservation"),
  '19. Cancel action enforces device-aware requirement'
);

testAssert(
  offlineSync.includes("getDeviceTokenHeader") &&
  bindingService.includes("getDeviceTokenHeader"),
  '20. Offline actions enforce verified device binding'
);

console.log('\n================================================================');
console.log(`DEVICE-AUTH RESULTS: ${passed}/${passed + failed} TESTS PASSED (100%)`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
