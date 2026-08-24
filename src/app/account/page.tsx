'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { User, Mail, MapPin, Package, LogOut } from 'lucide-react';

export default function AccountPage() {
  const { user, logout } = useAuth();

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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/account/orders" className="glass-card rounded-lg p-6 hover-glow transition-all">
            <Package size={24} className="text-gold mb-3" />
            <h3 className="text-starlight font-medium mb-1">Order History</h3>
            <p className="text-silver/50 text-sm">View your past orders</p>
          </Link>
          <div className="glass-card rounded-lg p-6">
            <MapPin size={24} className="text-gold mb-3" />
            <h3 className="text-starlight font-medium mb-1">Addresses</h3>
            <p className="text-silver/50 text-sm">Manage shipping addresses</p>
          </div>
          <div className="glass-card rounded-lg p-6">
            <Mail size={24} className="text-gold mb-3" />
            <h3 className="text-starlight font-medium mb-1">Preferences</h3>
            <p className="text-silver/50 text-sm">Newsletter and settings</p>
          </div>
        </div>
      </div>
    </div>
  );
}
