import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = 'smartmess_cache_';
const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

/**
 * Lightweight AsyncStorage-backed cache with TTL expiration.
 * Used to provide instant local-first UI rendering before background API refresh.
 */
const CacheService = {
  /**
   * Store data with an optional TTL (defaults to 30 minutes).
   */
  async set<T>(key: string, data: T, ttlMs: number = DEFAULT_TTL_MS): Promise<void> {
    try {
      const entry: CacheEntry<T> = {
        data,
        timestamp: Date.now(),
        ttlMs,
      };
      await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    } catch (e) {
      console.warn('[CacheService] Failed to write cache:', key, e);
    }
  },

  /**
   * Retrieve cached data. Returns null if missing or expired.
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;

      const entry: CacheEntry<T> = JSON.parse(raw);
      const age = Date.now() - entry.timestamp;

      if (age > entry.ttlMs) {
        // Expired — remove and return null
        await AsyncStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }

      return entry.data;
    } catch (e) {
      console.warn('[CacheService] Failed to read cache:', key, e);
      return null;
    }
  },

  /**
   * Remove a specific cache entry.
   */
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(CACHE_PREFIX + key);
    } catch (e) {
      console.warn('[CacheService] Failed to remove cache:', key, e);
    }
  },

  /**
   * Clear all cache entries (used on logout).
   */
  async clearAll(): Promise<void> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter(k => k.startsWith(CACHE_PREFIX));
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
      console.log(`[CacheService] Cleared ${cacheKeys.length} cache entries`);
    } catch (e) {
      console.warn('[CacheService] Failed to clear cache:', e);
    }
  },
};

// Well-known cache keys
export const CACHE_KEYS = {
  DASHBOARD: 'dashboard',
  NOTIFICATIONS: 'notifications',
  HISTORY: 'history',
  MENU: 'menu',
  FORECAST: 'forecast',
} as const;

export default CacheService;
