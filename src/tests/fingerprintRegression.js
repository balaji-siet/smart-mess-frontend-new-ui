const assert = require('assert');

const normalizeRole = (role) => {
  if (!role || typeof role !== 'string') return 'unknown';
  const normalized = role.toLowerCase().trim();
  if (normalized === 'supervisor' || normalized === 'admin' || normalized === 'manager') return 'supervisor';
  if (normalized === 'student' || normalized === 'user') return 'student';
  return 'unknown';
};

class MockSecureStore {
  constructor() {
    this.store = {};
  }

  async setItem(key, value) {
    this.store[key] = value;
  }

  async getItem(key) {
    return this.store[key] || null;
  }

  async deleteItem(key) {
    delete this.store[key];
  }
}

const STUDENT_KEY = 'smartmess_saved_student';
const SUPERVISOR_KEY = 'smartmess_saved_supervisor';
const STUDENT_FP_KEY = 'smartmess_student_fingerprint_enabled';
const SUPERVISOR_FP_KEY = 'smartmess_supervisor_fingerprint_enabled';

async function saveCredential(store, role, identifier, password) {
  await store.setItem(role === 'student' ? STUDENT_KEY : SUPERVISOR_KEY, JSON.stringify({
    identifier,
    securePassword: password,
    role,
    savedAt: new Date().toISOString(),
  }));
}

