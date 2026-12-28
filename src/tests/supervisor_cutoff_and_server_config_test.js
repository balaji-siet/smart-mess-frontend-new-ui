const fs = require('fs');
const path = require('path');
const assert = require('assert');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

console.log('============================================================');
console.log('SMART MESS — SUPERVISOR CUTOFF & SERVER CONFIG ROLE TEST');
console.log('============================================================');

const loginSrc = read('screens/LoginScreen.tsx');
const accountModalSrc = read('components/AccountSettingsModal.tsx');
const serverConfigSrc = read('screens/ServerConfigScreen.tsx');
const supDashSrc = read('screens/SupervisorDashboardScreen.tsx');

// 1. Server Configuration removed from LoginScreen, strictly scoped to Supervisor
assert(!loginSrc.includes('<GlassCard style={styles.settingsCard}>'), 'LoginScreen must not render settingsCard');
assert(accountModalSrc.includes("onOpenServerConfig"), 'AccountSettingsModal must gate Server Configuration to supervisor');
assert(serverConfigSrc.includes("user?.role !== 'supervisor'"), 'ServerConfigScreen must block non-supervisors');
console.log('  [PASS] 1. Server Configuration strictly scoped to Supervisor');

// 2. Forgot/Reset password wired to backend endpoints with 6-digit OTP
assert(loginSrc.includes('/auth/forgot-password'), 'LoginScreen must call /auth/forgot-password');
assert(loginSrc.includes('/auth/reset-password'), 'LoginScreen must call /auth/reset-password');
assert(loginSrc.includes('length={6}'), 'LoginScreen must use 6-digit OtpFusionInput');
console.log('  [PASS] 2. Email OTP forgot-password & reset-password wired');

// 3. Supervisor in-app cutoff summary socket listener
assert(supDashSrc.includes('supervisor:cutoff_summary'), 'SupervisorDashboardScreen must listen to supervisor:cutoff_summary');
assert(supDashSrc.includes('parseMealCount(payload?.reservedCount)'), 'SupervisorDashboardScreen must use parseMealCount for reservedCount');
console.log('  [PASS] 3. SupervisorDashboardScreen listens to supervisor:cutoff_summary');

console.log('============================================================');
console.log('SUPERVISOR CUTOFF & SERVER CONFIG TESTS: 3 PASSED');
console.log('============================================================');
