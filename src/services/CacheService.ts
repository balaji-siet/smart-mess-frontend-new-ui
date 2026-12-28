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
   * Store data only if its monotonic version/updatedAt is >= what is currently cached.
   */
  async setIfNewer<T extends { version?: number; settingsVersion?: number; updatedAt?: string }>(
    key: string,
    data: T,
    ttlMs: number = DEFAULT_TTL_MS,
  ): Promise<boolean> {
    try {
      const existing = await this.get<T>(key);
      if (existing && !isPayloadNewer(data, existing)) {
        return false;
      }
      await this.set(key, data, ttlMs);
      return true;
    } catch {
      return false;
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

/**
 * Monotonic version / updatedAt comparison guard.
 * Returns true if `incoming` is equal to or newer than `current`.
 */
export function isPayloadNewer(
  incoming: { version?: number; settingsVersion?: number; updatedAt?: string } | null | undefined,
  current: { version?: number; settingsVersion?: number; updatedAt?: string } | null | undefined,
): boolean {
  if (!incoming) return false;
  if (!current) return true;
  const inVer = typeof incoming.settingsVersion === 'number' ? incoming.settingsVersion : incoming.version;
  const curVer = typeof current.settingsVersion === 'number' ? current.settingsVersion : current.version;
  if (typeof inVer === 'number' && typeof curVer === 'number') {
    if (inVer !== curVer) return inVer > curVer;
  }
  const inTs = incoming.updatedAt ? Date.parse(incoming.updatedAt) : NaN;
  const curTs = current.updatedAt ? Date.parse(current.updatedAt) : NaN;
  if (!Number.isNaN(inTs) && !Number.isNaN(curTs)) {
    return inTs >= curTs;
  }
  return true;
}

// Well-known cache keys
export const CACHE_KEYS = {
  DASHBOARD: 'dashboard',
  NOTIFICATIONS: 'notifications',
  HISTORY: 'history',
  MENU: 'menu',
  FORECAST: 'forecast',
  MEAL_SETTINGS: 'meal_settings',
} as const;

export default CacheService;
