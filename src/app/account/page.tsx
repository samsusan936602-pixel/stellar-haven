'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { User, Mail, MapPin, Package, LogOut } from 'lucide-react';

export default function AccountPage() {
  const { user, logout, isLoading } = useAuth();

  if (isLoading) return <div className="pt-32 container-custom text-starlight">Loading account...</div>;

  if (!user) {
    return (
      <div className="pt-32 pb-20 text-center min-h-screen">
        <h1 className="font-display text-3xl text-starlight mb-4">Please Sign In</h1>
        <Link href="/login" className="btn-gold">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-lg p-8 mb-6"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-gold/20 flex items-center justify-center">
              <User size={28} className="text-gold" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-starlight">
                {user.firstName} {user.lastName}
              </h1>
              <p className="text-silver/50 text-sm">{user.email}</p>
            </div>
          </div>
          <button onClick={logout} className="btn-outline flex items-center gap-2">
            <LogOut size={16} /> Sign Out
          </button>
        </motion.div>

        <Link href="/contact" className="btn-outline inline-block">Contact Support</Link>
      </div>
    </div>
  );
}
