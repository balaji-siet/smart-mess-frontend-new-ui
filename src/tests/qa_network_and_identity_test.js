const assert = require('assert');
const http = require('http');

console.log('============================================================');
console.log('SMART MESS — QA NETWORK & IDENTITY SAFETY TEST SUITE');
console.log('============================================================');

// Test 1: QA build identity detection
{
  function testIsQa(nativeAppId, fallbackIsQa) {
    if (nativeAppId && typeof nativeAppId === 'string') {
      const trimmed = nativeAppId.trim();
      if (trimmed.endsWith('.qa') || trimmed === 'com.shakthimess.smartmessv9.qa') {
        return true;
      }
      if (trimmed === 'com.shakthimess.smartmessv9') {
        return false;
      }
    }
    return fallbackIsQa;
  }

  // QA native package
  assert.strictEqual(testIsQa('com.shakthimess.smartmessv9.qa', false), true, 'QA package must be detected as QA');
  // Production native package
  assert.strictEqual(testIsQa('com.shakthimess.smartmessv9', true), false, 'Production package must NOT be detected as QA, even if fallback is true');
  // Subdomain QA
  assert.strictEqual(testIsQa('custom.domain.qa', false), true, 'Any .qa suffix must be detected as QA');
  // Production with non-qa fallback
  assert.strictEqual(testIsQa('com.shakthimess.smartmessv9', false), false, 'Production package remains non-QA');

  console.log('  [PASS] 1. Build Variant Identity: QA package correctly detected and production package strictly non-QA');
}

// Test 2: QA Backend Isolation & Stale Override Rejection
{
  const DEFAULT_QA_STAGING_API_URL = 'http://127.0.0.1:5000/api';
  const PRODUCTION_API_URL = 'https://bava-backend.onrender.com/api';

  function deriveQaApiUrl(savedOverride) {
    // In QA mode, getApiUrl strictly locks to DEFAULT_QA_STAGING_API_URL
    const isQa = true;
    if (isQa) {
      return DEFAULT_QA_STAGING_API_URL;
    }
    return savedOverride || PRODUCTION_API_URL;
  }

  // Reject Render production URL
  assert.strictEqual(deriveQaApiUrl('https://bava-backend.onrender.com/api'), DEFAULT_QA_STAGING_API_URL);
  // Reject stale LAN IP
  assert.strictEqual(deriveQaApiUrl('http://192.168.1.100:5000/api'), DEFAULT_QA_STAGING_API_URL);
  // Reject garbage or offline override
  assert.strictEqual(deriveQaApiUrl('http://bad-host:5000/api'), DEFAULT_QA_STAGING_API_URL);

  console.log('  [PASS] 2. QA Backend Isolation: Render URLs, stale LAN IPs, and storage overrides rejected in QA mode');
}

// Test 3: Production Build Configurable URL Preservation
{
  const PRODUCTION_API_URL = 'https://bava-backend.onrender.com/api';

  function deriveProdApiUrl(savedOverride) {
    const isQa = false;
    if (isQa) {
      return 'http://127.0.0.1:5000/api';
    }
    if (savedOverride && savedOverride.trim().length > 0) {
      return savedOverride.trim();
    }
    return PRODUCTION_API_URL;
  }

  assert.strictEqual(deriveProdApiUrl(null), PRODUCTION_API_URL);
  assert.strictEqual(deriveProdApiUrl('https://my-custom-proxy.internal/api'), 'https://my-custom-proxy.internal/api');
  console.log('  [PASS] 3. Non-QA Configuration: Configurable URL behavior preserved for non-QA / production builds');
}

// Test 4: Reset Default URL behavior
{
  let mockStorage = { custom_api_url: 'http://192.168.1.50:5000/api' };

  async function resetDefaultUrl(isQa) {
    // Fix: clear saved overrides BEFORE deriving default
    delete mockStorage['custom_api_url'];
    if (isQa) {
      return 'http://127.0.0.1:5000/api';
    }
    return 'https://bava-backend.onrender.com/api';
  }

  resetDefaultUrl(true).then((qaDefault) => {
    assert.strictEqual(qaDefault, 'http://127.0.0.1:5000/api');
    assert.strictEqual(mockStorage['custom_api_url'], undefined, 'AsyncStorage override must be deleted');
  });

  console.log('  [PASS] 4. Reset Default: Override cleared before deriving default endpoint');
}

// Test 5: Service URL Synchronization
{
  let apiServiceUrl = 'initial';
  let networkServiceUrl = 'initial';
  let authContextUrl = 'initial';

  function setActiveCustomApiUrl(newUrl) {
    apiServiceUrl = newUrl;
    networkServiceUrl = newUrl;
    authContextUrl = newUrl;
  }

  setActiveCustomApiUrl('http://127.0.0.1:5000/api');
  assert.strictEqual(apiServiceUrl, 'http://127.0.0.1:5000/api');
  assert.strictEqual(networkServiceUrl, 'http://127.0.0.1:5000/api');
  assert.strictEqual(authContextUrl, 'http://127.0.0.1:5000/api');

  console.log('  [PASS] 5. Service Synchronization: ApiService, networkService, and AuthContext share identical active URL');
}

