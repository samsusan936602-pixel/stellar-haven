'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Mail, Lock, User } from 'lucide-react';

export default function AuthClient({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const authAvailable = true;
  const { showToast } = useToast();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        showToast('Welcome back!');
      } else {
        await register(form.email, form.password, form.firstName, form.lastName);
        showToast('Account created successfully!');
      }
      router.push('/account/');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to sign in. Please try again.', 'error');
      setIsLoading(false);
    }
  };

  return (
    <div className="pt-24 pb-20 min-h-screen flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-card rounded-lg p-8 w-full max-w-md"
      >
        <div className="text-center mb-8">
          <Link href="/" className="inline-block mb-4">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="14" stroke="#E0B860" strokeWidth="1.5" />
              <circle cx="16" cy="16" r="6" fill="#E0B860" fillOpacity="0.3" />
              <circle cx="16" cy="16" r="2" fill="#E0B860" />
            </svg>
          </Link>
          <h1 className="font-display text-2xl font-bold text-starlight">
            {mode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p className="text-silver/50 text-sm mt-2">
            {mode === 'login' ? 'Sign in to continue your journey' : 'Join the KAVIRO TRADING LLC community'}
          </p>
        </div>

        {!authAvailable && <p role="status" className="text-silver/70 text-sm mb-6">Account sign-in and registration are not available yet. For assistance, <Link href="/contact" className="text-gold">contact support</Link>.</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-silver/40" />
                <input
                  className="input-field pl-10"
                  placeholder="First Name"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </div>
              <input
                className="input-field"
                placeholder="Last Name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                required
              />
            </div>
          )}
          <div className="relative">
            <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-silver/40" />
            <input
              className="input-field pl-10"
              type="email"
              placeholder="Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="relative">
            <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-silver/40" />
            <input
              className="input-field pl-10"
              type="password"
              placeholder={mode === 'register' ? 'Password (at least 12 characters)' : 'Password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              minLength={mode === 'register' ? 12 : 1}
              maxLength={256}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </div>

          <button type="submit" disabled={isLoading || !authAvailable} className="btn-gold w-full">
            {isLoading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-silver/50 text-sm mt-6">
          {mode === 'login' ? (
            <>Don&apos;t have an account? <Link href="/register" className="text-gold hover:gold-light">Sign up</Link></>
          ) : (
            <>Already have an account? <Link href="/login" className="text-gold hover:gold-light">Sign in</Link></>
          )}
        </p>
      </motion.div>
    </div>
  );
}
