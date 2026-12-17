import React, { createContext, useState, useEffect, useContext } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import './mockApi';
import { normalizeRole, isSupervisor, isStudent, UserRole } from '../utils/roleUtils';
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
} from '../services/ApiService';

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

interface AuthContextType {
  token: string | null;
  user: User | null;
  role: UserRole;
  isSupervisor: boolean;
  isStudent: boolean;
  login: (rollNumber: string, password: string, role?: string) => Promise<User>;
  register: (name: string, rollNumber: string, dept: string, email: string, pass: string, hostelBlock?: string, mobileNumber?: string, role?: string, authorizationCode?: string) => Promise<void>;
  logout: () => Promise<void>;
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

  // Load token and user atomically from environment-specific namespace on startup
  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        delete axios.defaults.headers.common['Authorization'];
        const keys = getSessionStorageKeys();
        const storedSession = await AsyncStorage.getItem(keys.SESSION);
        if (storedSession) {
          const parsed = JSON.parse(storedSession);
          if (parsed && parsed.token && parsed.user) {
            const normalizedRole = resolveValidRole(parsed.user.role, parseJwtPayload(parsed.token)?.role);
            if (!normalizedRole) {
              await AsyncStorage.multiRemove([keys.SESSION, keys.TOKEN, keys.USER]);
              delete axios.defaults.headers.common['Authorization'];
              setCachedAuthToken(null);
              setError('Saved session role is invalid. Please sign in again.');
              return;
            }
            const userWithRole: User = {
              ...parsed.user,
              role: normalizedRole
            };
            setToken(parsed.token);
            setUser(userWithRole);
            setCachedAuthToken(parsed.token);
            delete axios.defaults.headers.common['Authorization'];
            AsyncStorage.multiRemove([keys.TOKEN, keys.USER]).catch(() => {});
            return;
          }
        }

        // Secondary check within the same environment-specific namespace (for legacy unmigrated storage)
        const storedToken = await AsyncStorage.getItem(keys.TOKEN);
        const storedUser = await AsyncStorage.getItem(keys.USER);
        
        if (storedToken && storedUser) {
          const parsedUser = JSON.parse(storedUser);
          const normalizedRole = resolveValidRole(parsedUser.role, parseJwtPayload(storedToken)?.role);
          if (!normalizedRole) {
            await AsyncStorage.multiRemove([keys.SESSION, keys.TOKEN, keys.USER]);
            delete axios.defaults.headers.common['Authorization'];
            setCachedAuthToken(null);
            setError('Saved session role is invalid. Please sign in again.');
            return;
          }
          const userWithRole: User = {
            ...parsedUser,
            role: normalizedRole
          };
          setToken(storedToken);
          setUser(userWithRole);
          setCachedAuthToken(storedToken);
          delete axios.defaults.headers.common['Authorization'];
          // Consolidate into single authoritative session
          await AsyncStorage.setItem(keys.SESSION, JSON.stringify({ token: storedToken, user: userWithRole }));
          await AsyncStorage.multiRemove([keys.TOKEN, keys.USER]).catch(() => {});
        }
      } catch (err) {
        console.error('Error loading auth from storage:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadStoredAuth();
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
      setToken(receivedToken);
      setUser(userObject);
      setCachedAuthToken(receivedToken);
      delete axios.defaults.headers.common['Authorization'];

      // Persist single authoritative session record, eliminating redundant token keys
      const keys = getSessionStorageKeys();
      const sessionData = {
        token: receivedToken,
        user: userObject
      };

      await AsyncStorage.setItem(keys.SESSION, JSON.stringify(sessionData));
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

  const logout = async () => {
    setError(null);
    try {
      setToken(null);
      setUser(null);
      setCachedAuthToken(null);
      delete axios.defaults.headers.common['Authorization'];
      const keys = getSessionStorageKeys();
      await AsyncStorage.multiRemove([keys.SESSION, keys.TOKEN, keys.USER]);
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
      logout,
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
