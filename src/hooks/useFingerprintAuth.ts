/**
 * SRI SHAKTHI SMART MESS — CENTRALIZED FINGERPRINT AUTH HOOK
 * 
 * Single source of truth for fingerprint authentication state.
 * Eliminates scattered biometric checks across screens.
 * 
 * Returns visibility flags, status text, authenticate/refresh functions,
 * and guards against duplicate prompts, stale state, and UI flicker.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import {
  checkBiometricAvailability,
  authenticateWithBiometricDetailed,
  BiometricAuthResult,
  BiometricStatus,
} from '../services/biometricAuth';
import {
  isFingerprintEnabled as checkFingerprintEnabled,
  setFingerprintEnabled as storeFingerprintEnabled,
  getRememberedAccountForRole,
  RememberedRole,
} from '../services/secureCredentialStorage';
import { networkService } from '../services/networkService';

// ─── State Definitions ───────────────────────────────────────────────

export type FingerprintState =
  | 'CHECKING'
  | 'AVAILABLE_ENABLED'
  | 'AVAILABLE_DISABLED'
  | 'NOT_ENROLLED'
  | 'HARDWARE_UNAVAILABLE'
  | 'NOT_SUPPORTED'
  | 'AUTHENTICATING'
  | 'AUTH_SUCCESS'
  | 'AUTH_FAILED'
  | 'USER_CANCELLED'
  | 'SYSTEM_CANCELLED'
  | 'LOCKED_OUT'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'NO_SAVED_ACCOUNT'
  | 'OFFLINE'
  | 'ERROR';

export interface UseFingerprintAuthReturn {
  /** Current fingerprint state */
  state: FingerprintState;
  /** True while initial capability check is running */
  isChecking: boolean;
  /** Device has biometric hardware and a supported type */
  isSupported: boolean;
  /** User has enrolled at least one biometric credential on the device */
  isEnrolled: boolean;
  /** User has enabled fingerprint login for this role in SMART MESS */
  isEnabled: boolean;
  /** All conditions met for authentication to proceed */
  canAuthenticate: boolean;
  /** Show the fingerprint quick-login button on Login screen */
  shouldShowLoginFingerprint: boolean;
  /** Show the fingerprint settings row (even if disabled/unsupported) */
  shouldShowSettingsFingerprint: boolean;
  /** User-facing status description */
  statusText: string;
  /** Launch biometric authentication. Returns true on success. */
  authenticate: () => Promise<boolean>;
  /** Re-check all fingerprint conditions (hardware, enrollment, settings, account) */
  refresh: () => Promise<void>;
  /** Update the fingerprint-enabled flag for the current role */
  setEnabled: (enabled: boolean) => Promise<void>;
}

// ─── Status Text Map ─────────────────────────────────────────────────

const STATUS_TEXT: Record<FingerprintState, string> = {
  CHECKING: 'Checking fingerprint availability...',
  AVAILABLE_ENABLED: 'Fingerprint Login: On',
  AVAILABLE_DISABLED: 'Fingerprint Login: Off',
  NOT_ENROLLED: 'Fingerprint is not set up on this device.',
  HARDWARE_UNAVAILABLE: 'Fingerprint temporarily unavailable.',
  NOT_SUPPORTED: 'Fingerprint authentication is not supported on this device.',
  AUTHENTICATING: 'Authenticating...',
  AUTH_SUCCESS: 'Fingerprint verified.',
  AUTH_FAILED: 'Fingerprint not recognized. Try again.',
  USER_CANCELLED: 'Fingerprint Login: On',
  SYSTEM_CANCELLED: 'Fingerprint Login: On',
  LOCKED_OUT: 'Fingerprint temporarily locked. Use your password.',
  TEMPORARILY_UNAVAILABLE: 'Fingerprint temporarily unavailable.',
  NO_SAVED_ACCOUNT: 'Sign in and enable Remember Account before using fingerprint login.',
  OFFLINE: 'Internet connection is required to sign in.',
  ERROR: 'Fingerprint authentication is currently unavailable. Please use your password.',
};

// ─── Hook ────────────────────────────────────────────────────────────

