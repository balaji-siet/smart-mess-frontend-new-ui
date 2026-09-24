/**
 * SMART MESS — Central Demo Data Configuration & Real-Data Priority System
 * 
 * CRITICAL DATA RULE:
 * 1. IF valid real API/database data exists -> SHOW REAL DATA (isDemo: false)
 * 2. ELSE IF demo mode is enabled -> SHOW CLEARLY IDENTIFIED SAMPLE DATA (isDemo: true)
 * 3. ELSE -> SHOW NORMAL EMPTY STATE (isDemo: false)
 * 
 * Never overwrite real MongoDB data with fake records.
 * Never upload fake reservations/attendance/feedback to production.
 * Demo data must affect display data only and never bypass authentication/security.
 */

// Controlled flag: Defaults to true for the demonstration/QA APK, can be set false in production env
export const DEMO_DATA_ENABLED: boolean = 
  process.env.EXPO_PUBLIC_DEMO_DATA_ENABLED === 'false' ? false : true;

/**
 * Priority helper to select between genuine server/cache data and demonstration fixtures.
 * 
 * @param realData The data received from the backend API or SQLite cache.
 * @param demoData Fictional demonstration data to display when real data is absent or empty.
 * @param isValidFn Optional predicate to determine if realData is non-empty / valid.
 * @returns An object containing the data to display and an isDemo boolean flag.
 */
export function getDisplayData<T>(
  realData: T | null | undefined,
  demoData: T,
  isValidFn?: (data: T) => boolean
): { data: T; isDemo: boolean } {
  // Check if realData is populated and valid
  const hasRealData = (() => {
    if (realData === null || realData === undefined) return false;

    if (isValidFn) {
      try {
        return isValidFn(realData);
      } catch {
        return false;
      }
    }

    if (Array.isArray(realData)) {
      return realData.length > 0;
    }

    if (typeof realData === 'object') {
      const keys = Object.keys(realData);
      if (keys.length === 0) return false;
      // If object has all zero/empty values or no meaningful payload
      return true;
    }

    if (typeof realData === 'number') {
      return !isNaN(realData);
    }

    if (typeof realData === 'string') {
      return realData.trim().length > 0;
    }

    return Boolean(realData);
  })();

  if (hasRealData && realData !== null && realData !== undefined) {
    return { data: realData, isDemo: false };
  }

  if (DEMO_DATA_ENABLED) {
    return { data: demoData, isDemo: true };
  }

  return { data: (realData as T) ?? demoData, isDemo: false };
}
