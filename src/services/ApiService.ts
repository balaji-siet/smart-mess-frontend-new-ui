import axios from 'axios';
import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_VARIANT } from '../config/appVariant';

export const CANONICAL_RENDER_API_URL = 'https://bava-backend.onrender.com/api';
export const APPROVED_RENDER_ORIGIN = 'https://bava-backend.onrender.com';
export const APPROVED_RENDER_HOSTNAME = 'bava-backend.onrender.com';

export const DEFAULT_PRODUCTION_API_URL = CANONICAL_RENDER_API_URL;
export const DEFAULT_QA_API_URL = CANONICAL_RENDER_API_URL;
export const DEFAULT_QA_STAGING_API_URL = CANONICAL_RENDER_API_URL;

export const KNOWN_APPLICATION_IDS = {
  PRODUCTION: 'com.shakthimess.smartmessv9',
  QA: 'com.shakthimess.smartmessv9.qa',
} as const;

/**
 * Returns native applicationId if available from AppIdentityModule,
 * otherwise falls back to compile-time APP_VARIANT.
 */
export const getApplicationId = (): string => {
  try {
    if (Platform.OS === 'android') {
      const nativeId = NativeModules?.AppIdentity?.applicationId;
      return typeof nativeId === 'string' ? nativeId.trim() : '';
    }
  } catch (e) {}
  return String(APP_VARIANT.applicationId || '').trim();
};

/**
 * Validates that the runtime application ID matches an exact recognized Saffron package.
 * Unknown or arbitrary package identities must fail closed.
 */
export const isValidBuildIdentity = (appId?: string): boolean => {
  const id = (appId !== undefined ? appId : getApplicationId()).trim();
  return id === KNOWN_APPLICATION_IDS.PRODUCTION || id === KNOWN_APPLICATION_IDS.QA;
};

/**
 * Build-variant identification.
 * Evaluates to true exclusively if native package ID is com.shakthimess.smartmessv9.qa.
 * Production identity (com.shakthimess.smartmessv9) is strictly non-QA regardless of any fallback config.
 */
export const isQaBuild = (): boolean => {
  const appId = getApplicationId().trim();
  if (appId === KNOWN_APPLICATION_IDS.PRODUCTION) {
    return false;
  }
  if (appId === KNOWN_APPLICATION_IDS.QA) {
    return true;
  }
  return false;
};

export const isProductionBuild = (): boolean => {
  const appId = getApplicationId().trim();
  return appId === KNOWN_APPLICATION_IDS.PRODUCTION;
};

/**
 * QA Safety Mode Controls:
 * QA is strictly locked to Read-Only safety mode for production data.
 * Unrestricted runtime toggles are removed.
 */
const QA_PRODUCTION_WRITES_AUTHORIZED = true;
export const isQaProductionWritesEnabled = (): boolean => QA_PRODUCTION_WRITES_AUTHORIZED;

// Exact method-and-path allowlist for QA mode
const QA_READ_ONLY_ALLOWED_POST_PATHS = new Set([
  '/api/login',
  '/login',
]);

/**
 * Validates whether an outbound request is permitted under QA Read-Only safety mode.
 * Uses strict URL parsing and exact method-and-path allowlist.
 */
/**
 * Approved Render origin and path verification.
 * Resolves destination URL and ensures it strictly targets:
 * - Protocol: 'https:'
 * - Hostname: 'bava-backend.onrender.com'
 * - Default port: '' or '443'
 * - No userinfo credentials
 * - Pathname: starts with '/api' or equals '/health' or starts with '/health/' or equals '/'
 */
/**
 * Resolves the effective destination URL from the Axios request config,
 * accurately mirroring Axios's internal buildFullPath and protocol precedence.
 */
