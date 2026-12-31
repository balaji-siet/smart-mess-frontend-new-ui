import React, { createContext, useState, useEffect, useContext } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import './mockApi';
import { normalizeRole, isSupervisor, isStudent, UserRole } from '../utils/roleUtils';
import {
  setAuthJwt,
  getAuthJwt,
  clearAuthJwt,
} from '../services/secureCredentialStorage';
import {
  getApiUrl,
  auditAndSanitizeSavedApiUrl,
  CANONICAL_RENDER_API_URL,
  isQaBuild,
  isValidBuildIdentity,
  getApplicationId,
  setCachedAuthToken,
  isApprovedRenderDestination,
  resolveEffectiveAxiosUrl,
  dedupedGet,
} from '../services/ApiService';
import CacheService, { CACHE_KEYS } from '../services/CacheService';

// Re-export getApiUrl for screens that import it from AuthContext
export { getApiUrl } from '../services/ApiService';

axios.defaults.timeout = 20000;
axios.defaults.headers.common['Bypass-Tunnel-Reminder'] = 'true';

// Global Request & Response logging interceptors
axios.interceptors.request.use(
  (config) => {
    // Identity check: fail-closed if running under unknown package identity
    const appId = getApplicationId();
    if (!isValidBuildIdentity(appId)) {
      const err = new Error(`Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`);
      console.error('[API AUTH BLOCKED]', err.message);
      return Promise.reject(err);
    }
    // Destination check: fail-closed if effective outbound destination is unauthorized
    const effectiveUrl = resolveEffectiveAxiosUrl(config);
    if (!isApprovedRenderDestination(effectiveUrl)) {
      if (config.headers && config.headers['Authorization']) {
        delete config.headers['Authorization'];
      }
      const destErr = new Error(
        `[SECURITY BLOCKED] Destination is unauthorized: '${effectiveUrl}' (url='${config.url}', baseURL='${config.baseURL}'). Network calls are restricted to '${CANONICAL_RENDER_API_URL}'.`
      );
      console.error('[API AUTH BLOCKED]', destErr.message);
      return Promise.reject(destErr);
    }
    console.log(`[API REQUEST] ${config.method?.toUpperCase()} ${effectiveUrl}`);
    return config;
  },
  (error) => {
    console.error('[API REQUEST ERROR]', error);
    return Promise.reject(error);
  }
);

axios.interceptors.response.use(
  (response) => {
    console.log(`[API RESPONSE] Status ${response.status} from ${response.config.url}`);
    return response;
  },
  (error) => {
    const errorDetails = {
      message: error.message,
      status: error.response?.status || 'NO_RESPONSE',
      url: error.config?.url || 'UNKNOWN_URL',
      data: error.response?.data || null
    };
    console.error('[API ERROR DETAILS]', JSON.stringify(errorDetails, null, 2));
    return Promise.reject(error);
  }
);

// Safe helper to decode JWT payload without external dependencies
const parseJwtPayload = (token: string): any => {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    const decoded = atob(base64);
    return JSON.parse(decoded);
  } catch (e) {
    return null;
  }
};

const resolveValidRole = (serverRole?: any, jwtRole?: any): UserRole | null => {
  const normServer = normalizeRole(serverRole);
  if (normServer !== 'unknown') return normServer;
  const normJwt = normalizeRole(jwtRole);
  if (normJwt !== 'unknown') return normJwt;
  return null;
};

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  roll_number?: string;
  room_number?: string;
  block?: string;
  department?: string;
  points?: number;
}

export const VALID_SUPERVISOR_ROUTES = new Set<string>([
  'SupervisorDashboard',
  'FeedbackReview',
  'MenuManagement',
  'StudentManagement',
  'AttendanceReports',
  'WasteAnalytics',
  'NfcAttendanceDashboard',
  'NonAttendingStudents',
  'ReservationSchedule',
  'Diagnostics',
]);

const SUPERVISOR_LAST_ROUTE_KEY = 'smart_mess_supervisor_last_route';

export interface SavedSupervisorRoute {
  name: string;
  params?: Record<string, any>;
}

