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

assert(reservationScreen.includes('verifyFingerprintForReservation(actionType)'), 'Reservation submit must require fingerprint before writes.');
assert(reservationScreen.includes('ensureReservationDeviceToken(apiUrl, user?.roll_number)'), 'Online reservations must enroll/read the secure device token.');
assert(reservationScreen.includes("'X-SmartMess-Device-Token': deviceToken"), 'Online reservations must attach the device-token header.');
assert(reservationScreen.includes('getDeviceTokenHeader(user?.roll_number)'), 'Offline queueing must verify a device token exists before saving pending writes.');
assert(payloadBlocks.length >= 2, 'Reservation screen must queue offline reservation and cancel payloads.');
for (const block of payloadBlocks) {
  assert(!/deviceToken|X-SmartMess-Device-Token|DEVICE_TOKEN_HEADER/i.test(block), 'Offline SQLite payload must not include raw device token or token header.');
}
assert(offlineSync.includes('getDeviceTokenHeader(op.user_identifier)'), 'Offline sync must retrieve token from SecureStore at sync time.');
assert(offlineSync.includes('{ headers: deviceHeaders }'), 'Offline sync must send the device-token header to backend writes.');
assert(binding.includes('authenticateWithBiometric(promptMessage, true)'), 'Reservation biometric prompt must disable device fallback.');
assert(biometric.includes('disableDeviceFallback: boolean = false'), 'Login biometric helper must keep fallback configurable.');
assert(secureStorage.includes('saveReservationDeviceToken'), 'Raw reservation token must be stored through SecureStore helper only.');

console.log('PASS reservation device binding frontend regression');