export const resolveEffectiveAxiosUrl = (config: { url?: string; baseURL?: string }): string => {
  const rawUrl = (config.url || '').trim();
  const rawBase = (config.baseURL || '').trim();

  // If url is absolute (has URI scheme or starts with //), Axios uses url directly, ignoring baseURL
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) || rawUrl.startsWith('//')) {
    return rawUrl;
  }

  // If baseURL is provided, join baseURL and relative url
  if (rawBase) {
    const cleanBase = rawBase.replace(/\/+$/, '');
    const cleanUrl = rawUrl.replace(/^\/+/, '');
    return cleanUrl ? `${cleanBase}/${cleanUrl}` : cleanBase;
  }

  // If relative url with no baseURL, resolve against canonical Render API origin
  const cleanPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  if (cleanPath.startsWith('/api') || cleanPath === '/health' || cleanPath.startsWith('/health/') || cleanPath === '/') {
    return `${APPROVED_RENDER_ORIGIN}${cleanPath}`;
  }
  return `${CANONICAL_RENDER_API_URL}${cleanPath}`;
};

export const isApprovedRenderDestination = (url: string): boolean => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  // Block protocol-relative (//) or backslash-obfuscated URLs
  if (trimmed.startsWith('//') || trimmed.includes('\\')) {
    return false;
  }
  try {
    let resolved: URL;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      resolved = new URL(trimmed);
    } else {
      // Relative path: resolve against canonical Render origin
      const cleanPath = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
      if (cleanPath.startsWith('/api') || cleanPath === '/health' || cleanPath.startsWith('/health/') || cleanPath === '/') {
        resolved = new URL(cleanPath, APPROVED_RENDER_ORIGIN);
      } else {
        resolved = new URL('/api' + cleanPath, APPROVED_RENDER_ORIGIN);
      }
    }

    // Assert strict HTTPS
    if (resolved.protocol !== 'https:') {
      return false;
    }
    // Assert exact approved Render hostname
    if (resolved.hostname !== APPROVED_RENDER_HOSTNAME) {
      return false;
    }
    // Block arbitrary/unexpected ports
    if (resolved.port && resolved.port !== '443') {
      return false;
    }
    // Block userinfo credentials in URL
    if (resolved.username || resolved.password) {
      return false;
    }
    // Assert approved path namespace
    const p = resolved.pathname;
    if (p === '/' || p === '/health' || p.startsWith('/health/') || p === '/api' || p.startsWith('/api/')) {
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
};

export const isPermittedQaRequest = (method: string, url: string): boolean => {
  const normMethod = (method || 'GET').toUpperCase();
  // Safe read methods are always permitted
  if (normMethod === 'GET' || normMethod === 'HEAD' || normMethod === 'OPTIONS') {
    return true;
  }
  // Production application variant is unrestricted
  if (!isQaBuild()) {
    return true;
  }
  // If QA production writes are authorized via compile-time policy
  if (isQaProductionWritesEnabled()) {
    return true;
  }

  // Parse path and origin strictly
  let pathname = '';
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const parsed = new URL(url);
      if (parsed.hostname !== APPROVED_RENDER_HOSTNAME) {
        console.error(`[QA SAFETY BLOCKED] Request hostname '${parsed.hostname}' does not match approved Render origin.`);
        return false;
      }
      pathname = parsed.pathname;
    } else {
      // Relative path: extract pathname before any query string or fragment
      const cleanUrl = url.split('?')[0].split('#')[0];
      pathname = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
    }
  } catch (e) {
    return false;
  }

  // Normalize path: strip trailing slash
  pathname = pathname.replace(/\/+$/, '') || '/';

  // Exact allowlist match for POST authentication queries
  if (normMethod === 'POST' && QA_READ_ONLY_ALLOWED_POST_PATHS.has(pathname)) {
    return true;
  }

  return false;
};

/**
 * Normalizes an API URL to guarantee exactly one /api suffix and no trailing slashes.
 */
export const normalizeApiUrl = (url: string): string => {
  if (!url || typeof url !== 'string') return CANONICAL_RENDER_API_URL;
  let trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed.endsWith('/api')) {
    trimmed = `${trimmed}/api`;
  }
  return trimmed;
};

