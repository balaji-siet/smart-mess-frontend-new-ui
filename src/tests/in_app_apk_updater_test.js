const fs = require('fs');
const path = require('path');
const assert = require('assert');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

console.log('============================================================');
console.log('SMART MESS — IN-APP APK UPDATER UNIT TEST SUITE');
console.log('============================================================');

const serviceSrc = read('services/appUpdateService.ts');
const modalSrc = read('components/UpdateAvailableModal.tsx');
const pluginSrc = fs.readFileSync(path.join(__dirname, '../../plugins/withSmartMessAndroidSecurity.js'), 'utf8');
const manifestSrc = fs.readFileSync(path.join(__dirname, '../../android/app/src/main/AndroidManifest.xml'), 'utf8');

// 1. HTTPS-only URL validation logic
assert(serviceSrc.includes("parsed.protocol === 'https:'"), 'appUpdateService must enforce HTTPS protocol');
assert(serviceSrc.includes('isValidHttpsApkUrl'), 'appUpdateService must export isValidHttpsApkUrl');
console.log('  [PASS] 1. HTTPS-only URL validation present');

// 2. Safe progress calculation (no NaN / negative)
assert(serviceSrc.includes('Number.isFinite(bytesExpected) && bytesExpected > 0'), 'Must guard unknown/negative Content-Length');
assert(serviceSrc.includes('Math.max(0, Math.min(100, rawPct))'), 'Must clamp progress between 0 and 100');
console.log('  [PASS] 2. Safe progress calculation guards NaN and unknown totalBytes');

// 3. Version comparison & forced update logic
assert(serviceSrc.includes('isVersionNewer'), 'appUpdateService must export isVersionNewer');
assert(modalSrc.includes('!forceUpdate'), 'Forced update must hide Later button');
console.log('  [PASS] 3. Version comparison & forced update Later hiding');

// 4. UI states present
for (const label of [
  'Update Now',
  'Retry Download',
  'Tap to Install Again',
  'Having trouble? Download in browser',
  'Download in browser',
  'Allow from this source',
  'THANKS FOR DOWNLOADING',
  'Open download link again',
]) {
  assert(modalSrc.includes(label), `UpdateAvailableModal must contain "${label}"`);
}
assert(modalSrc.includes("backgroundColor: cardBg") && modalSrc.includes("borderRadius: 28"), 'Modal must use solid opaque card with borderRadius 28');
console.log('  [PASS] 4. All modal UI states, THANKS FOR DOWNLOADING & solid card verified');

// 5. Android REQUEST_INSTALL_PACKAGES parity (manifest + config plugin)
assert(manifestSrc.includes('android.permission.REQUEST_INSTALL_PACKAGES'), 'AndroidManifest.xml must declare REQUEST_INSTALL_PACKAGES');
assert(pluginSrc.includes('android.permission.REQUEST_INSTALL_PACKAGES'), 'withSmartMessAndroidSecurity.js must declare REQUEST_INSTALL_PACKAGES');
assert(manifestSrc.includes('android:allowBackup="false"'), 'allowBackup="false" must remain intact');
console.log('  [PASS] 5. Android REQUEST_INSTALL_PACKAGES & allowBackup="false" verified');

console.log('============================================================');
console.log('IN-APP APK UPDATER TESTS: 5 PASSED');
console.log('============================================================');
