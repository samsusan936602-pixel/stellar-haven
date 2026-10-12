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
    localStorage.removeItem('stellar-token');
    localStorage.removeItem('stellar-user');
    authApi.getProfile('').then((profile) => { setUser(profile); setToken('cookie-session'); }).catch(() => {}).finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setUser(res.user); setToken('cookie-session');
  };
  const register = async (email: string, password: string, firstName: string, lastName: string) => {
    const res = await authApi.register({ email, password, firstName, lastName });
    setUser(res.user); setToken('cookie-session');
  };
  const logout = () => {
    authApi.logout('').then(() => { setUser(null); setToken(null); }).catch(() => window.alert('Sign out failed. Please try again.'));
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
