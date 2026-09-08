/**
 * SRI SHAKTHI SMART MESS - SECURE CREDENTIAL STORAGE SERVICE
 * 
 * Uses hardware-backed Android Keystore / EncryptedSharedPreferences (via Expo SecureStore)
 * and iOS Keychain. Never logs passwords or stores credentials in plaintext/AsyncStorage.
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { normalizeRole, UserRole } from '../utils/roleUtils';

const STUDENT_SECURE_KEY = 'smartmess_saved_student';
const SUPERVISOR_SECURE_KEY = 'smartmess_saved_supervisor';
// Fingerprint enabled flags per role
const STUDENT_FINGERPRINT_KEY = 'smartmess_student_fingerprint_enabled';
const SUPERVISOR_FINGERPRINT_KEY = 'smartmess_supervisor_fingerprint_enabled';

export interface RememberedAccount {
  identifier: string;
  name?: string;
  securePassword: string;
  role: UserRole;
  savedAt: string;
}

export type RememberedRole = 'student' | 'supervisor';

// In-memory fallback for non-native web development if SecureStore unavailable
const webMemoryStore: Record<string, string> = {};

const isSecureStoreAvailable = async (): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    return await SecureStore.isAvailableAsync();
  } catch (e) {
    return false;
  }
};

const setSecureItem = async (key: string, value: string): Promise<boolean> => {
  try {
    const available = await isSecureStoreAvailable();
    if (available) {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK
      });
      return true;
    } else {
      webMemoryStore[key] = value;
      return true;
    }
  } catch (err) {
    console.error(`[SECURE_STORE] Failed to save key "${key}"`);
    return false;
  }
};

// Helper to get an item with optional biometric authentication
const getSecureItem = async (key: string, requireAuth: boolean = false): Promise<string | null> => {
  try {
    const available = await isSecureStoreAvailable();
    if (available) {
      const options: SecureStore.SecureStoreOptions = {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
        // requireAuthentication triggers biometric prompt if true
        requireAuthentication: requireAuth
      };
      return await SecureStore.getItemAsync(key, options);
    } else {
      return webMemoryStore[key] || null;
    }
  } catch (err) {
    console.error(`[SECURE_STORE] Failed to retrieve key "${key}"`);
    return null;
  }
};

// Deprecated: use getSecureItem with optional auth flag
// const getSecureItem = async (key: string): Promise<string | null> => {
//   try {
//     const available = await isSecureStoreAvailable();
//     if (available) {
//       return await SecureStore.getItemAsync(key);
//     } else {
//       return webMemoryStore[key] || null;
//     }
//   } catch (err) {
//     console.error(`[SECURE_STORE] Failed to retrieve key "${key}"`);
//     return null;
//   }
// };

const deleteSecureItem = async (key: string): Promise<void> => {
  try {
    const available = await isSecureStoreAvailable();
    if (available) {
      await SecureStore.deleteItemAsync(key);
    } else {
      delete webMemoryStore[key];
    }
  } catch (err) {
    console.error(`[SECURE_STORE] Failed to delete key "${key}"`);
  }
};

const getFingerprintKey = (role: RememberedRole): string => {
  return role === 'student' ? STUDENT_FINGERPRINT_KEY : SUPERVISOR_FINGERPRINT_KEY;
};

export const setFingerprintEnabled = async (role: RememberedRole, enabled: boolean): Promise<boolean> => {
  if (enabled) {
    return await setSecureItem(getFingerprintKey(role), 'true');
  }
  await deleteSecureItem(getFingerprintKey(role));
  return true;
};

export const isFingerprintEnabled = async (role: RememberedRole): Promise<boolean> => {
  return (await getSecureItem(getFingerprintKey(role))) === 'true';
};

export const getRememberedAccountForRole = async (role: RememberedRole): Promise<RememberedAccount | null> => {
  return role === 'student' ? getRememberedStudent() : getRememberedSupervisor();
};

// ----------------------------------------------------------------------------
// STUDENT SECURE CREDENTIALS
// ----------------------------------------------------------------------------

export const saveRememberedStudent = async (
  identifier: string,
  password: string,
  name?: string
): Promise<boolean> => {
  if (!identifier || !password) return false;
  
  const payload: RememberedAccount = {
    identifier: identifier.trim(),
    name: name ? name.trim() : identifier.trim(),
    securePassword: password,
    role: 'student',
    savedAt: new Date().toISOString()
  };

  return await setSecureItem(STUDENT_SECURE_KEY, JSON.stringify(payload));
};

export const getRememberedStudent = async (): Promise<RememberedAccount | null> => {
  try {
    const raw = await getSecureItem(STUDENT_SECURE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.identifier || !parsed.securePassword) return null;
    
    // Strict role validation
    const canonical = normalizeRole(parsed.role);
    if (canonical !== 'student') {
      console.warn('[SECURE_STORE] Stored student credential has invalid role. Discarding.');
      await deleteSecureItem(STUDENT_SECURE_KEY);
      await deleteSecureItem(STUDENT_FINGERPRINT_KEY);
      return null;
    }

    return {
      identifier: parsed.identifier,
      name: parsed.name || parsed.identifier,
      securePassword: parsed.securePassword,
      role: 'student',
      savedAt: parsed.savedAt || ''
    };
  } catch (e) {
    return null;
  }
};

export const removeRememberedStudent = async (): Promise<void> => {
  await deleteSecureItem(STUDENT_SECURE_KEY);
  // Also clear fingerprint flag
  await deleteSecureItem(STUDENT_FINGERPRINT_KEY);
};

// ----------------------------------------------------------------------------
// SUPERVISOR SECURE CREDENTIALS
// ----------------------------------------------------------------------------

export const saveRememberedSupervisor = async (
  identifier: string,
  password: string,
  name?: string
): Promise<boolean> => {
  if (!identifier || !password) return false;
  
  const payload: RememberedAccount = {
    identifier: identifier.trim(),
    name: name ? name.trim() : identifier.trim(),
    securePassword: password,
    role: 'supervisor',
    savedAt: new Date().toISOString()
  };

  return await setSecureItem(SUPERVISOR_SECURE_KEY, JSON.stringify(payload));
};

export const getRememberedSupervisor = async (): Promise<RememberedAccount | null> => {
  try {
    const raw = await getSecureItem(SUPERVISOR_SECURE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.identifier || !parsed.securePassword) return null;
    
    // Strict role validation
    const canonical = normalizeRole(parsed.role);
    if (canonical !== 'supervisor') {
      console.warn('[SECURE_STORE] Stored supervisor credential has invalid role. Discarding.');
      await deleteSecureItem(SUPERVISOR_SECURE_KEY);
      await deleteSecureItem(SUPERVISOR_FINGERPRINT_KEY);
      return null;
    }

    return {
      identifier: parsed.identifier,
      name: parsed.name || parsed.identifier,
      securePassword: parsed.securePassword,
      role: 'supervisor',
      savedAt: parsed.savedAt || ''
    };
  } catch (e) {
    return null;
  }
};

export const removeRememberedSupervisor = async (): Promise<void> => {
  await deleteSecureItem(SUPERVISOR_SECURE_KEY);
  // Also clear fingerprint flag
  await deleteSecureItem(SUPERVISOR_FINGERPRINT_KEY);
};

// ----------------------------------------------------------------------------
// STUDENT RESERVATION DEVICE BINDING TOKEN
// ----------------------------------------------------------------------------

const getReservationDeviceTokenKey = (studentId?: string | number | null): string => {
  const scopedId = studentId ? String(studentId).replace(/[^a-zA-Z0-9_-]/g, '_') : 'unknown_student';
  return `smartmess_reservation_device_${scopedId}`;
};

export const saveReservationDeviceToken = async (
  studentId: string | number | null | undefined,
  token: string
): Promise<boolean> => {
  if (!token) return false;
  return await setSecureItem(getReservationDeviceTokenKey(studentId), token);
};

export const getReservationDeviceToken = async (
  studentId?: string | number | null
): Promise<string | null> => {
  return await getSecureItem(getReservationDeviceTokenKey(studentId));
};

export const removeReservationDeviceToken = async (
  studentId?: string | number | null
): Promise<void> => {
  await deleteSecureItem(getReservationDeviceTokenKey(studentId));
};
