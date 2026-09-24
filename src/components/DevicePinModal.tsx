import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  Platform,
} from 'react-native';
import AnimatedCard from './AnimatedCard';
import {
  verifyDevicePin,
  enrollDevicePin,
  isDevicePinEnrolled,
  getPinLockoutRemaining,
  validatePinFormat,
} from '../services/devicePinService';

interface Props {
  visible: boolean;
  actionTitle?: string;
  accountIdentifier?: string;
  onSuccess: () => void;
  onClose: () => void;
}

const DevicePinModal: React.FC<Props> = ({
  visible,
  actionTitle = 'Authorize Action',
  accountIdentifier = 'global',
  onSuccess,
  onClose,
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isEnrollment, setIsEnrollment] = useState(false);
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [errorMessage, setErrorMessage] = useState('');
  const [lockoutSec, setLockoutSec] = useState(0);

  useEffect(() => {
    if (visible) {
      setPin('');
      setConfirmPin('');
      setErrorMessage('');
      setStep('enter');

      // Check enrollment & lockout state
      (async () => {
        const enrolled = await isDevicePinEnrolled(accountIdentifier);
        setIsEnrollment(!enrolled);

        const remaining = await getPinLockoutRemaining(accountIdentifier);
        setLockoutSec(remaining);
      })();
    }
  }, [visible, accountIdentifier]);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutSec <= 0) return;
    const interval = setInterval(() => {
      setLockoutSec(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setErrorMessage('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSec]);

  const handleDigitPress = (digit: string) => {
    if (lockoutSec > 0) return;
    if (errorMessage) setErrorMessage('');

    if (isEnrollment) {
      if (step === 'enter') {
        if (pin.length < 4) {
          const next = pin + digit;
          setPin(next);
          if (next.length === 4) {
            const validation = validatePinFormat(next);
            if (!validation.valid) {
              setErrorMessage(validation.error || 'Invalid PIN.');
              setPin('');
              return;
            }
            setTimeout(() => {
              setStep('confirm');
            }, 250);
          }
        }
      } else {
        if (confirmPin.length < 4) {
          const next = confirmPin + digit;
          setConfirmPin(next);
          if (next.length === 4) {
            handleEnrollSubmit(pin, next);
          }
        }
      }
    } else {
      if (pin.length < 4) {
        const next = pin + digit;
        setPin(next);
        if (next.length === 4) {
          handleVerifySubmit(next);
        }
      }
    }
  };

  const handleBackspace = () => {
    if (lockoutSec > 0) return;
    if (isEnrollment && step === 'confirm') {
      if (confirmPin.length > 0) {
        setConfirmPin(confirmPin.slice(0, -1));
      } else {
        setStep('enter');
        setPin('');
      }
    } else {
      setPin(pin.slice(0, -1));
    }
  };

  const handleVerifySubmit = async (enteredPin: string) => {
    const result = await verifyDevicePin(enteredPin, accountIdentifier);
    if (result.success) {
      onSuccess();
      onClose();
    } else {
      setPin('');
      if (result.locked && result.remainingSeconds) {
        setLockoutSec(result.remainingSeconds);
      }
      setErrorMessage(result.error || 'Incorrect PIN.');
    }
  };

  const handleEnrollSubmit = async (firstPin: string, secondPin: string) => {
    const result = await enrollDevicePin(firstPin, secondPin, accountIdentifier);
    if (result.success) {
      onSuccess();
      onClose();
    } else {
      setPin('');
      setConfirmPin('');
      setStep('enter');
      setErrorMessage(result.error || 'Failed to enroll PIN.');
    }
  };

  const currentDisplayPin = isEnrollment && step === 'confirm' ? confirmPin : pin;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <AnimatedCard style={styles.card}>
          <Text style={styles.title}>
            {isEnrollment
              ? step === 'enter'
                ? 'Create SMART MESS PIN'
                : 'Confirm SMART MESS PIN'
              : 'Enter SMART MESS PIN'}
          </Text>
          <Text style={styles.subtitle}>
            {isEnrollment
              ? step === 'enter'
                ? 'Create a 4-digit device security PIN'
                : 'Re-enter your 4-digit PIN to confirm'
              : actionTitle}
          </Text>

          {/* Dots Display */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map(index => {
              const isFilled = index < currentDisplayPin.length;
              return (
                <View
                  key={index}
                  style={[styles.dot, isFilled && styles.dotFilled]}
                />
              );
            })}
          </View>

          {/* Error / Lockout Display */}
          {lockoutSec > 0 ? (
            <Text style={styles.lockoutText}>
              Locked for {lockoutSec}s due to repeated failed attempts.
            </Text>
          ) : errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}

          {/* Numeric Keypad */}
          <View style={styles.keypad}>
            {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '⌫']].map(
              (row, rIdx) => (
                <View key={rIdx} style={styles.keypadRow}>
                  {row.map((item, cIdx) => {
                    if (item === '') {
                      return <View key={cIdx} style={styles.keyEmpty} />;
                    }
                    if (item === '⌫') {
                      return (
                        <TouchableOpacity
                          key={cIdx}
                          style={styles.keyButton}
                          onPress={handleBackspace}
                          disabled={lockoutSec > 0}
                        >
                          <Text style={styles.keyText}>⌫</Text>
                        </TouchableOpacity>
                      );
                    }
                    return (
                      <TouchableOpacity
                        key={cIdx}
                        style={styles.keyButton}
                        onPress={() => handleDigitPress(item)}
                        disabled={lockoutSec > 0}
                      >
                        <Text style={styles.keyText}>{item}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )
            )}
          </View>

          {/* Cancel Button */}
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </AnimatedCard>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1a202c',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(237, 249, 107, 0.3)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#edf96b',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 20,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
    justifyContent: 'center',
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#edf96b',
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: '#edf96b',
  },
  errorText: {
    color: '#f87171',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  lockoutText: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  keypad: {
    width: '100%',
    marginBottom: 16,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  keyButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  keyEmpty: {
    width: 64,
    height: 64,
  },
  keyText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  cancelBtnText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default DevicePinModal;