export function useFingerprintAuth(role: RememberedRole): UseFingerprintAuthReturn {
  const [state, setState] = useState<FingerprintState>('CHECKING');
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [fpEnabled, setFpEnabled] = useState(false);
  const [hasAccount, setHasAccount] = useState(false);

  const isAuthenticatingRef = useRef(false);
  const mountedRef = useRef(true);

  // Derived booleans
  const isChecking = state === 'CHECKING';
  const isSupported = Boolean(bioStatus?.hasHardware && bioStatus?.supportsFingerprint);
  const isEnrolled = Boolean(bioStatus?.isEnrolled);
  const isEnabled = fpEnabled;
  const isOnline = networkService.isBackendReachable();

  const canAuthenticate =
    isSupported && isEnrolled && isEnabled && hasAccount && isOnline &&
    state !== 'AUTHENTICATING' && state !== 'LOCKED_OUT';

  const shouldShowLoginFingerprint =
    isSupported && isEnrolled && isEnabled && hasAccount &&
    state !== 'CHECKING' && state !== 'LOCKED_OUT';

  // Always show in settings so user understands why it's unavailable
  const shouldShowSettingsFingerprint = Platform.OS !== 'web';

  // ─── Refresh ─────────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    if (!mountedRef.current) return;
    setState('CHECKING');

    try {
      const [status, fpFlag, account] = await Promise.all([
        checkBiometricAvailability(),
        checkFingerprintEnabled(role),
        getRememberedAccountForRole(role),
      ]);

      if (!mountedRef.current) return;

      setBioStatus(status);
      setFpEnabled(fpFlag);
      setHasAccount(Boolean(account));

      // Determine state from conditions
      if (!status.hasHardware) {
        setState('NOT_SUPPORTED');
      } else if (!status.supportsFingerprint) {
        setState('NOT_SUPPORTED');
      } else if (!status.isEnrolled) {
        setState('NOT_ENROLLED');
      } else if (!account) {
        setState('NO_SAVED_ACCOUNT');
      } else if (fpFlag) {
        setState('AVAILABLE_ENABLED');
      } else {
        setState('AVAILABLE_DISABLED');
      }
    } catch (e) {
      if (mountedRef.current) {
        setState('ERROR');
      }
    }
  }, [role]);

  // ─── Authenticate ────────────────────────────────────────────────

  const authenticate = useCallback(async (): Promise<boolean> => {
    // Prevent duplicate prompts
    if (isAuthenticatingRef.current) return false;

    // Pre-flight checks
    if (!isOnline) {
      setState('OFFLINE');
      return false;
    }
    if (!isSupported || !isEnrolled) {
      return false;
    }

    isAuthenticatingRef.current = true;
    setState('AUTHENTICATING');

    try {
      const result: BiometricAuthResult = await authenticateWithBiometricDetailed(
        'Sign in to SMART MESS',
        true // disableDeviceFallback — fingerprint only
      );

      if (!mountedRef.current) return false;

      if (result.success) {
        setState('AUTH_SUCCESS');
        return true;
      }

      // Map error codes to states
      switch (result.errorCode) {
        case 'user_cancel':
          setState('USER_CANCELLED');
          // After brief display, return to enabled state
          setTimeout(() => {
            if (mountedRef.current) setState('AVAILABLE_ENABLED');
          }, 300);
          break;
        case 'system_cancel':
          setState('SYSTEM_CANCELLED');
          setTimeout(() => {
            if (mountedRef.current) setState('AVAILABLE_ENABLED');
          }, 300);
          break;
        case 'lockout':
          setState('LOCKED_OUT');
          break;
        case 'not_enrolled':
          setState('NOT_ENROLLED');
          break;
        case 'not_available':
          setState('TEMPORARILY_UNAVAILABLE');
          break;
        default:
          setState('AUTH_FAILED');
          // Return to normal after showing error
          setTimeout(() => {
            if (mountedRef.current) setState('AVAILABLE_ENABLED');
          }, 2000);
          break;
      }
      return false;
    } catch (e) {
      if (mountedRef.current) setState('ERROR');
      return false;
    } finally {
      isAuthenticatingRef.current = false;
    }
  }, [isSupported, isEnrolled, isOnline]);

  // ─── Set Enabled ─────────────────────────────────────────────────

  const setEnabled = useCallback(async (enabled: boolean) => {
    await storeFingerprintEnabled(role, enabled);
    setFpEnabled(enabled);
    if (mountedRef.current) {
      if (enabled && isSupported && isEnrolled && hasAccount) {
        setState('AVAILABLE_ENABLED');
      } else if (!enabled && isSupported && isEnrolled) {
        setState('AVAILABLE_DISABLED');
      }
    }
  }, [role, isSupported, isEnrolled, hasAccount]);

  // ─── Lifecycle ───────────────────────────────────────────────────

  useEffect(() => {
    mountedRef.current = true;
    refresh();
    return () => { mountedRef.current = false; };
  }, [role, refresh]);

  // Refresh on app returning from background
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active' && mountedRef.current) {
        refresh();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [refresh]);

  // ─── Return ──────────────────────────────────────────────────────

  return {
    state,
    isChecking,
    isSupported,
    isEnrolled,
    isEnabled,
    canAuthenticate,
    shouldShowLoginFingerprint,
    shouldShowSettingsFingerprint,
    statusText: STATUS_TEXT[state] || STATUS_TEXT.ERROR,
    authenticate,
    refresh,
    setEnabled,
  };
}
