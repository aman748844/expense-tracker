import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const RealtimeContext = createContext(null);

const resolveSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl && apiUrl.startsWith('http')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return window.location.origin;
};

export const RealtimeProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const listenersRef = useRef(new Set());

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setIsConnected(false);
      return undefined;
    }

    const socket = io(resolveSocketUrl(), {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('finance:sync', (event) => {
      setLastSyncAt(event?.timestamp || new Date().toISOString());
      listenersRef.current.forEach((cb) => {
        try {
          cb(event);
        } catch {
          // Isolate listener errors
        }
      });
    });

    return () => {
      socket.disconnect();
      setIsConnected(false);
    };
  }, [isAuthenticated, token]);

  const subscribe = useCallback((callback) => {
    listenersRef.current.add(callback);
    return () => {
      listenersRef.current.delete(callback);
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ isConnected, lastSyncAt, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtimeSync = (onSync) => {
  const ctx = useContext(RealtimeContext);
  useEffect(() => {
    if (!ctx || !onSync) return undefined;
    return ctx.subscribe(onSync);
  }, [ctx, onSync]);
  return ctx || { isConnected: false, lastSyncAt: null };
};

