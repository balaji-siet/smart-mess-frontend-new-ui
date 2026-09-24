import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_KEYS = new Set(['auth_session', 'auth_token', 'auth_user']);

const hasSessionStorage = (): boolean =>
  Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';

export const authSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if (hasSessionStorage() && AUTH_KEYS.has(key)) {
      return window.sessionStorage.getItem(key);
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (hasSessionStorage() && AUTH_KEYS.has(key)) {
      window.sessionStorage.setItem(key, value);
      return;
    }
    await AsyncStorage.setItem(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (hasSessionStorage() && AUTH_KEYS.has(key)) {
      window.sessionStorage.removeItem(key);
      return;
    }
    await AsyncStorage.removeItem(key);
  },

  async multiSet(pairs: [string, string][]): Promise<void> {
    if (hasSessionStorage()) {
      const asyncPairs: [string, string][] = [];
      for (const [key, value] of pairs) {
        if (AUTH_KEYS.has(key)) {
          window.sessionStorage.setItem(key, value);
        } else {
          asyncPairs.push([key, value]);
        }
      }
      if (asyncPairs.length > 0) await AsyncStorage.multiSet(asyncPairs);
      return;
    }
    await AsyncStorage.multiSet(pairs);
  },

  async multiRemove(keys: string[]): Promise<void> {
    if (hasSessionStorage()) {
      const asyncKeys: string[] = [];
      for (const key of keys) {
        if (AUTH_KEYS.has(key)) {
          window.sessionStorage.removeItem(key);
        } else {
          asyncKeys.push(key);
        }
      }
      if (asyncKeys.length > 0) await AsyncStorage.multiRemove(asyncKeys);
      return;
    }
    await AsyncStorage.multiRemove(keys);
  },
};
