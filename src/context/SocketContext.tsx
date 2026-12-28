import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { isValidBuildIdentity, getApplicationId, isApprovedRenderDestination } from '../services/ApiService';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({ socket: null, isConnected: false });

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { apiUrl, token } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const appId = getApplicationId();
    if (!isValidBuildIdentity(appId)) {
      console.warn(`[SocketContext] Unknown application identity [${appId}]. Socket.IO connection blocked.`);
      return;
    }

    // Extract base server URL from API URL (e.g. https://bava-backend.onrender.com)
    const serverUrl = apiUrl ? apiUrl.replace(/\/api\/?$/, '') : '';
    if (!serverUrl || !isApprovedRenderDestination(serverUrl)) {
      console.warn(`[SocketContext] Server URL [${serverUrl}] is not an approved destination. Socket.IO connection blocked.`);
      return;
    }

    const newSocket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 5,
      timeout: 20000,
      auth: token ? { token } : undefined,
    });

    newSocket.on('connect', () => {
      console.log('[Socket.IO] Connected to backend server:', serverUrl);
      setIsConnected(true);
    });

    newSocket.on('disconnect', (reason) => {
      console.log('[Socket.IO] Disconnected:', reason);
      setIsConnected(false);
    });

    newSocket.on('connect_error', (err) => {
      console.warn('[Socket.IO] Connection error:', err.message);
      setIsConnected(false);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [apiUrl, token]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