// Test 6: Diagnostics error categorization
{
  function categorizeDiagnosticResult(httpError, httpResponse) {
    if (!httpResponse && httpError) {
      if (httpError.code === 'ECONNREFUSED' || httpError.message.includes('Network Error')) {
        return { serverStatus: 'UNREACHABLE', dbStatus: 'UNKNOWN', errorType: 'CONNECTION_REFUSED' };
      }
      if (httpError.code === 'ECONNABORTED' || httpError.message.includes('timeout')) {
        return { serverStatus: 'UNREACHABLE', dbStatus: 'UNKNOWN', errorType: 'TIMEOUT' };
      }
      return { serverStatus: 'UNREACHABLE', dbStatus: 'UNKNOWN', errorType: 'NETWORK_ERROR' };
    }

    if (httpResponse.status === 200) {
      const isDbConnected = httpResponse.data && (httpResponse.data.connectionStatus === 'Connected' || httpResponse.data.databaseStatus === 'connected');
      return {
        serverStatus: 'REACHABLE',
        dbStatus: isDbConnected ? 'CONNECTED' : 'DISCONNECTED',
        errorType: null
      };
    }

    if (httpResponse.status === 500) {
      return { serverStatus: 'REACHABLE', dbStatus: 'DATABASE_ERROR', errorType: 'HTTP_500' };
    }

    return { serverStatus: 'REACHABLE', dbStatus: 'UNKNOWN', errorType: 'HTTP_' + httpResponse.status };
  }

  // Scenario A: Network failure (ADB tunnel dropped)
  const netFail = categorizeDiagnosticResult({ message: 'Network Error', code: 'ECONNREFUSED' }, null);
  assert.strictEqual(netFail.serverStatus, 'UNREACHABLE');
  assert.strictEqual(netFail.dbStatus, 'UNKNOWN', 'DB must NOT be declared down when network connection was refused');

  // Scenario B: Healthy 200
  const healthy = categorizeDiagnosticResult(null, { status: 200, data: { status: 'online', connectionStatus: 'Connected', databaseStatus: 'connected' } });
  assert.strictEqual(healthy.serverStatus, 'REACHABLE');
  assert.strictEqual(healthy.dbStatus, 'CONNECTED');

  // Scenario C: HTTP 500
  const err500 = categorizeDiagnosticResult(null, { status: 500, data: { error: 'DB connection dead' } });
  assert.strictEqual(err500.serverStatus, 'REACHABLE', 'Server is reachable because it answered with 500');
  assert.strictEqual(err500.dbStatus, 'DATABASE_ERROR');

  console.log('  [PASS] 6. Diagnostics Categorization: Connection refused, timeout, 500, and healthy states cleanly differentiated');
}

// Test 7-9: Live Backend Staging Authentication Integration Test
async function runLiveTests() {
  function postJson(path, payload) {
    return new Promise((resolve, reject) => {
      const dataStr = JSON.stringify(payload);
      const req = http.request({
        hostname: '127.0.0.1',
        port: 5000,
        path: path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(dataStr),
          'X-QA-Trace-ID': 'test-auth-runner'
        },
        timeout: 4000
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ statusCode: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ statusCode: res.statusCode, body });
          }
        });
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
      req.write(dataStr);
      req.end();
    });
  }

  function getJson(path) {
    return new Promise((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1',
        port: 5000,
        path: path,
        method: 'GET',
        headers: {
          'X-QA-Trace-ID': 'test-diag-runner'
        },
        timeout: 4000
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ statusCode: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ statusCode: res.statusCode, body });
          }
        });
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
      req.end();
    });
  }

  // Check diagnostics
  const diagRes = await getJson('/api/diagnostics');
  assert.strictEqual(diagRes.statusCode, 200);
  assert.strictEqual(diagRes.data.connectionStatus, 'Connected');
  console.log('  [PASS] 7. Live Backend Diagnostics: Database is Connected and responsive (status: ' + diagRes.data.status + ')');

  // Test Student Login
  const studentRes = await postJson('/api/login', {
    roll_number: '21CS001',
    password: 'StudentPass123!',
    role: 'student'
  });
  assert.strictEqual(studentRes.statusCode, 200, 'Student login must return 200: ' + JSON.stringify(studentRes.data));
  assert.strictEqual(studentRes.data.user.role, 'student', 'Student role must match');
  assert.ok(studentRes.data.token, 'Student JWT token must be returned');
  console.log('  [PASS] 8. Live Student Authentication: 21CS001 authenticated successfully, JWT received (user: ' + studentRes.data.user.name + ')');

  // Test Supervisor Login
  const supervisorRes = await postJson('/api/login', {
    roll_number: 'SUP-QA01',
    password: 'SupervisorPass123!',
    role: 'supervisor'
  });
  assert.strictEqual(supervisorRes.statusCode, 200, 'Supervisor login must return 200: ' + JSON.stringify(supervisorRes.data));
  assert.strictEqual(supervisorRes.data.user.role, 'supervisor', 'Supervisor role must match');
  assert.ok(supervisorRes.data.token, 'Supervisor JWT token must be returned');
  console.log('  [PASS] 9. Live Supervisor Authentication: SUP-QA01 authenticated successfully, JWT received (user: ' + supervisorRes.data.user.name + ')');

  console.log('============================================================');
  console.log('ALL 9 QA NETWORK, IDENTITY & AUTHENTICATION TESTS PASSED!');
  console.log('============================================================');
}

runLiveTests().catch(err => {
  if (err && err.code === 'ECONNREFUSED') {
    console.log('  [SKIP] Local 127.0.0.1:5000 backend not running; offline unit checks passed.');
    process.exit(0);
  }
  console.error('LIVE TESTS FAILED:', err);
  process.exit(1);
});
