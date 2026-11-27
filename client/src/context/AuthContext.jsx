import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('finpulse_token'));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('finpulse_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('finpulse_token')));

  const clearAuth = useCallback(() => {
    localStorage.removeItem('finpulse_token');
    localStorage.removeItem('finpulse_user');
    setToken(null);
    setUser(null);
  }, []);

  const persistAuth = useCallback((nextToken, nextUser) => {
    localStorage.setItem('finpulse_token', nextToken);
    localStorage.setItem('finpulse_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearAuth();
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [clearAuth]);

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await axiosClient.get('/auth/me');
        if (active && res.data?.user) {
          setUser(res.data.user);
          localStorage.setItem('finpulse_user', JSON.stringify(res.data.user));
        }
      } catch {
        if (active) clearAuth();
      } finally {
        if (active) setLoading(false);
      }
    };
    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearAuth]);

  const login = async (credentials) => {
    const res = await axiosClient.post('/auth/login', credentials);
    persistAuth(res.data.token, res.data.user);
    return res.data;
  };

  const register = async (payload) => {
    const res = await axiosClient.post('/auth/register', payload);
    persistAuth(res.data.token, res.data.user);
    return res.data;
  };

  const logout = async () => {
    try {
      if (token) {
        await axiosClient.post('/auth/logout');
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      clearAuth();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};

