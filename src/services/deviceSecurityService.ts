/**
 * SRI SHAKTHI SMART MESS - CENTRAL SENSITIVE ACTION AUTHENTICATION POLICY
 * 
 * Enforces the strict device capability matrix:
 * 
 * CASE A: Fingerprint hardware supported AND enrolled:
 *         -> FINGERPRINT / BIOMETRIC ONLY. No PIN fallback allowed.
 * 
 * CASE B: Fingerprint hardware supported BUT not enrolled:
 *         -> BLOCKED. Prompts user to enroll fingerprint in system settings.
 *            No PIN fallback allowed.
 * 
 * CASE C: Fingerprint hardware genuinely unsupported:
 *         -> SMART MESS 4-DIGIT DEVICE PIN.
 * 
 * CASE D: Biometric failure / temporary lockout / cancel:
 *         -> Never silently downgrade to PIN.
 */

import { Alert, Platform } from 'react-native';
import { checkBiometricAvailability } from './biometricAuth';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  isDevicePinEnrolled,
  verifyDevicePin,
  getPinLockoutRemaining,
} from './devicePinService';

export type DeviceCapability =
  | 'biometric_ready'        // CASE A
  | 'biometric_not_enrolled' // CASE B
  | 'non_biometric';         // CASE C

export interface SensitiveAuthResult {
  success: boolean;
  method: 'biometric' | 'pin';
  cancelled?: boolean;
  error?: string;
  pinRequired?: boolean;
}

export interface SensitiveAuthOptions {
  accountIdentifier?: string;
  promptTitle?: string;
  // Callback when device is non-biometric and requires PIN modal interaction
  requestPinEntry?: () => Promise<string | null>;
  // Callback when device is non-biometric and needs initial PIN setup
  requestPinEnrollment?: () => Promise<{ pin: string; confirmPin: string } | null>;
}

/**
 * Determine exact hardware & biometric capability of the current device
 */
export const checkDeviceCapability = async (): Promise<DeviceCapability> => {
  if (Platform.OS === 'web') {
    return 'non_biometric';
  }

  try {
    const status = await checkBiometricAvailability();
    if (status.hasHardware && status.supportsFingerprint) {
      if (status.isEnrolled) {
        return 'biometric_ready'; // CASE A
      } else {
        return 'biometric_not_enrolled'; // CASE B
      }
    }
    return 'non_biometric'; // CASE C
  } catch {
    return 'non_biometric';
  }
};

/**
 * Single centralized security gateway for all sensitive actions
 * (One-Tap Login, Forgot Password, Change Password, Create Account, Reserve, Cancel, Offline actions)
 */
export const authenticateForSensitiveAction = async (
  actionName: string,
  options: SensitiveAuthOptions = {}
): Promise<SensitiveAuthResult> => {
  const capability = await checkDeviceCapability();

  // CASE A: Biometric hardware supported and enrolled -> Fingerprint ONLY
  if (capability === 'biometric_ready') {
    try {
      const prompt = options.promptTitle || `Authorize ${actionName}`;
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: prompt,
        cancelLabel: 'Cancel',
        disableDeviceFallback: true, // Crucial: Disallow system device PIN fallback
      });

      if (result.success) {
        return { success: true, method: 'biometric' };
      }

      // CASE D: Biometric cancelled or failed -> DO NOT downgrade to PIN
      return {
        success: false,
        method: 'biometric',
        cancelled: result.error === 'user_cancel' || result.error === 'system_cancel',
        error: result.error || 'Biometric authentication was not completed.'
      };
    } catch (e: any) {
      return {
        success: false,
        method: 'biometric',
        error: e.message || 'Biometric authentication error.'
      };
    }
  }

  // CASE B: Biometric hardware supported BUT no fingerprint enrolled -> BLOCKED
  if (capability === 'biometric_not_enrolled') {
    Alert.alert(
      'Fingerprint Required',
      'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
    );
    return {
      success: false,
      method: 'biometric',
      error: 'Fingerprint authentication is required on this device. Please enroll a fingerprint in your phone settings and try again.'
    };
  }

  // CASE C: Biometric hardware genuinely unsupported -> SMART MESS 4-DIGIT PIN
  const identifier = options.accountIdentifier || 'global';
  const remainingLock = await getPinLockoutRemaining(identifier);
  if (remainingLock > 0) {
    Alert.alert(
      'PIN Locked',
      `Device PIN is temporarily locked due to repeated failed attempts. Please wait ${remainingLock} seconds.`
    );
    return {
      success: false,
      method: 'pin',
      error: `Device PIN locked for ${remainingLock}s.`
    };
  }

  // If a PIN entry callback is provided (e.g. from UI modal), request it
  if (options.requestPinEntry) {
    const enteredPin = await options.requestPinEntry();
    if (!enteredPin) {
      return { success: false, method: 'pin', cancelled: true };
    }

    const verifyResult = await verifyDevicePin(enteredPin, identifier);
    if (verifyResult.success) {
      return { success: true, method: 'pin' };
    } else {
      Alert.alert('Authentication Failed', verifyResult.error || 'Incorrect PIN.');
      return { success: false, method: 'pin', error: verifyResult.error };
    }
  }

  // Otherwise notify the caller that PIN entry is required
  const enrolled = await isDevicePinEnrolled(identifier);
  return {
    success: false,
    method: 'pin',
    pinRequired: true,
    error: enrolled ? 'PIN_ENTRY_REQUIRED' : 'PIN_SETUP_REQUIRED'
  };
};