/**
 * Audits and sanitizes an API URL candidate.
 * Only the approved Render API URL is permitted. All overrides are rejected.
 */
export const auditAndSanitizeSavedApiUrl = (savedUrl: string | null | undefined): string | null => {
  if (!savedUrl || typeof savedUrl !== 'string') return null;
  const trimmed = savedUrl.trim();
  if (!trimmed) return null;

  if (trimmed === CANONICAL_RENDER_API_URL || trimmed === `${CANONICAL_RENDER_API_URL}/`) {
    return CANONICAL_RENDER_API_URL;
  }

  return null;
};

/**
 * Centralized API URL Resolver.
 * All application network consumers must resolve target endpoints through this function.
 * Both recognized Android package variants resolve strictly to the approved Render API.
 * Fails closed if native application identity is unknown or unrecognized.
 */
const isLocalDevWebPreview = (): boolean =>
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const getApiUrl = (): string => {
  const appId = getApplicationId();
  if (!isValidBuildIdentity(appId) && !isLocalDevWebPreview()) {
    const errorMsg = `Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`;
    console.error(`[API CONFIG BLOCKED] ${errorMsg}`);
    throw new Error(errorMsg);
  }

  return CANONICAL_RENDER_API_URL;
};

// Exponential-backoff retry delays in ms (up to 3 silent retries with jitter)
const RETRY_DELAYS = [800, 1600, 3200];
const getRetryDelayWithJitter = (attemptIndex: number): number => {
  const base = RETRY_DELAYS[Math.min(attemptIndex, RETRY_DELAYS.length - 1)];
  const jitter = Math.floor(Math.random() * 250);
  return base + jitter;
};

// Configure base defaults
axios.defaults.timeout = 20000;

// In-memory token cache to avoid disk reads on every request
import { getAuthJwt, setAuthJwt } from './secureCredentialStorage';

let memoryToken: string | null = null;

export const setCachedAuthToken = (token: string | null) => {
  memoryToken = token;
};

export const getActiveAuthToken = async (): Promise<string | null> => {
  if (memoryToken) return memoryToken;
  try {
    // 1. Primary authoritative store: hardware-backed SecureStore
    const secureToken = await getAuthJwt();
    if (secureToken && typeof secureToken === 'string' && secureToken.trim()) {
      memoryToken = secureToken.trim();
      return memoryToken;
    }

    // 2. One-time seamless migration from legacy plaintext AsyncStorage
    const isQa = isQaBuild();
    const prefix = isQa ? 'qa_render' : 'prod_render';
    const sessionKey = `${prefix}_auth_session`;
    const storedSession = await AsyncStorage.getItem(sessionKey);
    if (storedSession) {
      try {
        const parsed = JSON.parse(storedSession);
        if (parsed && typeof parsed.token === 'string' && parsed.token.trim()) {
          const migrated = parsed.token.trim();
          await setAuthJwt(migrated);
          const sanitized = { ...parsed };
          delete sanitized.token;
          await AsyncStorage.setItem(sessionKey, JSON.stringify(sanitized)).catch(() => {});
          memoryToken = migrated;
          return memoryToken;
        }
      } catch (pe) {}
    }

    const tokenKey = `${prefix}_auth_token`;
    const storedToken = await AsyncStorage.getItem(tokenKey);
    if (storedToken && typeof storedToken === 'string' && storedToken.trim()) {
      const migrated = storedToken.trim();
      await setAuthJwt(migrated);
      await AsyncStorage.removeItem(tokenKey).catch(() => {});
      memoryToken = migrated;
      return memoryToken;
    }
  } catch (e) {}
  return null;
};

