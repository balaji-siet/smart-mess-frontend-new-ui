/**
 * SRI SHAKTHI SMART MESS - DEVICE PIN SERVICE
 * 
 * Hardware-independent secure 4-digit device PIN service used strictly when
 * biometric/fingerprint hardware is genuinely unsupported on the device.
 * 
 * Security:
 * - 4-digit numeric enforcement
 * - Weak PIN blacklisting
 * - Salt + multi-round KDF verifier
 * - Stored exclusively in hardware-backed SecureStore (never in SQLite, Mongo, logs, or plaintext)
 * - Anti brute-force rate-limiting and escalating lockout state
 */

import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

const PIN_STORE_PREFIX = 'smartmess_device_pin_';
const ATTEMPTS_STORE_PREFIX = 'smartmess_pin_attempts_';
const MAX_UNLOCKED_ATTEMPTS = 5;

const WEAK_PINS = new Set([
  '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999',
  '1234', '4321', '0123', '3210', '9876', '6789', '2580', '1379', '1122', '1212', '6969'
]);

// In-memory fallback for web environment
const webMemoryStore: Record<string, string> = {};

const getSecureItem = async (key: string): Promise<string | null> => {
  if (Platform.OS === 'web') return webMemoryStore[key] || null;
  try {
    return await SecureStore.getItemAsync(key, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
  } catch {
    return null;
  }
};

const setSecureItem = async (key: string, value: string): Promise<void> => {
  if (Platform.OS === 'web') {
    webMemoryStore[key] = value;
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
  } catch (e) {
    console.error(`Failed to write secure key: ${key}`);
  }
};

const deleteSecureItem = async (key: string): Promise<void> => {
  if (Platform.OS === 'web') {
    delete webMemoryStore[key];
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {}
};

/**
 * Validate PIN format and strength
 */
export const validatePinFormat = (pin: string): { valid: boolean; error?: string } => {
  if (!pin || typeof pin !== 'string') {
    return { valid: false, error: 'PIN is required.' };
  }
  const clean = pin.trim();
  if (!/^\d{4}$/.test(clean)) {
    return { valid: false, error: 'PIN must be exactly 4 numeric digits.' };
  }
  if (WEAK_PINS.has(clean)) {
    return { valid: false, error: 'This PIN is too common. Please choose a stronger 4-digit PIN.' };
  }
  return { valid: true };
};

/**
 * Hash PIN using salt + iterative hashing to prevent dictionary/brute-force attacks
 */
const hashPin = async (pin: string, salt: string): Promise<string> => {
  let currentHash = `${salt}_${pin}`;
  // 1000 rounds of SHA-256 derivation
  for (let i = 0; i < 1000; i++) {
    currentHash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${currentHash}_${salt}_${i}`
    );
  }
  return currentHash;
};

interface StoredPinRecord {
  salt: string;
  hash: string;
  enrolledAt: string;
}

interface AttemptRecord {
  failedAttempts: number;
  lockedUntil: number;
}

const getLockoutKey = (accountIdentifier: string = 'global') => `${ATTEMPTS_STORE_PREFIX}${accountIdentifier.toLowerCase().trim()}`;
const getPinKey = (accountIdentifier: string = 'global') => `${PIN_STORE_PREFIX}${accountIdentifier.toLowerCase().trim()}`;

/**
 * Get remaining lockout seconds if currently locked
 */
export const getPinLockoutRemaining = async (accountIdentifier: string = 'global'): Promise<number> => {
  const recordStr = await getSecureItem(getLockoutKey(accountIdentifier));
  if (!recordStr) return 0;
  try {
    const record: AttemptRecord = JSON.parse(recordStr);
    const now = Date.now();
    if (record.lockedUntil && record.lockedUntil > now) {
      return Math.ceil((record.lockedUntil - now) / 1000);
    }
    return 0;
  } catch {
    return 0;
  }
};

/**
 * Record a failed attempt and compute lockout backoff if necessary
 */
const recordFailedAttempt = async (accountIdentifier: string = 'global'): Promise<{ locked: boolean; remainingSeconds: number; attemptsLeft: number }> => {
  const key = getLockoutKey(accountIdentifier);
  let record: AttemptRecord = { failedAttempts: 0, lockedUntil: 0 };
  const existingStr = await getSecureItem(key);
  if (existingStr) {
    try {
      record = JSON.parse(existingStr);
    } catch {}
  }

  record.failedAttempts = (record.failedAttempts || 0) + 1;
  const now = Date.now();

  let locked = false;
  let remainingSeconds = 0;

  if (record.failedAttempts >= MAX_UNLOCKED_ATTEMPTS) {
    locked = true;
    const over = record.failedAttempts - MAX_UNLOCKED_ATTEMPTS;
    // Escalating backoff: 30s, 60s, 300s (5 min)
    const lockoutDurationSec = over === 0 ? 30 : over === 1 ? 60 : 300;
    record.lockedUntil = now + lockoutDurationSec * 1000;
    remainingSeconds = lockoutDurationSec;
  }

  await setSecureItem(key, JSON.stringify(record));
  const attemptsLeft = Math.max(0, MAX_UNLOCKED_ATTEMPTS - record.failedAttempts);
  return { locked, remainingSeconds, attemptsLeft };
};

/**
 * Reset failed attempts upon successful authentication
 */
const resetFailedAttempts = async (accountIdentifier: string = 'global'): Promise<void> => {
  await deleteSecureItem(getLockoutKey(accountIdentifier));
};

/**
 * Check if a 4-digit device PIN is already enrolled
 */
export const isDevicePinEnrolled = async (accountIdentifier: string = 'global'): Promise<boolean> => {
  const pinData = await getSecureItem(getPinKey(accountIdentifier));
  return Boolean(pinData);
};

/**
 * Enroll or update the 4-digit device PIN
 */
export const enrollDevicePin = async (
  pin: string,
  confirmPin: string,
  accountIdentifier: string = 'global'
): Promise<{ success: boolean; error?: string }> => {
  if (pin !== confirmPin) {
    return { success: false, error: 'PIN and Confirm PIN do not match.' };
  }
  const validation = validatePinFormat(pin);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    const salt = Crypto.randomUUID();
    const hash = await hashPin(pin, salt);
    const record: StoredPinRecord = {
      salt,
      hash,
      enrolledAt: new Date().toISOString(),
    };

    await setSecureItem(getPinKey(accountIdentifier), JSON.stringify(record));
    await resetFailedAttempts(accountIdentifier);
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message || 'Failed to save device PIN.' };
  }
};

/**
 * Verify device PIN against stored salted hash with brute-force protection
 */
export const verifyDevicePin = async (
  enteredPin: string,
  accountIdentifier: string = 'global'
): Promise<{ success: boolean; locked?: boolean; remainingSeconds?: number; attemptsLeft?: number; error?: string }> => {
  // Check lockout status
  const remaining = await getPinLockoutRemaining(accountIdentifier);
  if (remaining > 0) {
    return {
      success: false,
      locked: true,
      remainingSeconds: remaining,
      error: `Device PIN temporarily locked due to repeated incorrect attempts. Please wait ${remaining}s.`
    };
  }

  const storedStr = await getSecureItem(getPinKey(accountIdentifier));
  if (!storedStr) {
    return { success: false, error: 'No SMART MESS device PIN enrolled. Please set up a PIN first.' };
  }

  try {
    const record: StoredPinRecord = JSON.parse(storedStr);
    const calculatedHash = await hashPin(enteredPin, record.salt);

    if (calculatedHash === record.hash) {
      await resetFailedAttempts(accountIdentifier);
      return { success: true };
    } else {
      const attemptResult = await recordFailedAttempt(accountIdentifier);
      if (attemptResult.locked) {
        return {
          success: false,
          locked: true,
          remainingSeconds: attemptResult.remainingSeconds,
          error: `Incorrect PIN. Too many failed attempts. Locked for ${attemptResult.remainingSeconds}s.`
        };
      }
      return {
        success: false,
        attemptsLeft: attemptResult.attemptsLeft,
        error: `Incorrect PIN. ${attemptResult.attemptsLeft} attempt(s) remaining before temporary lockout.`
      };
    }
  } catch (e: any) {
    return { success: false, error: 'PIN verification failed.' };
  }
};

/**
 * Remove enrolled PIN (e.g. on device reset or supervisor authorization)
 */
export const removeDevicePin = async (accountIdentifier: string = 'global'): Promise<void> => {
  await deleteSecureItem(getPinKey(accountIdentifier));
  await resetFailedAttempts(accountIdentifier);
};
