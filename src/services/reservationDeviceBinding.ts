import axios from 'axios';
import { Alert } from 'react-native';
import { checkBiometricAvailability, authenticateWithBiometric } from './biometricAuth';
import {
  getReservationDeviceToken,
  saveReservationDeviceToken,
} from './secureCredentialStorage';

export const DEVICE_TOKEN_HEADER = 'X-SmartMess-Device-Token';
export const MEAL_PASSWORD_HEADER = 'X-SmartMess-Meal-Password';

export type ReservationAuthMode = 'fingerprint' | 'password' | 'blocked';

export interface ReservationAuthRequirement {
  mode: ReservationAuthMode;
  message?: string;
}

export const getDeviceTokenHeader = async (studentId?: string | number | null): Promise<Record<string, string>> => {
  const token = await getReservationDeviceToken(studentId);
  return token ? { [DEVICE_TOKEN_HEADER]: token } : {};
};

export const ensureReservationDeviceToken = async (
  apiUrl: string,
  studentId?: string | number | null
): Promise<string> => {
  const existingToken = await getReservationDeviceToken(studentId);
  if (existingToken) return existingToken;

  const response = await axios.post(`${apiUrl}/reservation-device/enroll`);
  const token = response.data?.deviceToken;
  if (!token || typeof token !== 'string') {
    throw new Error('Reservation device enrollment did not return a valid token.');
  }
  await saveReservationDeviceToken(studentId, token);
  return token;
};

export const getReservationAuthRequirement = async (): Promise<ReservationAuthRequirement> => {
  const status = await checkBiometricAvailability();
  if (!status.hasHardware) {
    return { mode: 'password' };
  }
  if (!status.isEnrolled) {
    return {
      mode: 'blocked',
      message: 'Fingerprint is supported on this phone. Please add your fingerprint in phone settings before using meal reservations.',
    };
  }
  if (!status.supportsFingerprint) {
    return {
      mode: 'blocked',
      message: status.reason || 'Supported biometric authentication type was not found.',
    };
  }
  return { mode: 'fingerprint' };
};
export const verifyFingerprintForReservation = async (action: 'reserve' | 'cancel'): Promise<boolean> => {
  const status = await checkBiometricAvailability();
  if (!status.available) {
    Alert.alert('Fingerprint Required', status.reason || 'Fingerprint is not configured on this device.');
    return false;
  }

  const promptMessage = action === 'reserve'
    ? 'Verify your fingerprint to reserve this meal.'
    : 'Verify your fingerprint to cancel this reservation.';
  const ok = await authenticateWithBiometric(promptMessage, true);

  if (!ok) {
    Alert.alert('Fingerprint Required', 'Fingerprint verification was cancelled or failed.');
    return false;
  }

  return true;
};

export const getReservationBindingErrorMessage = (error: any): string => {
  const code = error?.response?.data?.code;
  if (code === 'DEVICE_BINDING_REQUIRED') {
    return 'Fingerprint reservation must be enabled on this device before meal changes.';
  }
  if (code === 'DEVICE_BINDING_INVALID' || code === 'DEVICE_BINDING_RESET_REQUIRED') {
    return 'This account is registered to another device. Contact the mess supervisor to reset your reservation device.';
  }
  if (code === 'DEVICE_ALREADY_BOUND') {
    return 'This account is already registered to another device. Contact the mess supervisor to reset your reservation device.';
  }
  return error?.response?.data?.error || error?.message || 'Reservation security check failed.';
};