interface AuthContextType {
  token: string | null;
  user: User | null;
  role: UserRole;
  isSupervisor: boolean;
  isStudent: boolean;
  login: (rollNumber: string, password: string, role?: string) => Promise<User>;
  register: (name: string, rollNumber: string, dept: string, email: string, pass: string, hostelBlock?: string, mobileNumber?: string, role?: string, authorizationCode?: string) => Promise<void>;
  verifySupervisorCode: (code: string) => Promise<boolean>;
  logout: () => Promise<void>;
  lastSupervisorRoute: SavedSupervisorRoute | null;
  saveSupervisorRoute: (name: string, params?: Record<string, any>) => Promise<void>;
  clearSupervisorRoute: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  apiUrl: string;
  setCustomApiUrl: (url: string) => Promise<void>;
}

/**
 * Environment-specific storage namespace to isolate staging tokens from live Render sessions.
 * Preserves existing staging user data on disk without automatic cross-environment token reuse.
 */
export const getSessionStorageKeys = () => {
  const isQa = isQaBuild();
  const prefix = isQa ? 'qa_render' : 'prod_render';
  return {
    SESSION: `${prefix}_auth_session`,
    TOKEN: `${prefix}_auth_token`,
    USER: `${prefix}_auth_user`,
  };
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [lastSupervisorRoute, setLastSupervisorRoute] = useState<SavedSupervisorRoute | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState<string>(() => {
    try {
      return getApiUrl();
    } catch (e) {
      return '';
    }
  });

  // Audit saved API URLs on startup to remove unapproved overrides
  useEffect(() => {
    const auditStoredApiUrl = async () => {
      try {
        const storedCustom = await AsyncStorage.getItem('custom_api_url');
        const legacyStored = await AsyncStorage.getItem('smart_mess_api_url');
        const keysToRemove: string[] = [];

        if (storedCustom !== null && storedCustom !== CANONICAL_RENDER_API_URL) {
          keysToRemove.push('custom_api_url');
        }
        if (legacyStored !== null && legacyStored !== CANONICAL_RENDER_API_URL) {
          keysToRemove.push('smart_mess_api_url');
        }

        if (keysToRemove.length > 0) {
          await AsyncStorage.multiRemove(keysToRemove);
          console.log(`[AuthContext] Removed non-canonical stored API URL overrides: ${keysToRemove.join(', ')}`);
        }
      } catch (e) {
        console.warn('[AuthContext] Failed to audit saved API URL from storage:', e);
      }
    };

    auditStoredApiUrl();
  }, []);

  const setCustomApiUrl = async (url: string) => {
    try {
      if (url && url.trim()) {
        const sanitized = auditAndSanitizeSavedApiUrl(url);
        if (!sanitized) {
          throw new Error('Invalid endpoint. Both variants are restricted to the official Render HTTPS backend.');
        }
        setApiUrl(sanitized);
        await AsyncStorage.setItem('custom_api_url', sanitized);
      } else {
        const defaultUrl = getApiUrl();
        setApiUrl(defaultUrl);
        await AsyncStorage.multiRemove(['custom_api_url', 'smart_mess_api_url']);
      }
    } catch (e: any) {
      console.error('Failed to update API URL', e);
      throw e;
    }
  };

  // Always require explicit Sign In on cold start / app launch; never auto-restore active session.
  // Also perform one-time seamless migration of any legacy plaintext AsyncStorage JWT into SecureStore.
  // Saved quick-login credentials in secureCredentialStorage remain untouched for LoginScreen.
  useEffect(() => {
    const resetSessionOnLaunch = async () => {
      try {
        if (
          typeof __DEV__ !== 'undefined' &&
          __DEV__ &&
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ) {
          const previewParam = new URLSearchParams(window.location.search).get('preview');
          const path = window.location.pathname.toLowerCase();
          const supervisorPaths = [
            '/supervisor-dashboard',
            '/menu-management',
            '/feedback-review',
            '/reservation-schedule',
            '/nfc-attendance',
            '/non-attending',
            '/attendance-reports',
            '/waste-analytics',
            '/student-management',
          ];
          const studentPaths = ['/home', '/reservation', '/attendance', '/leaderboard', '/complaints'];
          const previewRole =
            previewParam === 'student' || previewParam === 'supervisor'
              ? previewParam
              : supervisorPaths.some((p) => path.startsWith(p))
              ? 'supervisor'
              : studentPaths.some((p) => path.startsWith(p))
              ? 'student'
              : null;
          if (previewRole === 'student' || previewRole === 'supervisor') {
            setToken('dev-preview-token');
            setUser(
              previewRole === 'supervisor'
                ? {
                    id: 'preview-sup-1',
                    name: 'Preview Supervisor',
                    email: 'supervisor@smartmess.dev',
                    role: 'supervisor',
                    roll_number: 'SUP-001',
                    department: 'MESS',
                    points: 0,
                  }
                : {
                    id: 'preview-stu-1',
                    name: 'Preview Student',
                    email: 'student@smartmess.dev',
                    role: 'student',
                    roll_number: '25CY001',
                    department: 'CSE',
                    points: 120,
                  }
            );
            setIsLoading(false);
            return;
          }
        }

        delete axios.defaults.headers.common['Authorization'];
        setToken(null);
        setUser(null);
        setCachedAuthToken(null);

        // One-time upgrade migration: move any legacy AsyncStorage token into SecureStore & strip from AsyncStorage
        const keys = getSessionStorageKeys();
        const [existingJwt, rawSession, legacyToken] = await Promise.all([
          getAuthJwt().catch(() => null),
          AsyncStorage.getItem(keys.SESSION).catch(() => null),
          AsyncStorage.getItem(keys.TOKEN).catch(() => null),
        ]);

        let parsedSession: Record<string, any> | null = null;
        if (rawSession) {
          try {
            parsedSession = JSON.parse(rawSession);
          } catch {
            parsedSession = null;
          }
        }

        const sessionLegacyJwt =
          parsedSession && typeof parsedSession.token === 'string' && parsedSession.token.trim()
            ? parsedSession.token.trim()
            : null;
        const foundLegacyJwt =
          sessionLegacyJwt ||
          (legacyToken && typeof legacyToken === 'string' && legacyToken.trim()
            ? legacyToken.trim()
            : null);

        if (!existingJwt && foundLegacyJwt) {
          await setAuthJwt(foundLegacyJwt);
        }

        if (sessionLegacyJwt && parsedSession) {
          // Strip token property from AsyncStorage session metadata going forward
          const sanitizedSession = { ...parsedSession };
          delete sanitizedSession.token;
          await AsyncStorage.setItem(keys.SESSION, JSON.stringify(sanitizedSession)).catch(() => {});
        }
        if (legacyToken) {
          await AsyncStorage.removeItem(keys.TOKEN).catch(() => {});
        }
      } catch (err) {
        console.error('Error initializing auth state on launch:', err);
      } finally {
        setIsLoading(false);
      }
    };

    resetSessionOnLaunch();
  }, []);

  const login = async (rollNumber: string, password: string, role?: string) => {
    setError(null);
    const appId = getApplicationId();
    if (!isValidBuildIdentity(appId) || !apiUrl) {
      const err = new Error(`Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`);
      setError(err.message);
      throw err;
    }
    console.log("Current API URL (Login):", `${apiUrl}/login`);
    // Clear any stale cached role/session state before issuing the new /login request
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    setCachedAuthToken(null);
    try {
      const payload: Record<string, any> = {
        roll_number: rollNumber.trim(),
        password: password
      };
      if (role && role.trim()) {
        payload.role = role.trim();
      }
      const traceId = `auth-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const response = await axios.post(`${apiUrl}/login`, payload, {
        headers: { 'X-QA-Trace-ID': traceId },
        timeout: 20000
      });

      const { token: receivedToken, user: receivedUser } = response.data;
      
      // Determine canonical role from response or decoded token
      const jwtPayload = parseJwtPayload(receivedToken);
      const canonicalRole = resolveValidRole(receivedUser?.role, jwtPayload?.role);
      if (!canonicalRole) {
        delete axios.defaults.headers.common['Authorization'];
        setToken(null);
        setUser(null);
        setCachedAuthToken(null);
        const errMsg = 'Login rejected: server did not return a valid role.';
        setError(errMsg);
        throw new Error(errMsg);
      }

      if (role && role.trim()) {
        const expectedRole = normalizeRole(role);
        if (expectedRole !== 'unknown' && canonicalRole !== expectedRole) {
          delete axios.defaults.headers.common['Authorization'];
          setToken(null);
          setUser(null);
          setCachedAuthToken(null);
          const errMsg = `Account belongs to ${canonicalRole} portal. Please switch to the ${canonicalRole} tab.`;
          setError(errMsg);
          throw new Error(errMsg);
        }
      }

      const userObject: User = {
        ...receivedUser,
        role: canonicalRole
      };

      // Set state atomically
      if (isSupervisor(canonicalRole)) {
        try {
          const rawRoute = await AsyncStorage.getItem(SUPERVISOR_LAST_ROUTE_KEY);
          if (rawRoute) {
            const parsed = JSON.parse(rawRoute);
            if (parsed?.name && VALID_SUPERVISOR_ROUTES.has(parsed.name)) {
              setLastSupervisorRoute({ name: parsed.name, params: parsed.params });
            } else {
              await AsyncStorage.removeItem(SUPERVISOR_LAST_ROUTE_KEY);
              setLastSupervisorRoute(null);
            }
          }
        } catch {
          setLastSupervisorRoute(null);
        }
      } else {
        setLastSupervisorRoute(null);
        await AsyncStorage.removeItem(SUPERVISOR_LAST_ROUTE_KEY).catch(() => {});
      }

      setToken(receivedToken);
      setUser(userObject);
      setCachedAuthToken(receivedToken);
      delete axios.defaults.headers.common['Authorization'];

      // Non-blocking prefetch of today's reservation & pickup schedule for instant cold launch
      if (isStudent(canonicalRole)) {
        const todayIso = new Date().toISOString().split('T')[0];
        dedupedGet(`${apiUrl}/reservations/today`, {
          params: { date: todayIso, bypass: 'false' },
          headers: { Authorization: `Bearer ${receivedToken}` },
        })
          .then((resp: any) => {
            if (resp?.data) {
              CacheService.setIfNewer(`${CACHE_KEYS.MEAL_SETTINGS}_${todayIso}`, {
                reservations: resp.data.reservations,
                windows: resp.data.windows,
                windowDetails: resp.data.windowDetails,
                settings: resp.data.settings,
                settingsVersion: resp.data.settingsVersion,
                updatedAt: resp.data.updatedAt || resp.data.settings?.updatedAt,
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }

      // Store JWT exclusively in hardware-backed SecureStore; never write JWT to plaintext AsyncStorage
      await setAuthJwt(receivedToken);
      const keys = getSessionStorageKeys();
      const sessionMeta = {
        user: userObject
      };

      await AsyncStorage.setItem(keys.SESSION, JSON.stringify(sessionMeta));
      if (process.env.EXPO_PUBLIC_LOCAL_PREVIEW === 'true') {
        await AsyncStorage.setItem('auth_user', JSON.stringify(userObject));
      }
      await AsyncStorage.multiRemove([keys.TOKEN, keys.USER]).catch(() => {});
      return userObject;
    } catch (err: any) {
      let errMsg = 'Login failed. Please check your credentials.';
      if (err.response?.data?.error) {
        errMsg = err.response.data.error;
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMsg = 'Connection timed out. If Render backend is waking up from idle, please allow 30 seconds and try again.';
      } else if (err.request) {
        errMsg = `Network error: Cannot reach the backend server at ${apiUrl}. Please check your internet connection.`;
      } else {
        errMsg = err.message || 'Login failed unexpectedly.';
      }
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const register = async (name: string, rollNumber: string, dept: string, email: string, pass: string, hostelBlock?: string, mobileNumber?: string, role?: string, authorizationCode?: string) => {
    setError(null);
    const appId = getApplicationId();
    if (!isValidBuildIdentity(appId) || !apiUrl) {
      const err = new Error(`Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`);
      setError(err.message);
      throw err;
    }
    console.log("Current API URL (Register):", `${apiUrl}/register`);
    const registrationRole = normalizeRole(role) === 'supervisor' ? 'supervisor' : 'student';
    try {
      const payload: Record<string, any> = {
        name,
        department: dept,
        email,
        password: pass,
        role: registrationRole
      };

      if (mobileNumber) {
        payload.mobile_number = mobileNumber;
      }

      if (registrationRole === 'supervisor') {
        payload.employee_id = rollNumber;
        if (authorizationCode) {
          payload.authorization_code = authorizationCode;
        }
      } else {
        payload.roll_number = rollNumber;
        if (hostelBlock) {
          payload.hostel_block = hostelBlock;
        }
      }

      await axios.post(`${apiUrl}/register`, payload, { timeout: 20000 });
    } catch (err: any) {
      let errMsg = 'Registration failed. Try again.';
      if (err.response?.data?.error) {
        errMsg = err.response.data.error;
      } else if (err.request) {
        errMsg = 'Network error: Cannot reach the backend server. Please check your internet connection.';
      } else {
        errMsg = err.message;
      }
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const verifySupervisorCode = async (code: string): Promise<boolean> => {
    setError(null);
    const trimmed = String(code || '').trim();
    if (!trimmed) {
      setError('Enter the 4-digit supervisor registration passcode.');
      return false;
    }
    try {
      const response = await axios.post(
        `${apiUrl}/auth/verify-supervisor-code`,
        { passcode: trimmed, code: trimmed, authorization_code: trimmed },
        { timeout: 15000 }
      );
      return Boolean(response.data?.valid ?? response.status === 200);
    } catch (err: any) {
      const status = err?.response?.status;
      let errMsg: string;
      if (status === 404) {
        errMsg = 'Server update pending. Please try again after backend deployment finishes.';
      } else if (status === 503) {
        errMsg =
          err?.response?.data?.error ||
          'Supervisor registration passcode is not configured on the server.';
      } else if (status === 429) {
        errMsg =
          err?.response?.data?.error ||
          'Too many failed passcode attempts. Please try again later.';
      } else if (status === 403) {
        errMsg = err?.response?.data?.error || 'Invalid supervisor registration passcode.';
      } else if (!err?.response && err?.request) {
        errMsg = 'Network error: Unable to reach the server. Please check your internet connection.';
      } else {
        errMsg = err?.response?.data?.error || 'Unable to verify supervisor passcode right now.';
      }
      setError(errMsg);
      return false;
    }
  };

  const saveSupervisorRoute = async (name: string, params?: Record<string, any>) => {
    if (!user || !isSupervisor(normalizeRole(user.role))) {
      return;
    }
    if (!VALID_SUPERVISOR_ROUTES.has(name)) {
      return;
    }
    let safeParams: Record<string, any> | undefined;
    if (params && typeof params === 'object') {
      try {
        safeParams = JSON.parse(JSON.stringify(params));
      } catch {
        safeParams = undefined;
      }
    }
    const routeState: SavedSupervisorRoute = safeParams ? { name, params: safeParams } : { name };
    setLastSupervisorRoute(routeState);
    try {
      await AsyncStorage.setItem(SUPERVISOR_LAST_ROUTE_KEY, JSON.stringify(routeState));
    } catch {
      // Ignore storage write errors
    }
  };

  const clearSupervisorRoute = async () => {
    setLastSupervisorRoute(null);
    try {
      await AsyncStorage.removeItem(SUPERVISOR_LAST_ROUTE_KEY);
    } catch {
      // Ignore storage remove errors
    }
  };

  const logout = async () => {
    setError(null);
    const activeToken = token;
    try {
      // Best-effort server-side JWT revocation; never block local logout when offline
      if (activeToken && apiUrl) {
        axios
          .post(
            `${apiUrl}/auth/logout`,
            {},
            { headers: { Authorization: `Bearer ${activeToken}` }, timeout: 5000 }
          )
          .catch(() => {});
      }
      setToken(null);
      setUser(null);
      setLastSupervisorRoute(null);
      setCachedAuthToken(null);
      delete axios.defaults.headers.common['Authorization'];
      const keys = getSessionStorageKeys();
      await Promise.all([
        clearAuthJwt(),
        AsyncStorage.multiRemove([keys.SESSION, keys.TOKEN, keys.USER, SUPERVISOR_LAST_ROUTE_KEY]),
      ]);
      if (process.env.EXPO_PUBLIC_LOCAL_PREVIEW === 'true') {
        await AsyncStorage.removeItem('auth_user');
      }
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  const clearError = () => setError(null);

  const currentRole: UserRole = user ? normalizeRole(user.role) : 'unknown';

  return (
    <AuthContext.Provider value={{
      token,
      user,
      role: currentRole,
      isSupervisor: isSupervisor(currentRole),
      isStudent: isStudent(currentRole),
      login,
      register,
      verifySupervisorCode,
      logout,
      lastSupervisorRoute,
      saveSupervisorRoute,
      clearSupervisorRoute,
      isLoading,
      error,
      clearError,
      apiUrl,
      setCustomApiUrl
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