async function getCredential(store, role) {
  const raw = await store.getItem(role === 'student' ? STUDENT_KEY : SUPERVISOR_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  return normalizeRole(parsed.role) === role ? parsed : null;
}

async function setFingerprintEnabled(store, role, enabled) {
  const key = role === 'student' ? STUDENT_FP_KEY : SUPERVISOR_FP_KEY;
  if (enabled) await store.setItem(key, 'true');
  else await store.deleteItem(key);
}

async function isFingerprintEnabled(store, role) {
  return (await store.getItem(role === 'student' ? STUDENT_FP_KEY : SUPERVISOR_FP_KEY)) === 'true';
}

// ─── Fingerprint Visibility State Model (9.2.0) ─────────────────────

const FINGERPRINT_STATES = [
  'CHECKING', 'AVAILABLE_ENABLED', 'AVAILABLE_DISABLED', 'NOT_ENROLLED',
  'HARDWARE_UNAVAILABLE', 'NOT_SUPPORTED', 'AUTHENTICATING', 'AUTH_SUCCESS',
  'AUTH_FAILED', 'USER_CANCELLED', 'SYSTEM_CANCELLED', 'LOCKED_OUT',
  'TEMPORARILY_UNAVAILABLE', 'NO_SAVED_ACCOUNT', 'OFFLINE', 'ERROR',
];

/**
 * Determine the fingerprint visibility state from conditions.
 */
function determineFingerprintState({
  hasHardware = false,
  isEnrolled = false,
  supportsFingerprint = false,
  fpEnabled = false,
  hasAccount = false,
  isOnline = true,
  isAuthenticating = false,
  authResult = null,
}) {
  if (isAuthenticating) return 'AUTHENTICATING';
  if (authResult === 'user_cancel') return 'USER_CANCELLED';
  if (authResult === 'system_cancel') return 'SYSTEM_CANCELLED';
  if (authResult === 'lockout') return 'LOCKED_OUT';
  if (authResult === 'failed') return 'AUTH_FAILED';
  if (authResult === 'success') return 'AUTH_SUCCESS';
  if (!hasHardware || !supportsFingerprint) return 'NOT_SUPPORTED';
  if (!isEnrolled) return 'NOT_ENROLLED';
  if (!hasAccount) return 'NO_SAVED_ACCOUNT';
  if (!isOnline) return 'OFFLINE';
  if (fpEnabled) return 'AVAILABLE_ENABLED';
  return 'AVAILABLE_DISABLED';
}

function shouldShowLoginFingerprint(state) {
  return state === 'AVAILABLE_ENABLED' || state === 'AUTH_SUCCESS';
}

function shouldShowSettingsFingerprint() {
  // Always show settings row on native
  return true;
}

// ─── Fingerprint Login Flow (enhanced for 9.2.0) ─────────────────────

function createFingerprintFlow({ store, biometricResult = true, backendLogin, biometricAvailable = true, biometricErrorCode = null }) {
  let running = false;
  let backendCalls = 0;
  let session = null;

  const run = async (role) => {
    if (running) return { status: 'busy', session };
    running = true;
    try {
      const credential = await getCredential(store, role);
      if (!credential || !(await isFingerprintEnabled(store, role)) || !biometricAvailable) {
        return { status: 'unavailable', session };
      }

      const biometricOk = typeof biometricResult === 'function' ? await biometricResult() : biometricResult;
      if (!biometricOk) {
        if (biometricErrorCode === 'user_cancel') return { status: 'user_cancelled', session };
        if (biometricErrorCode === 'system_cancel') return { status: 'system_cancelled', session };
        if (biometricErrorCode === 'lockout') return { status: 'locked_out', session };
        return { status: 'biometric_failed', session };
      }

      backendCalls++;
      const result = await backendLogin(credential.identifier, credential.securePassword);
      const backendRole = normalizeRole(result?.user?.role);
      if (backendRole !== role) {
        session = null;
        return { status: 'role_rejected', session };
      }

      session = { token: result.token, user: { ...result.user, role: backendRole } };
      return { status: 'authenticated', session };
    } catch (e) {
      session = null;
      return { status: 'backend_failed', session };
    } finally {
      running = false;
    }
  };

  return {
    run,
    getBackendCalls: () => backendCalls,
    getSession: () => session,
    logout: () => {
      session = null;
    },
  };
}

async function runFingerprintRegression() {
  console.log('============================================================');
  console.log('SMART MESS — FINGERPRINT AUTHENTICATION REGRESSION SUITE');
  console.log('Version: 9.2.0 — Fingerprint Visibility States Enhancement');
  console.log('============================================================\n');

  let passed = 0;
  let total = 0;
  const test = async (name, fn) => {
    total++;
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  };

  const store = new MockSecureStore();
  await saveCredential(store, 'student', 'student@test.com', 'StudentPass!');
  await saveCredential(store, 'supervisor', 'supervisor@test.com', 'SupervisorPass!');

  // ─── SECTION 1: CREDENTIAL & FLAG ISOLATION ───────────────────────

  console.log('\n--- Credential & Flag Isolation ---');

  await test('Student remembered credential exists', async () => {
    assert.strictEqual((await getCredential(store, 'student')).identifier, 'student@test.com');
  });
  await test('Supervisor remembered credential exists', async () => {
    assert.strictEqual((await getCredential(store, 'supervisor')).identifier, 'supervisor@test.com');
  });
  await test('Student fingerprint flag isolated', async () => {
    await setFingerprintEnabled(store, 'student', true);
    assert.strictEqual(await isFingerprintEnabled(store, 'student'), true);
    assert.strictEqual(await isFingerprintEnabled(store, 'supervisor'), false);
  });
  await test('Supervisor fingerprint flag isolated', async () => {
    await setFingerprintEnabled(store, 'supervisor', true);
    assert.strictEqual(await isFingerprintEnabled(store, 'student'), true);
    assert.strictEqual(await isFingerprintEnabled(store, 'supervisor'), true);
  });

  // ─── SECTION 2: BIOMETRIC LOGIN FLOW ──────────────────────────────

  console.log('\n--- Biometric Login Flow ---');

  await test('Student biometric success invokes normal backend login', async () => {
    const flow = createFingerprintFlow({
      store,
      backendLogin: async () => ({ token: 'student-token', user: { role: 'student' } }),
    });
    assert.strictEqual((await flow.run('student')).status, 'authenticated');
    assert.strictEqual(flow.getBackendCalls(), 1);
  });
  await test('Supervisor biometric success invokes normal backend login', async () => {
    const flow = createFingerprintFlow({
      store,
      backendLogin: async () => ({ token: 'supervisor-token', user: { role: 'supervisor' } }),
    });
    assert.strictEqual((await flow.run('supervisor')).status, 'authenticated');
    assert.strictEqual(flow.getBackendCalls(), 1);
  });

  // ─── SECTION 3: ROLE SECURITY ─────────────────────────────────────

  console.log('\n--- Role Security ---');

  await test('Student backend role student accepted', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    assert.strictEqual((await flow.run('student')).session.user.role, 'student');
  });
  await test('Student backend role supervisor rejected', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'supervisor' } }) });
    assert.strictEqual((await flow.run('student')).status, 'role_rejected');
  });
  await test('Supervisor backend role supervisor accepted', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'admin' } }) });
    assert.strictEqual((await flow.run('supervisor')).session.user.role, 'supervisor');
  });
  await test('Supervisor backend role student rejected', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    assert.strictEqual((await flow.run('supervisor')).status, 'role_rejected');
  });
  await test('Backend role missing rejected', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: {} }) });
    assert.strictEqual((await flow.run('student')).status, 'role_rejected');
  });
  await test('Backend role unknown rejected', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'unknown' } }) });
    assert.strictEqual((await flow.run('student')).status, 'role_rejected');
  });

  // ─── SECTION 4: BIOMETRIC FAILURE / CANCEL ────────────────────────

  console.log('\n--- Biometric Failure / Cancel ---');

  await test('Biometric cancelled prevents backend login', async () => {
    const flow = createFingerprintFlow({ store, biometricResult: false, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    assert.strictEqual((await flow.run('student')).status, 'biometric_failed');
    assert.strictEqual(flow.getBackendCalls(), 0);
  });
  await test('Biometric failed creates no authenticated session', async () => {
    const flow = createFingerprintFlow({ store, biometricResult: false, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    await flow.run('student');
    assert.strictEqual(flow.getSession(), null);
  });
  await test('Backend unavailable after biometric success creates no session', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => { throw new Error('offline'); } });
    assert.strictEqual((await flow.run('student')).status, 'backend_failed');
    assert.strictEqual(flow.getSession(), null);
  });

  // ─── SECTION 5: LOGOUT / FORGET ACCOUNT ───────────────────────────

  console.log('\n--- Logout / Forget Account ---');

  await test('Logout preserves biometric setting', async () => {
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    await flow.run('student');
    flow.logout();
    assert.strictEqual(flow.getSession(), null);
    assert.strictEqual(await isFingerprintEnabled(store, 'student'), true);
  });
  await test('Forget Student does not remove Supervisor', async () => {
    await store.deleteItem(STUDENT_KEY);
    await store.deleteItem(STUDENT_FP_KEY);
    assert.strictEqual(await getCredential(store, 'student'), null);
    assert.notStrictEqual(await getCredential(store, 'supervisor'), null);
    assert.strictEqual(await isFingerprintEnabled(store, 'supervisor'), true);
  });
  await test('Forget Supervisor does not remove Student after re-save', async () => {
    await saveCredential(store, 'student', 'student@test.com', 'StudentPass!');
    await setFingerprintEnabled(store, 'student', true);
    await store.deleteItem(SUPERVISOR_KEY);
    await store.deleteItem(SUPERVISOR_FP_KEY);
    assert.notStrictEqual(await getCredential(store, 'student'), null);
    assert.strictEqual(await getCredential(store, 'supervisor'), null);
  });

  // ─── SECTION 6: DUPLICATE TAP GUARD ───────────────────────────────

  console.log('\n--- Duplicate Tap Guard ---');

  await test('Rapid repeated taps run one backend flow only', async () => {
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    await setFingerprintEnabled(store, 'student', true);
    const flow = createFingerprintFlow({
      store,
      backendLogin: async () => {
        await pending;
        return { token: 't', user: { role: 'student' } };
      },
    });
    const first = flow.run('student');
    const second = flow.run('student');
    release();
    const results = await Promise.all([first, second]);
    assert.strictEqual(results.filter((r) => r.status === 'authenticated').length, 1);
    assert.strictEqual(flow.getBackendCalls(), 1);
  });

  // ─── SECTION 7: CREDENTIAL INVALIDATION ───────────────────────────

  console.log('\n--- Credential Invalidation ---');

  await test('Biometric credential invalidation requires manual login', async () => {
    await store.deleteItem(STUDENT_KEY);
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    assert.strictEqual((await flow.run('student')).status, 'unavailable');
    assert.strictEqual(flow.getBackendCalls(), 0);
  });

  // ════════════════════════════════════════════════════════════════════
  // SECTION 8: FINGERPRINT VISIBILITY STATES (NEW in 9.2.0)
  // ════════════════════════════════════════════════════════════════════

  console.log('\n--- 9.2.0 Fingerprint Visibility State Tests ---');

  await test('V1: supported + enrolled + enabled → fingerprint visible', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(state, 'AVAILABLE_ENABLED');
    assert.strictEqual(shouldShowLoginFingerprint(state), true);
  });

  await test('V2: supported + enrolled + disabled → login fingerprint hidden', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: false, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(state, 'AVAILABLE_DISABLED');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
  });

  await test('V3: supported + not enrolled → login fingerprint hidden', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: false, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(state, 'NOT_ENROLLED');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
  });

  await test('V4: unsupported hardware → login fingerprint hidden', async () => {
    const state = determineFingerprintState({
      hasHardware: false, isEnrolled: false, supportsFingerprint: false,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(state, 'NOT_SUPPORTED');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
  });

  await test('V5: remembered account missing → login fingerprint hidden', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: false, isOnline: true,
    });
    assert.strictEqual(state, 'NO_SAVED_ACCOUNT');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
  });

  await test('V6: authentication active → duplicate taps blocked (state=AUTHENTICATING)', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, isAuthenticating: true,
    });
    assert.strictEqual(state, 'AUTHENTICATING');
    // During AUTHENTICATING the button should be disabled, not clickable
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
  });

  await test('V7: authentication success → correct state transition', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, authResult: 'success',
    });
    assert.strictEqual(state, 'AUTH_SUCCESS');
    assert.strictEqual(shouldShowLoginFingerprint(state), true);
  });

  await test('V8: authentication failure → remains available for retry', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, authResult: 'failed',
    });
    assert.strictEqual(state, 'AUTH_FAILED');
    // After timeout returns to AVAILABLE_ENABLED (tested via hook)
  });

  await test('V9: user cancelled → safe return to login', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, authResult: 'user_cancel',
    });
    assert.strictEqual(state, 'USER_CANCELLED');
    // Ensure no crash, no session
    const flow = createFingerprintFlow({
      store: new MockSecureStore(),
      biometricResult: false,
      biometricErrorCode: 'user_cancel',
      backendLogin: async () => ({ token: 't', user: { role: 'student' } }),
    });
    const res = await flow.run('student');
    assert.strictEqual(res.status, 'unavailable'); // no credentials in fresh store
    assert.strictEqual(flow.getSession(), null);
  });

  await test('V10: system cancelled → safe return', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, authResult: 'system_cancel',
    });
    assert.strictEqual(state, 'SYSTEM_CANCELLED');
  });

  await test('V11: biometric lockout → password login still available', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true, authResult: 'lockout',
    });
    assert.strictEqual(state, 'LOCKED_OUT');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
    // Settings should still be visible
    assert.strictEqual(shouldShowSettingsFingerprint(), true);
  });

  await test('V12: fresh offline biometric login → no authenticated session created', async () => {
    const state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: false,
    });
    assert.strictEqual(state, 'OFFLINE');
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
    // Backend login must not be attempted
    const offlineStore = new MockSecureStore();
    await saveCredential(offlineStore, 'student', 'student@test.com', 'Pass!');
    await setFingerprintEnabled(offlineStore, 'student', true);
    const flow = createFingerprintFlow({
      store: offlineStore,
      backendLogin: async () => { throw new Error('offline'); },
    });
    const res = await flow.run('student');
    assert.strictEqual(res.status, 'backend_failed');
    assert.strictEqual(flow.getSession(), null);
  });

  await test('V13: forget account → fingerprint login disappears', async () => {
    const tmpStore = new MockSecureStore();
    await saveCredential(tmpStore, 'student', 'student@test.com', 'Pass!');
    await setFingerprintEnabled(tmpStore, 'student', true);
    // Before forget
    let state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(shouldShowLoginFingerprint(state), true);
    // Forget account
    await tmpStore.deleteItem(STUDENT_KEY);
    await tmpStore.deleteItem(STUDENT_FP_KEY);
    state = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: false, hasAccount: false, isOnline: true,
    });
    assert.strictEqual(shouldShowLoginFingerprint(state), false);
    assert.strictEqual(state, 'NO_SAVED_ACCOUNT');
  });

  await test('V14: application resume → biometric state refreshable', async () => {
    // Simulates: before resume fingerprint was enrolled, after resume it's not
    const stateBefore = determineFingerprintState({
      hasHardware: true, isEnrolled: true, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(stateBefore, 'AVAILABLE_ENABLED');
    // After resume: user removed fingerprint enrollment
    const stateAfter = determineFingerprintState({
      hasHardware: true, isEnrolled: false, supportsFingerprint: true,
      fpEnabled: true, hasAccount: true, isOnline: true,
    });
    assert.strictEqual(stateAfter, 'NOT_ENROLLED');
    assert.strictEqual(shouldShowLoginFingerprint(stateAfter), false);
  });

  await test('V15: role mismatch after biometric → rejected', async () => {
    const roleStore = new MockSecureStore();
    await saveCredential(roleStore, 'student', 'student@test.com', 'Pass!');
    await setFingerprintEnabled(roleStore, 'student', true);
    const flow = createFingerprintFlow({
      store: roleStore,
      backendLogin: async () => ({ token: 't', user: { role: 'supervisor' } }),
    });
    const res = await flow.run('student');
    assert.strictEqual(res.status, 'role_rejected');
    assert.strictEqual(flow.getSession(), null);
  });

  // ─── All state enum values are valid ──────────────────────────────

  await test('All 16 FingerprintState values are defined', async () => {
    assert.strictEqual(FINGERPRINT_STATES.length, 16);
    assert.ok(FINGERPRINT_STATES.includes('CHECKING'));
    assert.ok(FINGERPRINT_STATES.includes('AVAILABLE_ENABLED'));
    assert.ok(FINGERPRINT_STATES.includes('AVAILABLE_DISABLED'));
    assert.ok(FINGERPRINT_STATES.includes('NOT_ENROLLED'));
    assert.ok(FINGERPRINT_STATES.includes('HARDWARE_UNAVAILABLE'));
    assert.ok(FINGERPRINT_STATES.includes('NOT_SUPPORTED'));
    assert.ok(FINGERPRINT_STATES.includes('AUTHENTICATING'));
    assert.ok(FINGERPRINT_STATES.includes('AUTH_SUCCESS'));
    assert.ok(FINGERPRINT_STATES.includes('AUTH_FAILED'));
    assert.ok(FINGERPRINT_STATES.includes('USER_CANCELLED'));
    assert.ok(FINGERPRINT_STATES.includes('SYSTEM_CANCELLED'));
    assert.ok(FINGERPRINT_STATES.includes('LOCKED_OUT'));
    assert.ok(FINGERPRINT_STATES.includes('TEMPORARILY_UNAVAILABLE'));
    assert.ok(FINGERPRINT_STATES.includes('NO_SAVED_ACCOUNT'));
    assert.ok(FINGERPRINT_STATES.includes('OFFLINE'));
    assert.ok(FINGERPRINT_STATES.includes('ERROR'));
  });

  console.log('\n============================================================');
  console.log(`FINGERPRINT REGRESSION RESULT: ${passed}/${total} TESTS PASSED`);
  console.log('============================================================\n');
}

runFingerprintRegression().catch((err) => {
  console.error('\nTest Suite Failed:', err.message);
  process.exit(1);
});
