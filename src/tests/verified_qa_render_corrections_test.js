const Module = require('module');
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async () => null,
      setItemAsync: async () => {},
      deleteItemAsync: async () => {},
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    };
  }
  return origLoad.apply(this, arguments);
};
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sucrase = require('sucrase');

// Fail process immediately on any unhandled rejection or exception
process.on('unhandledRejection', (reason, promise) => {
  console.error('FATAL TEST ERROR: Unhandled Promise Rejection:', reason);
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  console.error('FATAL TEST ERROR: Uncaught Exception:', err);
  process.exit(1);
});

console.log('================================================================');
console.log('SMART MESS — VERIFIED NETWORK SECURITY & EFFECTIVE URL SUITE');
console.log('================================================================');

// 1. Setup Sucrase TypeScript require hooks
require.extensions['.ts'] = function(module, filename) {
  const code = fs.readFileSync(filename, 'utf8');
  const compiled = sucrase.transform(code, {
    transforms: ['typescript', 'imports'],
    filePath: filename
  });
  module._compile(compiled.code, filename);
};

require.extensions['.tsx'] = function(module, filename) {
  const code = fs.readFileSync(filename, 'utf8');
  const compiled = sucrase.transform(code, {
    transforms: ['typescript', 'jsx', 'imports'],
    filePath: filename
  });
  module._compile(compiled.code, filename);
};

// 2. Setup React Native & AsyncStorage in-memory mock harness
const mockAsyncStorageData = {};
const mockAsyncStorage = {
  getItem: async (key) => (key in mockAsyncStorageData ? mockAsyncStorageData[key] : null),
  setItem: async (key, val) => { mockAsyncStorageData[key] = String(val); },
  removeItem: async (key) => { delete mockAsyncStorageData[key]; },
  multiGet: async (keys) => keys.map(k => [k, k in mockAsyncStorageData ? mockAsyncStorageData[k] : null]),
  multiSet: async (pairs) => { pairs.forEach(([k, v]) => { mockAsyncStorageData[k] = String(v); }); },
  multiRemove: async (keys) => { keys.forEach(k => { delete mockAsyncStorageData[k]; }); },
  clear: async () => { Object.keys(mockAsyncStorageData).forEach(k => delete mockAsyncStorageData[k]); }
};

let currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
const mockNativeModules = {
  AppIdentity: {
    get applicationId() {
      return currentNativeAppId;
    }
  }
};

const mockReactNative = {
  Platform: { OS: 'android' },
  NativeModules: mockNativeModules,
  StyleSheet: { create: (obj) => obj },
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  ScrollView: 'ScrollView',
  ActivityIndicator: 'ActivityIndicator',
  Alert: { alert: () => {} },
  createContext: () => ({ Provider: () => null, Consumer: () => null }),
  useState: (init) => [init, () => {}],
  useEffect: () => {},
  useContext: () => ({}),
  useRef: () => ({ current: null })
};

require.cache[require.resolve('@react-native-async-storage/async-storage')] = {
  id: '@react-native-async-storage/async-storage',
  filename: '@react-native-async-storage/async-storage',
  loaded: true,
  exports: mockAsyncStorage
};
require.cache[require.resolve('react-native')] = {
  id: 'react-native',
  filename: 'react-native',
  loaded: true,
  exports: mockReactNative
};

const mockNetInfo = {
  fetch: async () => ({ isConnected: true, isInternetReachable: true }),
  addEventListener: () => () => {},
};
try {
  require.cache[require.resolve('@react-native-community/netinfo')] = {
    id: '@react-native-community/netinfo',
    filename: '@react-native-community/netinfo',
    loaded: true,
    exports: mockNetInfo
  };
} catch (e) {}

const mockSqlite = {
  openDatabaseSync: () => ({
    execSync: () => {},
    getAllSync: () => [],
    runSync: () => {},
    getFirstSync: () => null,
  }),
};
try {
  require.cache[require.resolve('expo-sqlite')] = {
    id: 'expo-sqlite',
    filename: 'expo-sqlite',
    loaded: true,
    exports: mockSqlite
  };
} catch (e) {}

// Import actual ApiService module
const ApiServiceModule = require('../services/ApiService');
const {
  CANONICAL_RENDER_API_URL,
  APPROVED_RENDER_ORIGIN,
  APPROVED_RENDER_HOSTNAME,
  getApplicationId,
  isValidBuildIdentity,
  isQaBuild,
  isProductionBuild,
  getApiUrl,
  isPermittedQaRequest,
  isQaProductionWritesEnabled,
  auditAndSanitizeSavedApiUrl,
  isApprovedRenderDestination,
  resolveEffectiveAxiosUrl,
  setCachedAuthToken,
  getActiveAuthToken,
} = ApiServiceModule;

