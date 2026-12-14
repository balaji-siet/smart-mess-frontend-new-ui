const assert = require('assert');
const https = require('https');

console.log('============================================================');
console.log('SMART MESS — RENDER BACKEND & IDENTITY VALIDATION SUITE');
console.log('============================================================');

const CANONICAL_RENDER_API_URL = 'https://bava-backend.onrender.com/api';
const KNOWN_APPLICATION_IDS = {
  PRODUCTION: 'com.shakthimess.smartmessv9',
  QA: 'com.shakthimess.smartmessv9.qa',
};

// Logic under test: Identity validation & URL resolution
function isValidBuildIdentity(appId) {
  const id = (appId || '').trim();
  if (!id) return false;
  return id === KNOWN_APPLICATION_IDS.PRODUCTION || id === KNOWN_APPLICATION_IDS.QA || id.endsWith('.qa');
}

function normalizeApiUrl(url) {
  if (!url || typeof url !== 'string') return CANONICAL_RENDER_API_URL;
  let trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed.endsWith('/api')) {
    trimmed = `${trimmed}/api`;
  }
  return trimmed;
}

function auditAndSanitizeSavedApiUrl(savedUrl) {
  if (!savedUrl || typeof savedUrl !== 'string') return null;
  const trimmed = savedUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.includes('127.0.0.1') ||
    trimmed.includes('localhost') ||
    trimmed.includes('10.0.2.2') ||
    trimmed.includes('::1') ||
    trimmed.startsWith('http://192.168.') ||
    trimmed.startsWith('http://10.')
  ) {
    return null;
  }
  return normalizeApiUrl(trimmed);
}

function resolveApiUrl(appId, activeCustom, envUrl) {
  if (!isValidBuildIdentity(appId)) {
    throw new Error(`Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`);
  }
  if (activeCustom) {
    return normalizeApiUrl(activeCustom);
  }
  if (envUrl) {
    const sanitized = auditAndSanitizeSavedApiUrl(envUrl);
    if (sanitized) return sanitized;
  }
  return CANONICAL_RENDER_API_URL;
}

// Test 1: Production Identity Resolution
{
  const prodUrl = resolveApiUrl('com.shakthimess.smartmessv9', null, null);
  assert.strictEqual(prodUrl, CANONICAL_RENDER_API_URL);
  console.log('  [PASS] 1. Production Identity: Resolves strictly to Render HTTPS (' + prodUrl + ')');
}

// Test 2: QA Identity Resolution
{
  const qaUrl = resolveApiUrl('com.shakthimess.smartmessv9.qa', null, null);
  assert.strictEqual(qaUrl, CANONICAL_RENDER_API_URL);
  console.log('  [PASS] 2. QA Identity: Resolves strictly to Render HTTPS (' + qaUrl + ')');
}

// Test 3: Unknown Identity Fail-Closed
{
  assert.throws(() => {
    resolveApiUrl('com.unauthorized.tampered', null, null);
  }, /Unknown application identity/);
  assert.throws(() => {
    resolveApiUrl('', null, null);
  }, /Unknown application identity/);
  console.log('  [PASS] 3. Unknown Identity Gate: Fails closed and blocks network access');
}

// Test 4: Stale Localhost Override Rejection
{
  const sanitizedLocalhost = auditAndSanitizeSavedApiUrl('http://127.0.0.1:5000/api');
  assert.strictEqual(sanitizedLocalhost, null, '127.0.0.1 must be purged');
  const sanitizedHost = auditAndSanitizeSavedApiUrl('http://localhost:5000/api');
  assert.strictEqual(sanitizedHost, null, 'localhost must be purged');
  const resolvedWithOldEnv = resolveApiUrl('com.shakthimess.smartmessv9.qa', null, 'http://127.0.0.1:5000/api');
  assert.strictEqual(resolvedWithOldEnv, CANONICAL_RENDER_API_URL, 'Must fall back to Render when localhost is encountered');
  console.log('  [PASS] 4. Localhost Purge: Stored or environment loopback URLs rejected and purged');
}

