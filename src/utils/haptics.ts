import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Safe, subtle haptic feedback utility for SMART MESS.
 * Protects against unsupported platforms and errors.
 */
export const safeHaptics = {
  /** Light selection feedback for tabs, toggles, selectors */
  selection: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore unsupported devices
    }
  },

  /** Light impact for button presses, card taps */
  impactLight: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore unsupported devices
    }
  },

  /** Medium impact for supervisor actions or prominent primary CTAs */
  impactMedium: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Ignore unsupported devices
    }
  },

  /** Success notification for confirmed reservation, successful sync */
  notificationSuccess: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Ignore unsupported devices
    }
  },

  /** Warning notification for cancellation or caution */
  notificationWarning: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Ignore unsupported devices
    }
  },

  /** Error notification for genuine validation failure or network failure */
  notificationError: async () => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch {
      // Ignore unsupported devices
    }
  },
};

export default safeHaptics;
