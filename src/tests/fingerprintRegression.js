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

function createFingerprintFlow({ store, biometricResult = true, backendLogin, biometricAvailable = true }) {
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
      if (!biometricOk) return { status: 'biometric_failed', session };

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
  await test('Rapid repeated taps run one backend flow only', async () => {
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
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
  await test('Biometric credential invalidation requires manual login', async () => {
    await store.deleteItem(STUDENT_KEY);
    const flow = createFingerprintFlow({ store, backendLogin: async () => ({ token: 't', user: { role: 'student' } }) });
    assert.strictEqual((await flow.run('student')).status, 'unavailable');
    assert.strictEqual(flow.getBackendCalls(), 0);
  });

  console.log('\n============================================================');
  console.log(`FINGERPRINT REGRESSION RESULT: ${passed}/${total} TESTS PASSED`);
  console.log('============================================================\n');
}

runFingerprintRegression().catch((err) => {
  console.error('\nTest Suite Failed:', err.message);
  process.exit(1);
});
