const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('============================================================');
console.log('SMART MESS — WAVE 3 SECURE JWT MIGRATION & CAPTURE GUARD TEST');
console.log('============================================================');

const storageSrc = fs.readFileSync(path.join(__dirname, '../services/secureCredentialStorage.ts'), 'utf8');
const authCtxSrc = fs.readFileSync(path.join(__dirname, '../context/AuthContext.tsx'), 'utf8');
const apiSrc = fs.readFileSync(path.join(__dirname, '../services/ApiService.ts'), 'utf8');

// 1. SecureStore JWT key & 2048-byte limit check
assert.ok(storageSrc.includes("AUTH_JWT_KEY = 'smartmess_auth_jwt'"), 'AUTH_JWT_KEY must be defined');
assert.ok(storageSrc.includes('trimmed.length >= 2048'), 'Must enforce SecureStore 2048-byte safety guard');
assert.ok(storageSrc.includes('export const setAuthJwt'), 'Must export setAuthJwt');
assert.ok(storageSrc.includes('export const getAuthJwt'), 'Must export getAuthJwt');
assert.ok(storageSrc.includes('export const clearAuthJwt'), 'Must export clearAuthJwt');
console.log('  [PASS] 1.1 SecureStore defines smartmess_auth_jwt with 2048-byte guard');

// 2. AuthContext migrates legacy AsyncStorage token into SecureStore and never writes token back to AsyncStorage
assert.ok(authCtxSrc.includes('await setAuthJwt(foundLegacyJwt)'), 'Launch must migrate legacy token to SecureStore');
assert.ok(authCtxSrc.includes('delete sanitizedSession.token'), 'Launch migration must strip token from AsyncStorage');
assert.ok(authCtxSrc.includes('await setAuthJwt(receivedToken)'), 'Login must save JWT to SecureStore');
assert.ok(!/const\s+sessionData\s*=\s*\{[^}]*token\s*:/s.test(authCtxSrc), 'Login must NOT write token into AsyncStorage sessionData');
assert.ok(authCtxSrc.includes('clearAuthJwt()'), 'Logout must delete JWT from SecureStore');
console.log('  [PASS] 1.2 AuthContext migrates legacy JWT, omits token from AsyncStorage, clears on logout');

// 3. ApiService reads SecureStore first and migrates legacy token
assert.ok(apiSrc.includes('const secureToken = await getAuthJwt()'), 'ApiService must read SecureStore first');
assert.ok(apiSrc.includes('await setAuthJwt(migrated)'), 'ApiService must migrate legacy token');
console.log('  [PASS] 1.3 ApiService reads SecureStore first with one-time legacy migration');

// 4. Functional simulation of one-time legacy migration + logout wipe
(async () => {
  const asyncStore = new Map([
    ['prod_render_auth_session', JSON.stringify({ token: 'legacy.jwt.token', user: { name: 'A', role: 'student' } })],
  ]);
  const secureStore = new Map();

  // Migrate
  const parsed = JSON.parse(asyncStore.get('prod_render_auth_session'));
  if (!secureStore.has('smartmess_auth_jwt') && parsed.token) {
    secureStore.set('smartmess_auth_jwt', parsed.token);
    const sanitized = { ...parsed };
    delete sanitized.token;
    asyncStore.set('prod_render_auth_session', JSON.stringify(sanitized));
  }
  assert.strictEqual(secureStore.get('smartmess_auth_jwt'), 'legacy.jwt.token');
  assert.strictEqual(JSON.parse(asyncStore.get('prod_render_auth_session')).token, undefined);
  assert.strictEqual(JSON.parse(asyncStore.get('prod_render_auth_session')).user.name, 'A');

  // Logout wipe
  secureStore.delete('smartmess_auth_jwt');
  asyncStore.delete('prod_render_auth_session');
  assert.strictEqual(secureStore.has('smartmess_auth_jwt'), false);
  assert.strictEqual(asyncStore.has('prod_render_auth_session'), false);
  console.log('  [PASS] 1.4 Simulated legacy migration strips token and preserves user; logout wipes both');

  // 5. Verify useSafeScreenCaptureGuard is wired on all 6 sensitive screens
  const sensitiveFiles = [
    '../screens/LoginScreen.tsx',
    '../screens/RegisterScreen.tsx',
    '../components/ChangePasswordModal.tsx',
    '../screens/DiagnosticsScreen.tsx',
    '../screens/StudentManagementScreen.tsx',
    '../screens/AttendanceScreen.tsx',
  ];
  for (const rel of sensitiveFiles) {
    const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    assert.ok(src.includes('useSafeScreenCaptureGuard('), `${rel} must call useSafeScreenCaptureGuard`);
  }
  console.log('  [PASS] 1.5 useSafeScreenCaptureGuard wired on all 6 sensitive screens');

  console.log('============================================================');
  console.log('ALL 5/5 WAVE 3 SECURE JWT & CAPTURE GUARD TESTS PASSED!');
  console.log('============================================================');
})();