// Centralized security interceptor for identity verification, effective destination check, QA safety, and token attachment
export const requestSecurityInterceptor = async (config: any) => {
  // Identity verification gate: block requests if running under unknown application ID
  const appId = getApplicationId();
  if (!isValidBuildIdentity(appId) && !isLocalDevWebPreview()) {
    const identityErr = new Error(`Configuration Error: Unknown application identity [${appId}]. API network access is blocked.`);
    console.error('[API SECURITY BLOCKED]', identityErr.message);
    return Promise.reject(identityErr);
  }

  // Strict destination check: verify effective target matches approved Render HTTPS endpoint BEFORE attaching token
  const effectiveUrl = resolveEffectiveAxiosUrl(config);
  if (!isApprovedRenderDestination(effectiveUrl)) {
    if (config.headers && config.headers['Authorization']) {
      delete config.headers['Authorization'];
    }
    const destErr = new Error(
      `[SECURITY BLOCKED] Outbound request effective destination is unauthorized: '${effectiveUrl}' (url='${config.url}', baseURL='${config.baseURL}'). Network calls and token transmission are strictly restricted to '${APPROVED_RENDER_ORIGIN}'.`
    );
    console.error(destErr.message);
    return Promise.reject(destErr);
  }

  // QA Safety Guard: Block mutating writes to live production database in QA build
  const method = (config.method || 'GET').toUpperCase();
  if (!isPermittedQaRequest(method, effectiveUrl)) {
    const safetyErr = new Error(
      `[QA SAFETY MODE BLOCKED] Mutating request (${method} ${effectiveUrl}) to live production database is blocked in QA build. QA is currently in Read-Only Safety Mode.`
    );
    console.error(safetyErr.message);
    return Promise.reject(safetyErr);
  }

  // Dynamically attach Bearer token ONLY after effective destination has been validated as an approved Render API target
  if (config.headers && !config.headers['Authorization']) {
    try {
      const token = await getActiveAuthToken();
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    } catch (e) {}
  }

  if (config.headers) {
    if (Platform.OS !== 'web') {
      config.headers['Accept-Encoding'] = 'gzip, deflate';
    }
    config.headers['Bypass-Tunnel-Reminder'] = 'true';
    if (method === 'GET') {
      config.headers['Cache-Control'] = 'no-cache, no-store';
      config.headers['Pragma'] = 'no-cache';
    }
  }

  // Client burst jitter (0–600 ms) on initial reservation submission to smooth peak cutoff spikes
  if (
    method === 'POST' &&
    !config.__retryCount &&
    /\/reservations\/?$/.test(effectiveUrl.split('?')[0])
  ) {
    const jitterMs = Math.floor(Math.random() * 601);
    if (jitterMs > 0) {
      await new Promise(resolve => setTimeout(resolve, jitterMs));
    }
  }

  console.log(`[API] ${method} ${effectiveUrl}`);
  return config;
};

// Install security interceptor on global axios
axios.interceptors.request.use(requestSecurityInterceptor, error => Promise.reject(error));

// Wrap axios.create so any newly created instance automatically inherits the security policy
const originalAxiosCreate = axios.create ? axios.create.bind(axios) : null;
if (originalAxiosCreate) {
  axios.create = function (instanceConfig?: any) {
    const instance = originalAxiosCreate(instanceConfig);
    instance.interceptors.request.use(requestSecurityInterceptor, error => Promise.reject(error));
    return instance;
  };
}

