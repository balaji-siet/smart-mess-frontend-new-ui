import * as LocalAuthentication from 'expo-local-authentication';

export interface BiometricStatus {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportsFingerprint: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  available: boolean;
  reason?: string;
}

export const checkBiometricAvailability = async (): Promise<BiometricStatus> => {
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

export const authenticateWithBiometric = async (): Promise<boolean> => {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Login to SMART MESS',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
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
