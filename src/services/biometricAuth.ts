/**
 * SRI SHAKTHI SMART MESS — ENHANCED BIOMETRIC AUTHENTICATION SERVICE
 * 
 * Provides hardware/enrollment checks via expo-local-authentication
 * and a richer authentication result with error code classification.
 * 
 * v9.2.0: Added BiometricAuthResult with granular error codes for
 * fingerprint visibility state management.
 */

import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export interface BiometricStatus {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportsFingerprint: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  available: boolean;
  reason?: string;
}

export type BiometricErrorCode =
  | 'user_cancel'
  | 'system_cancel'
  | 'lockout'
  | 'not_enrolled'
  | 'not_available'
  | 'unknown';

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  errorCode?: BiometricErrorCode;
}

export const checkBiometricAvailability = async (): Promise<BiometricStatus> => {
  if (Platform.OS === 'web') {
    return {
      hasHardware: false,
      isEnrolled: false,
      supportsFingerprint: false,
      supportedTypes: [],
      available: false,
      reason: 'Browser fingerprint login requires a passkey/WebAuthn backend flow and is not enabled yet.',
    };
  }

  try {
    const [hasHardware, isEnrolled, supportedTypes] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    const supportsFingerprint =
      supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT) ||
      supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ||
      supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS);

    let reason: string | undefined;
    if (!hasHardware) reason = 'Biometric hardware is unavailable on this device.';
    else if (!isEnrolled) reason = 'No biometric credential is enrolled on this device.';
    else if (!supportsFingerprint) reason = 'Supported biometric authentication type was not found.';

    return {
      hasHardware,
      isEnrolled,
      supportsFingerprint,
      supportedTypes,
      available: hasHardware && isEnrolled && supportsFingerprint,
      reason,
    };
  } catch (e) {
    return {
      hasHardware: false,
      isEnrolled: false,
      supportsFingerprint: false,
      supportedTypes: [],
      available: false,
      reason: 'Biometric status could not be checked.',
    };
  }
};

/**
 * Classify a LocalAuthentication error string into a BiometricErrorCode.
 */
const classifyError = (error?: string): BiometricErrorCode => {
  if (!error) return 'unknown';
  const e = error.toLowerCase();
  if (e === 'user_cancel' || e.includes('user cancel')) return 'user_cancel';
  if (e === 'system_cancel' || e.includes('system cancel')) return 'system_cancel';
  if (e === 'lockout' || e.includes('lockout') || e.includes('locked out') || e.includes('too many')) return 'lockout';
  if (e.includes('not enrolled') || e.includes('no biometric')) return 'not_enrolled';
  if (e.includes('not available') || e.includes('unavailable')) return 'not_available';
  return 'unknown';
};

/**
 * Rich biometric authentication — returns detailed result with error code.
 * Use this for the fingerprint visibility hook.
 */
export const authenticateWithBiometricDetailed = async (
  promptMessage: string = 'Login to SMART MESS',
  disableDeviceFallback: boolean = false
): Promise<BiometricAuthResult> => {
  if (Platform.OS === 'web') {
    return { success: false, error: 'Web platform does not support biometric authentication.', errorCode: 'not_available' };
  }

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      disableDeviceFallback,
    });

    if (result.success) {
      return { success: true };
    }

    const errorCode = classifyError(result.error);
    return {
      success: false,
      error: result.error || 'Biometric authentication was not completed.',
      errorCode,
    };
  } catch (e: any) {
    const msg = e?.message || 'Biometric authentication error.';
    return {
      success: false,
      error: msg,
      errorCode: classifyError(msg),
    };
  }
};

/**
 * Simple boolean wrapper — backward compatible with existing callers
 * (deviceSecurityService.ts, reservationDeviceBinding.ts, LoginScreen.tsx saved login).
 */
export const authenticateWithBiometric = async (promptMessage: string = 'Login to SMART MESS', disableDeviceFallback: boolean = false): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return false;
  }

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      disableDeviceFallback,
    });
    return result.success === true;
  } catch (e) {
    return false;
  }
};

export const getBiometricStatus = checkBiometricAvailability;
export const hasBiometricHardware = async (): Promise<boolean> => (await checkBiometricAvailability()).hasHardware;
export const isBiometricEnrolled = async (): Promise<boolean> => (await checkBiometricAvailability()).isEnrolled;
export const isFingerprintSupported = async (): Promise<boolean> => (await checkBiometricAvailability()).supportsFingerprint;
