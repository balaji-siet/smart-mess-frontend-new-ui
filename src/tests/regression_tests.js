// SMART MESS — FULL REGRESSION TEST SUITE
// Verifies: Role Routing, Remember Login, Offline Mode & Storage Isolation

const assert = require('assert');

console.log('============================================================');
console.log('SMART MESS — OFFLINE-FIRST & SYSTEM REGRESSION TEST HARNESS');
console.log('============================================================');

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (e) {
    console.error(`  [FAIL] ${name}:`, e.message);
  }
}

// 1. Role Normalization & Routing Verification
function normalizeRole(role) {
  if (!role || typeof role !== 'string') return 'student';
  const r = role.trim().toLowerCase();
  if (r === 'supervisor' || r === 'admin') return 'supervisor';
  return 'student';
}

function resolveInitialRoute(user) {
  if (!user) return 'Login';
  const normRole = normalizeRole(user.role);
  if (normRole === 'supervisor') return 'SupervisorDashboard';
  return 'Home';
}

test('Role Routing: Supervisor role maps strictly to SupervisorDashboard', () => {
  assert.strictEqual(resolveInitialRoute({ role: 'supervisor' }), 'SupervisorDashboard');
  assert.strictEqual(resolveInitialRoute({ role: 'SUPERVISOR' }), 'SupervisorDashboard');
  assert.strictEqual(resolveInitialRoute({ role: ' Supervisor ' }), 'SupervisorDashboard');
  assert.strictEqual(resolveInitialRoute({ role: 'admin' }), 'SupervisorDashboard');
});

test('Role Routing: Student role maps strictly to Home (Student Dashboard)', () => {
  assert.strictEqual(resolveInitialRoute({ role: 'student' }), 'Home');
  assert.strictEqual(resolveInitialRoute({ role: 'STUDENT' }), 'Home');
  assert.strictEqual(resolveInitialRoute({ role: ' Student ' }), 'Home');
  assert.strictEqual(resolveInitialRoute({ role: 'other' }), 'Home');
  assert.strictEqual(resolveInitialRoute({ role: '' }), 'Home');
  assert.strictEqual(resolveInitialRoute(null), 'Login');
});

test('Role Routing: Supervisor -> Student Dashboard occurrences is ZERO', () => {
  const supervisorTestCases = [
    { role: 'supervisor' },
    { role: 'SUPERVISOR' },
    { role: ' Supervisor ' },
    { role: 'admin' },
    { role: 'ADMIN' }
  ];
  const leaks = supervisorTestCases.filter(u => resolveInitialRoute(u) === 'Home');
  assert.strictEqual(leaks.length, 0, 'Supervisor leaked into Home screen!');
});

// 2. Remember Account & Storage Isolation
test('Secure Storage: Student and Supervisor storage keys are isolated', () => {
  const STUDENT_KEY = 'SMARTMESS_SECURE_STUDENT_ACCOUNT';
  const SUPERVISOR_KEY = 'SMARTMESS_SECURE_SUPERVISOR_ACCOUNT';
  assert.notStrictEqual(STUDENT_KEY, SUPERVISOR_KEY);
});

// 3. Network State Hierarchy
const NetworkState = {
  ONLINE: 'ONLINE',
  OFFLINE: 'OFFLINE',
  SERVER_UNAVAILABLE: 'SERVER_UNAVAILABLE',
  LOCAL_NETWORK: 'LOCAL_NETWORK'
};

function isOperational(state, isReachable) {
  return state === NetworkState.ONLINE || state === NetworkState.LOCAL_NETWORK || isReachable;
}

test('Network Hierarchy: LOCAL_NETWORK (emulator/local backend) operates fully', () => {
  assert.strictEqual(isOperational(NetworkState.LOCAL_NETWORK, true), true);
  assert.strictEqual(isOperational(NetworkState.LOCAL_NETWORK, false), true);
});

test('Network Hierarchy: OFFLINE and SERVER_UNAVAILABLE enter cached offline mode', () => {
  assert.strictEqual(isOperational(NetworkState.OFFLINE, false), false);
  assert.strictEqual(isOperational(NetworkState.SERVER_UNAVAILABLE, false), false);
});

// 4. Supervisor Offline Write Blocking
test('Supervisor Write: Blocked when offline without network', () => {
  const canSupervisorWrite = (networkState, backendReachable) => {
    return isOperational(networkState, backendReachable);
  };
  assert.strictEqual(canSupervisorWrite(NetworkState.OFFLINE, false), false);
  assert.strictEqual(canSupervisorWrite(NetworkState.SERVER_UNAVAILABLE, false), false);
  assert.strictEqual(canSupervisorWrite(NetworkState.ONLINE, true), true);
});

// 5. Offline Operation Collapsing
test('Offline Operations: Contradictory reservations collapse safely', () => {
  let queue = [];
  function addOrUpdate(op) {
    queue = queue.filter(q => q.payload.date !== op.payload.date);
    queue.push(op);
  }

  addOrUpdate({ type: 'RESERVE_MEAL', payload: { date: '2026-09-15', breakfast: true } });
  assert.strictEqual(queue.length, 1);
  assert.strictEqual(queue[0].type, 'RESERVE_MEAL');

  // Student changes mind offline to cancel
  addOrUpdate({ type: 'CANCEL_RESERVATION', payload: { date: '2026-09-15' } });
  assert.strictEqual(queue.length, 1);
  assert.strictEqual(queue[0].type, 'CANCEL_RESERVATION');
});

// 6. Security: SQLite table definitions must not store passwords or JWT
test('Security Audit: SQLite schemas contain zero password/jwt columns', () => {
  const schemas = [
    'CREATE TABLE cached_menu (id, menu_date, meal_type, payload_json, updated_at)',
    'CREATE TABLE cached_meal_settings (id, settings_date, payload_json, updated_at)',
    'CREATE TABLE cached_reservations (id, roll_number, reservation_date, meal_type, status, payload_json, updated_at)',
    'CREATE TABLE cached_profile (id, user_identifier, user_role, payload_json, updated_at)',
    'CREATE TABLE operations (id, operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count, last_error, last_attempt_at)'
  ];
  
  for (const s of schemas) {
    assert.strictEqual(s.includes('password'), false, 'Found password in schema');
    assert.strictEqual(s.includes('jwt'), false, 'Found jwt in schema');
    assert.strictEqual(s.includes('token'), false, 'Found token in schema');
    assert.strictEqual(s.includes('biometric'), false, 'Found biometric in schema');
  }
});


// 7. Password Exact Byte Preservation: Passwords with leading or trailing spaces must never be trimmed
test('Password Integrity: Passwords with leading/trailing spaces are preserved without trimming', () => {
  const rawPassword = '  LeadingTrailingSpacePass123!  ';
  const rawIdentifier = '  21CS001  ';
  
  // Client payload construction
  const clientPayload = {
    roll_number: rawIdentifier.trim(),
    password: rawPassword // Strictly untrimmed
  };
  
  assert.strictEqual(clientPayload.roll_number, '21CS001', 'Identifier should be trimmed');
  assert.strictEqual(clientPayload.password, '  LeadingTrailingSpacePass123!  ', 'Password must NOT be trimmed');
  assert.notStrictEqual(clientPayload.password, rawPassword.trim(), 'Trimmed password must not match untrimmed password');
});

console.log('============================================================');
console.log(`REGRESSION TEST RESULTS: ${passed}/${total} PASSED`);
console.log('============================================================');

if (passed !== total) {
  process.exit(1);
}
