import React, { createContext, useState, useEffect, useContext } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

axios.defaults.timeout = 8000;
axios.defaults.headers.common['Bypass-Tunnel-Reminder'] = 'true';

const LAN_API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://calm-baths-shout.loca.lt/api';

// Phones need the laptop's LAN IP; localhost only works inside the browser.
export const getApiUrl = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:5000/api';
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
}

interface AuthContextType {
  token: string | null;
  user: User | null;
  login: (rollNumber: string, password: string) => Promise<void>;
  register: (name: string, rollNumber: string, dept: string, email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  apiUrl: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = getApiUrl();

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
      const errMsg = err.response?.data?.error || (err.code === 'ECONNABORTED' ? 'Login request timed out. Please check that the backend is running on port 5000.' : 'Login failed. Please check your credentials.');
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const register = async (name: string, rollNumber: string, dept: string, email: string, pass: string) => {
    setError(null);
    try {
      await axios.post(`${apiUrl}/register`, {
        name,
        roll_number: rollNumber,
        department: dept,
        email,
        password: pass
      });
    } catch (err: any) {
      const errMsg = err.response?.data?.error || (err.code === 'ECONNABORTED' ? 'Registration request timed out. Please check that the backend is running on port 5000.' : 'Registration failed. Try again.');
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
      apiUrl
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
