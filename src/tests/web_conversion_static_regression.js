const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${label}`);
}

console.log('============================================================');
console.log('SMART MESS — WEB CONVERSION STATIC REGRESSION');
console.log('============================================================');

test('web API is locked to production backend and never falls back to loopback', () => {
  const auth = read('src/context/AuthContext.tsx');
  const api = read('src/services/ApiService.ts');
  assert(auth.includes('getApiUrl as resolveApiUrl'));
  assert(auth.includes('isProductionApiLocked'));
  assert(auth.includes("removeItem('custom_api_url')"));
  assert(api.includes("https://bava-backend.onrender.com/api"));
  assert(api.includes("WEB_API_PROXY_PATH = '/api'"));
  assert(api.includes("Platform.OS === 'web'"));
  assert(api.includes('return WEB_API_PROXY_PATH'));
  assert(!api.includes("hostname === 'localhost' || hostname === '127.0.0.1'"));
  assert(!api.includes(':5000/api'));
});

test('web auth JWT/session uses sessionStorage wrapper, not direct persistent AsyncStorage', () => {
  const auth = read('src/context/AuthContext.tsx');
  assert(auth.includes('authSessionStorage.getItem'));
  assert(auth.includes('authSessionStorage.multiSet'));
  assert(auth.includes('authSessionStorage.multiRemove'));
});

test('browser cache/outbox has IndexedDB platform adapter', () => {
  const db = read('src/services/localDatabase.web.ts');
  assert(db.includes("const STORE_NAMES"));
  assert(db.includes("'cached_reservations'"));
  assert(db.includes("'cached_meal_settings'"));
  assert(db.includes("'operations'"));
  assert(db.includes('indexedDB.open'));
});

test('web time picker does not use native input type=time', () => {
  const timePicker = read('src/components/TimePickerField.tsx');
  assert(!timePicker.includes('type="time"'));
  assert(timePicker.includes('AM</option>'));
  assert(timePicker.includes('PM</option>'));
});

test('web biometric path is not faked as fingerprint support', () => {
  const biometric = read('src/services/biometricAuth.ts');
  assert(biometric.includes("Platform.OS === 'web'"));
  assert(biometric.includes('WebAuthn'));
  assert(biometric.includes('return false;'));
});

test('web does not classify browser no-internet state as local server mode', () => {
  const network = read('src/services/networkService.ts');
  assert(network.includes("navigator.onLine === false"));
  assert(network.includes("hasConnection && (state.isInternetReachable || Platform.OS === 'web')"));
  assert(network.includes("Platform.OS !== 'web'"));
  assert(network.includes('NetworkState.SERVER_UNAVAILABLE'));
  assert(network.includes('lastSuccessfulHealthAt'));
  assert(network.includes('WEB_HEALTH_GRACE_MS'));
  assert(network.includes('WEB_FAILURES_BEFORE_UNAVAILABLE'));
  assert(network.includes('startWebHealthPolling'));
});

test('web login does not show the scary server unavailable cached-data banner', () => {
  const banner = read('src/components/NetworkStatusBanner.tsx');
  assert(banner.includes("Platform.OS !== 'web'"));
  assert(banner.includes('showServerUnavailableBanner'));
  assert(banner.includes('Server Unavailable'));
});

test('web API requests avoid native/tunnel headers that trigger browser preflight failure', () => {
  const auth = read('src/context/AuthContext.tsx');
  const api = read('src/services/ApiService.ts');
  assert(auth.includes("Platform.OS !== 'web'"));
  assert(auth.includes("axios.defaults.headers.common['Bypass-Tunnel-Reminder'] = 'true'"));
  assert(api.includes("config.headers && Platform.OS !== 'web'"));
  assert(api.includes("config.headers['Accept-Encoding'] = 'gzip, deflate'"));
});

test('Vercel config has SPA fallback and security headers', () => {
  const vercel = read('vercel.json');
  assert(vercel.includes('Content-Security-Policy'));
  assert(vercel.includes('X-Content-Type-Options'));
  assert(vercel.includes('Referrer-Policy'));
  assert(vercel.includes('"source": "/api/:path*"'));
  assert(vercel.includes('"destination": "https://bava-backend.onrender.com/api/:path*"'));
  assert(vercel.includes('"destination": "/index.html"'));
});

test('production web source does not embed backend secrets', () => {
  const files = [
    'src/context/AuthContext.tsx',
    'src/services/ApiService.ts',
    'app.json',
    'vercel.json',
  ].map(read).join('\n');
  assert(!/mongodb(\+srv)?:\/\//i.test(files));
  assert(!/JWT_SECRET/i.test(files));
  assert(!/private[_ -]?key/i.test(files));
});

console.log('============================================================');
console.log(`WEB CONVERSION STATIC SUMMARY: ${passed}/10 PASS`);
console.log('============================================================');
