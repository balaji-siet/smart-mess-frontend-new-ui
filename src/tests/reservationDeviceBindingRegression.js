const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const findPayloadBlocks = (source) => Array.from(source.matchAll(/payload_json:\s*{([\s\S]*?)\n\s*},/g)).map((match) => match[1]);

const reservationScreen = read('src/screens/ReservationScreen.tsx');
const offlineSync = read('src/services/offlineSyncService.ts');
const binding = read('src/services/reservationDeviceBinding.ts');
const secureStorage = read('src/services/secureCredentialStorage.ts');
const biometric = read('src/services/biometricAuth.ts');
const payloadBlocks = findPayloadBlocks(reservationScreen);
const allStorage = [reservationScreen, offlineSync, binding, secureStorage].join('\n');

assert(binding.includes("if (!status.hasHardware)"), 'No-biometric-hardware devices must use password mode.');
assert(binding.includes("return { mode: 'password' }"), 'No-biometric-hardware path must return password mode.');
assert(binding.includes("if (!status.isEnrolled)"), 'Fingerprint-capable but unenrolled devices must be detected.');
assert(binding.includes('Please add your fingerprint in phone settings'), 'Unenrolled fingerprint devices must block password fallback with settings guidance.');
assert(binding.includes("return { mode: 'fingerprint' }"), 'Fingerprint-capable enrolled devices must use fingerprint mode.');
assert(reservationScreen.includes('verifyFingerprintForReservation(actionType)'), 'Fingerprint path must require fingerprint before writes.');
assert(reservationScreen.includes('requestMealPassword(actionType)'), 'Password path must ask for fresh password before writes.');
assert(reservationScreen.includes('Internet connection is required to verify your password on this device.'), 'Password mode must block offline meal actions.');
assert(reservationScreen.includes('headers[MEAL_PASSWORD_HEADER] = mealActionPassword'), 'Password mode must send fresh password only on immediate backend request.');
assert(!reservationScreen.includes('getRememberedStudent') && !reservationScreen.includes('rememberedStudent'), 'Remember Account password must not be reused for meal actions.');
assert(reservationScreen.includes('closePasswordPrompt(null)'), 'Password dialog cancellation must block the write.');
assert(reservationScreen.includes('Verify & Cancel'), 'Cancel must require the same fresh password dialog path.');
assert(reservationScreen.includes('ensureReservationDeviceToken(apiUrl, user?.roll_number)'), 'Online reservations must enroll/read the secure device token.');
assert(reservationScreen.includes("'X-SmartMess-Device-Token': deviceToken"), 'Online reservations must attach the device-token header.');
assert(reservationScreen.includes('getDeviceTokenHeader(user?.roll_number)'), 'Offline fingerprint queueing must verify a device token exists before saving pending writes.');
assert(payloadBlocks.length >= 2, 'Reservation screen must queue offline reservation and cancel payloads.');
for (const block of payloadBlocks) {
  assert(!/deviceToken|X-SmartMess-Device-Token|DEVICE_TOKEN_HEADER|password|MEAL_PASSWORD_HEADER/i.test(block), 'Offline SQLite payload must not include raw device token, token header, or password.');
}
assert(!/setSecureItem\([^\n]*password/i.test(allStorage), 'Meal-action password must not be stored in SecureStore.');
assert(!/AsyncStorage\.[^\n]*(mealPassword|MEAL_PASSWORD|passwordPrompt)/i.test(allStorage), 'Meal-action password must not be stored in AsyncStorage.');
assert(offlineSync.includes('getDeviceTokenHeader(op.user_identifier)'), 'Offline sync must retrieve token from SecureStore at sync time.');
assert(offlineSync.includes('headers: {') && offlineSync.includes('...deviceHeaders'), 'Offline sync must send the device-token header to backend writes.');
assert(binding.includes('authenticateWithBiometric(promptMessage, true)'), 'Reservation biometric prompt must disable device fallback.');
assert(biometric.includes('disableDeviceFallback: boolean = false'), 'Existing fingerprint login must keep fallback configurable.');
assert(secureStorage.includes('saveReservationDeviceToken'), 'Raw reservation token must be stored through SecureStore helper only.');

console.log('PASS hybrid meal auth frontend regression (18 assertions)');