// Test 5: Single /api Prefix Guarantee
{
  assert.strictEqual(normalizeApiUrl('https://bava-backend.onrender.com'), 'https://bava-backend.onrender.com/api');
  assert.strictEqual(normalizeApiUrl('https://bava-backend.onrender.com/api'), 'https://bava-backend.onrender.com/api');
  assert.strictEqual(normalizeApiUrl('https://bava-backend.onrender.com/api/'), 'https://bava-backend.onrender.com/api');
  console.log('  [PASS] 5. URL Normalization: /api prefix maintained exactly once');
}

// Test 6: QA Read-Only Safety Guard for Mutations
{
  function isPermittedQaRequest(isQa, isAuthorized, method, url) {
    const normMethod = (method || 'GET').toUpperCase();
    if (normMethod === 'GET' || normMethod === 'HEAD' || normMethod === 'OPTIONS') return true;
    if (!isQa) return true;
    if (isAuthorized) return true;
    const allowed = ['/login', '/api/login', '/diagnostics', '/api/diagnostics', '/health', '/api/health'];
    return allowed.some(route => url.includes(route));
  }

  // GET is allowed in QA
  assert.strictEqual(isPermittedQaRequest(true, false, 'GET', '/api/reservations/today'), true);
  assert.strictEqual(isPermittedQaRequest(true, false, 'GET', '/api/diagnostics'), true);
  // POST /login is allowed in QA (read-only credential verification)
  assert.strictEqual(isPermittedQaRequest(true, false, 'POST', '/api/login'), true);
  // POST /reservations is BLOCKED in QA mode
  assert.strictEqual(isPermittedQaRequest(true, false, 'POST', '/api/reservations'), false);
  // POST /cancel-reservation is BLOCKED in QA mode
  assert.strictEqual(isPermittedQaRequest(true, false, 'POST', '/api/cancel-reservation'), false);
  // POST /register is BLOCKED in QA mode
  assert.strictEqual(isPermittedQaRequest(true, false, 'POST', '/api/register'), false);
  // PUT /menu is BLOCKED in QA mode
  assert.strictEqual(isPermittedQaRequest(true, false, 'PUT', '/api/menu'), false);
  // Production is allowed
  assert.strictEqual(isPermittedQaRequest(false, false, 'POST', '/api/reservations'), true);
  console.log('  [PASS] 6. QA Safety Guard: Production database mutations blocked by default in QA build');
}

// Test 7: Offline Sync Queue Replay Blocked in QA
{
  function canReplayOfflineQueue(isQa, isAuthorized) {
    if (isQa && !isAuthorized) {
      return false;
    }
    return true;
  }
  assert.strictEqual(canReplayOfflineQueue(true, false), false, 'QA queue must not replay into live DB');
  assert.strictEqual(canReplayOfflineQueue(false, false), true, 'Production queue permitted');
  console.log('  [PASS] 7. Offline Sync Safeguard: Offline queue replay into live MongoDB blocked in QA');
}

// Test 8: Live Render Health & Diagnostics Read-Only Check
function runLiveHealthCheck() {
  return new Promise((resolve, reject) => {
    https.get('https://bava-backend.onrender.com/api/diagnostics', { timeout: 30000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          assert.strictEqual(res.statusCode, 200);
          assert.strictEqual(parsed.status, 'online');
          assert.strictEqual(parsed.connectionStatus, 'Connected');
          assert.ok(parsed.totalStudents !== undefined);
          console.log('  [PASS] 8. Live Render Verification: Diagnostics 200 OK (DB: Connected, Students: ' + parsed.totalStudents + ')');
          resolve();
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

runLiveHealthCheck().then(() => {
  console.log('============================================================');
  console.log('ALL 8 RENDER BACKEND & IDENTITY VALIDATION TESTS PASSED!');
  console.log('============================================================');
}).catch(err => {
  console.error('LIVE HEALTH CHECK ERROR:', err.message);
  process.exit(1);
});