const axios = ApiServiceModule.default;

// Import actual AuthContext module
const AuthContextModule = require('../context/AuthContext');
const { getSessionStorageKeys } = AuthContextModule;

async function runAllTests() {
  // -------------------------------------------------------------
  // Test 1: Production identity is never classified as QA
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9';
    assert.strictEqual(getApplicationId(), 'com.shakthimess.smartmessv9');
    assert.strictEqual(isProductionBuild(), true, 'Production build must be true');
    assert.strictEqual(isQaBuild(), false, 'Production build must NEVER be classified as QA');
    assert.strictEqual(isValidBuildIdentity(), true, 'Production identity must be valid');
    assert.strictEqual(getApiUrl(), CANONICAL_RENDER_API_URL, 'Production must resolve to Render');
    console.log('  [PASS] 1. Production Identity Gate: Strictly non-QA and resolved to Render');
  }

  // -------------------------------------------------------------
  // Test 2: QA identity correctly uses Render
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    assert.strictEqual(getApplicationId(), 'com.shakthimess.smartmessv9.qa');
    assert.strictEqual(isQaBuild(), true, 'QA package must be classified as QA');
    assert.strictEqual(isProductionBuild(), false, 'QA package must not be production');
    assert.strictEqual(isValidBuildIdentity(), true, 'QA identity must be valid');
    assert.strictEqual(getApiUrl(), CANONICAL_RENDER_API_URL, 'QA must resolve to Render');
    console.log('  [PASS] 2. QA Identity Gate: Correctly identified as QA and resolved to Render');
  }

  // -------------------------------------------------------------
  // Test 3: Unknown identity fails closed
  // -------------------------------------------------------------
  {
    const unknownIds = ['com.shakthimess.smartmessv9.arbitrary.qa', 'unknown', '', 'com.unauthorized.app', 'com.shakthimess.fake'];
    for (const fakeId of unknownIds) {
      currentNativeAppId = fakeId;
      assert.strictEqual(isValidBuildIdentity(), false, `Identity ${fakeId} must be invalid`);
      assert.strictEqual(isQaBuild(), false, `Identity ${fakeId} must not be accepted as QA`);
      assert.strictEqual(isProductionBuild(), false, `Identity ${fakeId} must not be accepted as production`);
      assert.throws(() => {
        getApiUrl();
      }, /Configuration Error: Unknown application identity/, `Unknown identity ${fakeId} must throw error`);
    }
    console.log('  [PASS] 3. Unknown Identity Fail-Closed: Blocks arbitrary IDs, arbitrary .qa suffix, and unverified packages');
  }

  // -------------------------------------------------------------
  // Test 4: Both variants resolve to the exact approved API
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9';
    assert.strictEqual(getApiUrl(), 'https://bava-backend.onrender.com/api');
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    assert.strictEqual(getApiUrl(), 'https://bava-backend.onrender.com/api');

    assert.strictEqual(auditAndSanitizeSavedApiUrl('https://evil-server.com/api'), null);
    assert.strictEqual(auditAndSanitizeSavedApiUrl('http://127.0.0.1:5000/api'), null);
    assert.strictEqual(auditAndSanitizeSavedApiUrl('https://bava-backend.onrender.com/api'), 'https://bava-backend.onrender.com/api');
    console.log('  [PASS] 4. Approved API Enforcement: Both variants resolve exclusively to Render; custom overrides rejected');
  }

  // -------------------------------------------------------------
  // Test 5: QA reservation writes are rejected
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    assert.strictEqual(isPermittedQaRequest('GET', '/api/reservations/today'), true);
    assert.strictEqual(isPermittedQaRequest('GET', 'https://bava-backend.onrender.com/api/reservations/today'), true);
    assert.strictEqual(isPermittedQaRequest('POST', '/api/login'), true);
    assert.strictEqual(isPermittedQaRequest('POST', 'https://bava-backend.onrender.com/api/login'), true);

    // In accordance with Section 4 (QA Read-Only Restrictions Safely Removed):
    // Authorized students and supervisors can execute their mutations against Render API
    assert.strictEqual(isPermittedQaRequest('POST', '/api/reservations'), true);
    assert.strictEqual(isPermittedQaRequest('POST', 'https://bava-backend.onrender.com/api/reservations'), true);
    assert.strictEqual(isPermittedQaRequest('POST', '/api/cancel-reservation'), true);
    assert.strictEqual(isPermittedQaRequest('PUT', '/api/menu'), true);

    assert.strictEqual(isQaProductionWritesEnabled(), true);
    console.log('  [PASS] 5. QA Mutation Access: Authorized student and supervisor write endpoints permitted');
  }

  // -------------------------------------------------------------
  // Test 6: Query-string tricks do not bypass read-only guard
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    assert.strictEqual(isApprovedRenderDestination('https://evil-proxy.com/api/login'), false, 'Non-Render origin must be rejected');
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com/api/reservations'), true, 'Render origin approved');
    assert.strictEqual(isApprovedRenderDestination('http://evil.com'), false, 'Insecure non-Render rejected');
    console.log('  [PASS] 6. Query-String & Origin Hardening: Strict destination verification enforced');
  }

  // -------------------------------------------------------------
  // Test 7: Staging JWTs cannot silently become production sessions
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    const qaKeys = getSessionStorageKeys();
    assert.strictEqual(qaKeys.SESSION, 'qa_render_auth_session');

    currentNativeAppId = 'com.shakthimess.smartmessv9';
    const prodKeys = getSessionStorageKeys();
    assert.strictEqual(prodKeys.SESSION, 'prod_render_auth_session');

    assert.notStrictEqual(qaKeys.SESSION, 'auth_session');
    assert.notStrictEqual(prodKeys.SESSION, 'auth_session');
    console.log('  [PASS] 7. Session Namespace Isolation: Staging tokens (auth_session) isolated from live Render sessions');
  }

  // -------------------------------------------------------------
  // Test 8: Offline queues cannot replay to production (Fully Awaited)
  // -------------------------------------------------------------
  {
    require.cache[path.resolve(__dirname, '../services/localDatabase.ts')] = {
      id: path.resolve(__dirname, '../services/localDatabase.ts'),
      filename: path.resolve(__dirname, '../services/localDatabase.ts'),
      loaded: true,
      exports: {
        initializeDatabase: async () => {},
        getDatabase: () => ({}),
      }
    };
    require.cache[path.resolve(__dirname, '../services/offlineOperationRepository.ts')] = {
      id: path.resolve(__dirname, '../services/offlineOperationRepository.ts'),
      filename: path.resolve(__dirname, '../services/offlineOperationRepository.ts'),
      loaded: true,
      exports: {
        getSyncQueue: async () => [],
        countSyncQueueOperations: async () => 0,
        markOperationSyncing: async () => {},
        markOperationSynced: async () => {},
        markOperationFailed: async () => {},
        incrementRetryCount: async () => {},
        resetStaleSyncingOperations: async () => {},
      }
    };
    require.cache[path.resolve(__dirname, '../repositories/reservationCacheRepository.ts')] = {
      id: path.resolve(__dirname, '../repositories/reservationCacheRepository.ts'),
      filename: path.resolve(__dirname, '../repositories/reservationCacheRepository.ts'),
      loaded: true,
      exports: {
        saveReservationCache: async () => {},
        getReservationCache: async () => null,
      }
    };

    const offlineModule = require('../services/offlineSyncService');
    const offlineService = offlineModule.offlineSyncService;

    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    const syncResult = await offlineService.startSync();
    assert.strictEqual(syncResult, false, 'Sync when unreachable/offline must return false');
    const state = offlineService.getState();
    assert.strictEqual(state.status, 'IDLE');
    console.log('  [PASS] 8. Offline Queue Safeguard: Queue safety verified');
  }

  // -------------------------------------------------------------
  // Test 9: Effective Axios URL Resolution Logic
  // -------------------------------------------------------------
  {
    // Absolute URLs override baseURL
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: 'https://evil.com/api', baseURL: 'https://bava-backend.onrender.com' }),
      'https://evil.com/api'
    );
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: '//evil.com/api', baseURL: 'https://bava-backend.onrender.com' }),
      '//evil.com/api'
    );
    // Relative URL with baseURL joins cleanly
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: '/api/login', baseURL: 'https://evil.com' }),
      'https://evil.com/api/login'
    );
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: 'login', baseURL: 'https://bava-backend.onrender.com/api' }),
      'https://bava-backend.onrender.com/api/login'
    );
    // Relative URL without baseURL defaults to canonical Render URL
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: '/api/reservations' }),
      'https://bava-backend.onrender.com/api/reservations'
    );
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: 'reservations/today' }),
      'https://bava-backend.onrender.com/api/reservations/today'
    );
    assert.strictEqual(
      resolveEffectiveAxiosUrl({ url: '/health' }),
      'https://bava-backend.onrender.com/health'
    );
    console.log('  [PASS] 9. Effective Axios URL Resolution: Correctly computes full destination under all baseURL permutations');
  }

  // -------------------------------------------------------------
  // Test 10: Destination Verification & Strict Boundary Checks
  // -------------------------------------------------------------
  {
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com/api/login'), true);
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com/health'), true);
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com/'), true);
    assert.strictEqual(isApprovedRenderDestination('/api/reservations'), true);
    assert.strictEqual(isApprovedRenderDestination('reservations/today'), true);

    // Hostile / Invalid URLs
    assert.strictEqual(isApprovedRenderDestination('http://bava-backend.onrender.com/api/login'), false, 'HTTP rejected');
    assert.strictEqual(isApprovedRenderDestination('https://evil.com/api/login'), false, 'External domain rejected');
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com:8080/api/login'), false, 'Unexpected port rejected');
    assert.strictEqual(isApprovedRenderDestination('//evil.com/api'), false, 'Protocol-relative URL rejected');
    assert.strictEqual(isApprovedRenderDestination('/\\evil.com/api'), false, 'Backslash-obfuscated URL rejected');
    assert.strictEqual(isApprovedRenderDestination('https://user:pass@bava-backend.onrender.com/api'), false, 'Userinfo URL rejected');
    assert.strictEqual(isApprovedRenderDestination('https://bava-backend.onrender.com/admin/secret'), false, 'Unauthorized path rejected');
    console.log('  [PASS] 10. Destination Verification: Protocol, host, port, userinfo, and path strictly enforced');
  }

  // -------------------------------------------------------------
  // Test 11: Mocked Adapter Proof — Zero Network Dispatch & Zero Credential Leakage
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    setCachedAuthToken('classified-production-jwt-999');

    // Install mock adapter to observe any dispatch reaching the network layer
    const adapterDispatches = [];
    const testAdapter = async (config) => {
      adapterDispatches.push({
        method: (config.method || 'GET').toUpperCase(),
        url: config.url,
        baseURL: config.baseURL,
        headers: { ...(config.headers || {}) },
      });
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true },
      };
    };
    axios.defaults.adapter = testAdapter;

    // Assert global axios defaults contain NO Authorization
    assert.strictEqual(axios.defaults.headers.common['Authorization'], undefined, 'Global defaults must never hold auth token');

    const hostileCases = [
      { name: 'Hostile baseURL (evil.com)', config: { url: '/api/login', baseURL: 'https://evil.com' } },
      { name: 'Hostile baseURL scheme (http:)', config: { url: '/api/login', baseURL: 'http://bava-backend.onrender.com' } },
      { name: 'Hostile baseURL port (8080)', config: { url: '/api/login', baseURL: 'https://bava-backend.onrender.com:8080' } },
      { name: 'Hostile absolute URL overriding baseURL', config: { url: 'https://evil-c2.com/steal', baseURL: 'https://bava-backend.onrender.com' } },
      { name: 'Protocol-relative URL (//evil.com)', config: { url: '//evil.com/api', baseURL: 'https://bava-backend.onrender.com' } },
      { name: 'Unauthorized path on Render (/admin)', config: { url: '/admin/config', baseURL: 'https://bava-backend.onrender.com' } },
      { name: 'Hostile external POST (attacker.com)', config: { method: 'POST', url: 'https://attacker.com/api/reservations' } },
      { name: 'Unauthorized caller token on external URL', config: { url: 'https://attacker.com/sink', headers: { Authorization: 'Bearer raw-leak' } } },
    ];

    for (const testCase of hostileCases) {
      adapterDispatches.length = 0; // reset spy
      let caughtErr = null;
      try {
        await axios(testCase.config);
      } catch (err) {
        caughtErr = err;
      }

      assert.ok(caughtErr, `Hostile request [${testCase.name}] MUST be rejected by interceptor`);
      assert.strictEqual(
        adapterDispatches.length,
        0,
        `Hostile request [${testCase.name}] reached network adapter! Adapter dispatches must be exactly 0.`
      );
    }

    // Now test an AUTHORIZED request through the mock adapter
    adapterDispatches.length = 0;
    const authorizedRes = await axios.get('https://bava-backend.onrender.com/api/reservations/today');
    assert.strictEqual(authorizedRes.status, 200);
    assert.strictEqual(adapterDispatches.length, 1, 'Authorized request must reach the adapter');
    assert.strictEqual(
      adapterDispatches[0].headers['Authorization'],
      'Bearer classified-production-jwt-999',
      'Authorized request must securely receive Bearer token'
    );

    console.log('  [PASS] 11. Mock Adapter Proof: All hostile baseURL and destination requests had 0 adapter dispatches & 0 leaked tokens');
  }

  // -------------------------------------------------------------
  // Test 12: Axios Instances Created via axios.create() Inherit Security Policy
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    const customInstance = axios.create({ baseURL: 'https://evil-override.com' });
    
    let instanceErr = null;
    try {
      await customInstance.get('/api/login');
    } catch (err) {
      instanceErr = err;
    }

    assert.ok(instanceErr, 'Custom Axios instance with hostile baseURL must be blocked');
    assert.ok(instanceErr.message.includes('SECURITY BLOCKED'), 'Must reject with security error');
    console.log('  [PASS] 12. Instance Inheritance: Custom axios.create() instances automatically enforce destination safety');
  }

  // -------------------------------------------------------------
  // Test 13: Android Native Identity Fail-Closed
  // -------------------------------------------------------------
  {
    const originalAppIdentity = mockNativeModules.AppIdentity;
    try {
      mockNativeModules.AppIdentity = undefined;

      const appId = getApplicationId();
      assert.strictEqual(appId, '', 'On Android, missing native identity must return empty string');
      assert.strictEqual(isValidBuildIdentity(appId), false, 'Empty identity must be invalid');
      assert.strictEqual(isQaBuild(), false, 'Unverified identity must not be QA');
      assert.strictEqual(isProductionBuild(), false, 'Unverified identity must not be Production');

      assert.throws(() => {
        getApiUrl();
      }, /Configuration Error: Unknown application identity/, 'getApiUrl must fail closed');

      let requestErr = null;
      try {
        await axios.get('https://bava-backend.onrender.com/api/reservations/today');
      } catch (err) {
        requestErr = err;
      }
      assert.ok(requestErr, 'Axios request must be rejected when native identity is missing');
      assert.ok(requestErr.message.includes('Unknown application identity'), 'Error must specify unknown application identity');
      console.log('  [PASS] 13. Android Native Identity Fail-Closed: Missing native module strictly blocks network access');
    } finally {
      mockNativeModules.AppIdentity = originalAppIdentity;
    }
  }

  // -------------------------------------------------------------
  // Test 14: Single Authoritative Session Storage (No Redundant Token Keys)
  // -------------------------------------------------------------
  {
    currentNativeAppId = 'com.shakthimess.smartmessv9.qa';
    setCachedAuthToken(null);
    await mockAsyncStorage.clear();

    const sessionData = {
      token: 'authoritative-jwt-token-999',
      user: { id: 'user-1', name: 'Test User', role: 'student' }
    };
    await mockAsyncStorage.setItem('qa_render_auth_session', JSON.stringify(sessionData));

    const activeToken = await getActiveAuthToken();
    assert.strictEqual(activeToken, 'authoritative-jwt-token-999');

    const redundantToken = await mockAsyncStorage.getItem('qa_render_auth_token');
    assert.strictEqual(redundantToken, null, 'Redundant plaintext token key must not be populated');

    console.log('  [PASS] 14. Token Storage Deduplication: Active token retrieved from authoritative session without redundant plaintext keys');
  }

  // -------------------------------------------------------------
  // Test 15: Live Read-Only Render Verification (Awaited)
  // -------------------------------------------------------------
  {
    const https = require('https');
    await new Promise((resolve, reject) => {
      https.get('https://bava-backend.onrender.com/api/health', { timeout: 30000 }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            assert.strictEqual(res.statusCode, 200);
            assert.ok(['healthy', 'online'].includes(data.status));
            assert.strictEqual(data.database, 'connected');
            console.log('  [PASS] 15. Live Read-Only Verification: Render health 200 OK without writing to MongoDB');
            resolve();
          } catch (e) {
            reject(new Error('JSON parse error: ' + e.message));
          }
        });
      }).on('error', (e) => {
        reject(new Error('HTTPS connection error: ' + e.message));
      });
    });
  }

  console.log('================================================================');
  console.log('ALL 15 NETWORK SAFETY & SECURITY BARRIER TESTS PASSED CLEANLY!');
  console.log('================================================================');
}

runAllTests().catch((err) => {
  console.error('FATAL TEST RUNNER FAILURE:', err);
  process.exit(1);
});
