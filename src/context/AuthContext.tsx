import React, { createContext, useState, useEffect, useContext } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
// import './mockApi'; // Import simulated local database API wrapper for complete offline functionality

axios.defaults.timeout = 8000;
axios.defaults.headers.common['Bypass-Tunnel-Reminder'] = 'true';

// Global Request & Response logging interceptors
axios.interceptors.request.use(
  (config) => {
    console.log(`[API REQUEST] ${config.method?.toUpperCase()} ${config.url}`);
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

// Define backend URL dynamically using Expo environment variables or fallback to a production Render deployment url
const LAN_API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://bava-backend.onrender.com/api';

export const getApiUrl = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return LAN_API_URL;
};

interface User {
  id: number;
  name: string;
  roll_number: string;
  department: string;
  email: string;
  role: string;
  points?: number;
}

interface AuthContextType {
  token: string | null;
  user: User | null;
  login: (rollNumber: string, password: string) => Promise<void>;
  register: (name: string, rollNumber: string, dept: string, email: string, pass: string, hostelBlock?: string, mobileNumber?: string, role?: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  apiUrl: string;
  setCustomApiUrl: (url: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState<string>(getApiUrl());

  useEffect(() => {
    const loadStoredConfig = async () => {
      try {
        const storedUrl = await AsyncStorage.getItem('custom_api_url');
        if (storedUrl) {
          setApiUrl(storedUrl);
        }
      } catch (e) {
        console.error('Failed to load API URL from storage', e);
      }
    };
    loadStoredConfig();
  }, []);

  const setCustomApiUrl = async (url: string) => {
    try {
      if (url && url.trim()) {
        const trimmed = url.trim();
        setApiUrl(trimmed);
        await AsyncStorage.setItem('custom_api_url', trimmed);
      } else {
        const defaultUrl = getApiUrl();
        setApiUrl(defaultUrl);
        await AsyncStorage.removeItem('custom_api_url');
      }
    } catch (e) {
      console.error('Failed to save API URL to storage', e);
    }
  };

  // Load token on startup
  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('auth_token');
        const storedUser = await AsyncStorage.getItem('auth_user');
        
        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
          // Configure global Axios authorization header
          axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
        }
      } catch (err) {
        console.error('Error loading auth from storage:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadStoredAuth();
  }, []);

  const login = async (rollNumber: string, password: string) => {
    setError(null);
    console.log("Current API URL (Login):", `${apiUrl}/login`);
    try {
      const response = await axios.post(`${apiUrl}/login`, {
        roll_number: rollNumber,
        password
      });

      const { token: receivedToken, user: receivedUser } = response.data;

      setToken(receivedToken);
      setUser(receivedUser);
      axios.defaults.headers.common['Authorization'] = `Bearer ${receivedToken}`;

      await AsyncStorage.setItem('auth_token', receivedToken);
      await AsyncStorage.setItem('auth_user', JSON.stringify(receivedUser));
    } catch (err: any) {
      let errMsg = 'Login failed. Please check your credentials.';
      if (err.response?.data?.error) {
        errMsg = err.response.data.error;
      } else if (err.request) {
        errMsg = 'Network error: Cannot reach the backend server. Please verify the Server URL/IP address.';
      } else {
        errMsg = err.message;
      }
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const register = async (name: string, rollNumber: string, dept: string, email: string, pass: string, hostelBlock?: string, mobileNumber?: string, role?: string) => {
    setError(null);
    console.log("Current API URL (Register):", `${apiUrl}/register`);
    try {
      await axios.post(`${apiUrl}/register`, {
        name,
        roll_number: rollNumber,
        department: dept,
        email,
        password: pass,
        hostel_block: hostelBlock || null,
        mobile_number: mobileNumber || null,
        role: role || 'student'
      });
    } catch (err: any) {
      let errMsg = 'Registration failed. Try again.';
      if (err.response?.data?.error) {
        errMsg = err.response.data.error;
      } else if (err.request) {
        errMsg = 'Network error: Cannot reach the backend server. Please verify the Server URL/IP address.';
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
      delete axios.defaults.headers.common['Authorization'];
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('auth_user');
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider value={{
      token,
      user,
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
