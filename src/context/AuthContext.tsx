'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '@/lib/types';
import { authApi } from '@/services/authApi';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('stellar-token');
      const savedUser = localStorage.getItem('stellar-user');
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      }
    } catch {
      // ignore
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await authApi.login({ email, password });
      setUser(res.user);
      setToken(res.token);
      localStorage.setItem('stellar-token', res.token);
      localStorage.setItem('stellar-user', JSON.stringify(res.user));
    } catch (err) {
      if ((err as Error).message === 'API_URL_NOT_CONFIGURED') {
        const localUser: User = { id: 'local-' + Date.now(), email, firstName: 'User', lastName: '', token: 'local-session' };
        setUser(localUser);
        setToken('local-session');
        localStorage.setItem('stellar-token', 'local-session');
        localStorage.setItem('stellar-user', JSON.stringify(localUser));
      } else {
        throw err;
      }
    }
  };

  const register = async (email: string, password: string, firstName: string, lastName: string) => {
    try {
      const res = await authApi.register({ email, password, firstName, lastName });
      setUser(res.user);
      setToken(res.token);
      localStorage.setItem('stellar-token', res.token);
      localStorage.setItem('stellar-user', JSON.stringify(res.user));
    } catch (err) {
      if ((err as Error).message === 'API_URL_NOT_CONFIGURED') {
        const localUser: User = { id: 'local-' + Date.now(), email, firstName, lastName, token: 'local-session' };
        setUser(localUser);
        setToken('local-session');
        localStorage.setItem('stellar-token', 'local-session');
        localStorage.setItem('stellar-user', JSON.stringify(localUser));
      } else {
        throw err;
      }
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('stellar-token');
    localStorage.removeItem('stellar-user');
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, register, logout, isAuthenticated: !!user }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