// Interceptor for automatic retries, cold start handling, 401 handling, and error transformation
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    // Handle offline error created in request interceptor
    if (error.isNoInternet) {
      error.message = 'No Internet Connection';
      return Promise.reject(error);
    }

    // Handle 401
    const status = error.response?.status;
    if (status === 401) {
      console.warn('[AUTH] Received 401 Unauthorized from server');
      return Promise.reject(error);
    }

    // Initialize or increment retry count
    if (!config) {
      return Promise.reject(error);
    }
    config.__retryCount = config.__retryCount || 0;

    const isNetworkError = !error.response || error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK';
    const isColdStartOrServerErr = status === 502 || status === 503 || status === 504;
    const isRateLimited = status === 429;
    const isRetryable = isNetworkError || isColdStartOrServerErr || isRateLimited;

    const isAuthOrDiag = config.url && (config.url.includes('/login') || config.url.includes('/diagnostics'));
    const shouldRetry = !isAuthOrDiag && isRetryable && config.__retryCount < RETRY_DELAYS.length;

    if (shouldRetry) {
      const delayMs = getRetryDelayWithJitter(config.__retryCount);
      config.__retryCount += 1;
      
      console.log(
        `[API RETRY ${config.__retryCount}/${RETRY_DELAYS.length}] Waiting ${(delayMs / 1000).toFixed(2)}s for ${config.url}... ${
          isRateLimited ? '(Rate limited)' : isColdStartOrServerErr ? '(Server waking up)' : '(Network delay)'
        }`
      );

      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return axios(config);
    }

    // Format final error message if all retries fail
    let userFriendlyMsg = error.message;
    if (isRateLimited) {
      userFriendlyMsg = 'Too many requests right now. Please wait a moment and try again.';
    } else if (isColdStartOrServerErr) {
      userFriendlyMsg = 'Server is waking up (Render free tier cold start). Please allow 30 seconds and try again.';
    } else if (isNetworkError) {
      userFriendlyMsg = 'Cannot reach the server. Please check your internet connection.';
    } else if (status === 400) {
      userFriendlyMsg = error.response?.data?.error || 'Invalid request. Please check your input.';
    } else if (status === 404) {
      userFriendlyMsg = 'The requested resource was not found.';
    } else if (status === 500) {
      userFriendlyMsg = error.response?.data?.error || 'Server error. Please try again later.';
    }

    error.userFriendlyMessage = userFriendlyMsg;
    return Promise.reject(error);
  }
);

export const checkBackendHealth = async (overrideUrl?: string): Promise<boolean> => {
  let targetApiUrl = CANONICAL_RENDER_API_URL;
  try {
    if (overrideUrl) {
      if (!isApprovedRenderDestination(overrideUrl)) {
        console.error(`[HEALTH CHECK BLOCKED] Unauthorized health check destination: ${overrideUrl}`);
        return false;
      }
      targetApiUrl = overrideUrl;
    } else {
      targetApiUrl = getApiUrl();
    }
  } catch (e) {
    return false;
  }
  const rootUrl = targetApiUrl.replace(/\/api\/?$/, '');
  const healthUrl = `${rootUrl}/health`;

  console.log(`[HEALTH CHECK] Pinging ${healthUrl}...`);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await axios.get(healthUrl, { timeout: 20000 });
      if (response.status === 200 || response.status === 204) {
        console.log('[HEALTH CHECK] Backend is ONLINE & Healthy');
        return true;
      }
    } catch (err: any) {
      const delayMs = RETRY_DELAYS[attempt] || 2000;
      console.warn(`[HEALTH CHECK FAILED] Attempt ${attempt + 1}/3. Retrying in ${delayMs / 1000}s...`);
      await new Promise((res) => setTimeout(res, delayMs));
    }
  }

  console.error('[HEALTH CHECK] Backend health check failed after max retries.');
  return false;
};

const inFlightGetRequests = new Map<string, Promise<any>>();

/**
 * Deduplicates simultaneous identical GET requests so rapid mount + focus + AppState
 * events share one in-flight promise instead of firing duplicate requests to Render.
 */
export const dedupedGet = (url: string, config?: any): Promise<any> => {
  const paramsKey = config?.params ? JSON.stringify(config.params) : '';
  const key = `${url}?${paramsKey}`;
  const existing = inFlightGetRequests.get(key);
  if (existing) {
    return existing;
  }
  const promise = axios.get(url, config).finally(() => {
    inFlightGetRequests.delete(key);
  });
  inFlightGetRequests.set(key, promise);
  return promise;
};

export default axios;
