// src/context/AuthContext.jsx
// ChatSphere — Made by Ibrahim

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../utils/api';
import { disconnectSocket } from '../hooks/useSocket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(() => localStorage.getItem('cs_access_token'));
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const restore = async () => {
      const stored = localStorage.getItem('cs_access_token');
      if (!stored) { setLoading(false); return; }
      try {
        const { data } = await authAPI.me();
        setUser(data.user);
        setToken(stored);
      } catch {
        localStorage.removeItem('cs_access_token');
        localStorage.removeItem('cs_refresh_token');
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    localStorage.setItem('cs_access_token', data.accessToken);
    localStorage.setItem('cs_refresh_token', data.refreshToken);
    setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { data } = await authAPI.register({ name, email, password });
    localStorage.setItem('cs_access_token', data.accessToken);
    localStorage.setItem('cs_refresh_token', data.refreshToken);
    setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem('cs_refresh_token');
    try { await authAPI.logout({ refreshToken: refresh }); } catch {}
    localStorage.removeItem('cs_access_token');
    localStorage.removeItem('cs_refresh_token');
    setToken(null);
    setUser(null);
    disconnectSocket();
  }, []);

  const updateUser = useCallback((updates) => {
    setUser(prev => ({ ...prev, ...updates }));
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
