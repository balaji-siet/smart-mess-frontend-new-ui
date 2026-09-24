import axios from 'axios';
import { Platform } from 'react-native';
import { authSessionStorage } from './authSessionStorage';

export const DEFAULT_PRODUCTION_API_URL = 'https://bava-backend.onrender.com/api';
export const WEB_API_PROXY_PATH = '/api';

const getConfiguredApiUrl = (): string | null => {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  return configuredUrl || null;
};

export const isProductionApiLocked = (): boolean => (
  Platform.OS === 'web' || process.env.NODE_ENV === 'production'
);

export const getApiUrl = (): string => {
  if (Platform.OS === 'web') {
    return WEB_API_PROXY_PATH;
  }

  if (isProductionApiLocked()) {
    return DEFAULT_PRODUCTION_API_URL;
  }

  const configuredUrl = getConfiguredApiUrl();
  if (configuredUrl) {
    return configuredUrl;
  }

  return DEFAULT_PRODUCTION_API_URL;
};

// Optimized retry delay sequence in milliseconds (max 2 retries: 1s, 2.5s)
const RETRY_DELAYS = [1000, 2500];

// Configure base defaults with 15s timeout for burst resilience
axios.defaults.timeout = 15000;

// Interceptor for token attachment and request logging
axios.interceptors.request.use(
  async (config) => {

    // Dynamically attach Bearer token from the platform auth session store if missing.
    if (config.headers && !config.headers['Authorization']) {
      try {
        const storedToken = await authSessionStorage.getItem('auth_token');
        if (storedToken) {
          config.headers['Authorization'] = `Bearer ${storedToken}`;
        }
      } catch (e) {}
    }

    if (config.headers && Platform.OS !== 'web') {
      config.headers['Accept-Encoding'] = 'gzip, deflate';
    }

    console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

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

    // Handle 401 — return error cleanly without wiping disk storage directly in interceptor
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

    const shouldRetry = (isNetworkError || isColdStartOrServerErr) && config.__retryCount < RETRY_DELAYS.length;

    if (shouldRetry) {
      const delayMs = RETRY_DELAYS[config.__retryCount];
      config.__retryCount += 1;
      
      console.log(
        `[API RETRY ${config.__retryCount}/${RETRY_DELAYS.length}] Waiting ${delayMs / 1000}s for ${config.url}... ${
          isColdStartOrServerErr ? '(Server waking up)' : '(Network delay)'
        }`
      );

      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return axios(config);
    }

    // Format final error message if all retries fail
    let userFriendlyMsg = error.message;
    if (isColdStartOrServerErr) {
      userFriendlyMsg = 'Server is waking up... Please wait a moment and try again.';
    } else if (isNetworkError) {
      userFriendlyMsg = 'Cannot reach the server. Please check your connection.';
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
  const targetApiUrl = overrideUrl || getApiUrl();
  const healthUrl = `${targetApiUrl}/health`;

  console.log(`[HEALTH CHECK] Pinging ${healthUrl}...`);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await axios.get(healthUrl, { timeout: 15000 });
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

export default axios;
