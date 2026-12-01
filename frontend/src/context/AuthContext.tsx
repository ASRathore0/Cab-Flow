import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: User) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('cabflow_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('cabflow_token'));
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('cabflow_token'));

  const setSession = (newToken: string, newUser: User) => {
    localStorage.setItem('cabflow_token', newToken);
    localStorage.setItem('cabflow_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const refreshUser = async () => {
    const t = localStorage.getItem('cabflow_token');
    if (!t) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      localStorage.setItem('cabflow_user', JSON.stringify(res.data.user));
    } catch {
      localStorage.removeItem('cabflow_token');
      localStorage.removeItem('cabflow_user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network error on logout
    } finally {
      localStorage.removeItem('cabflow_token');
      localStorage.removeItem('cabflow_user');
      setToken(null);
      setUser(null);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, setSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
