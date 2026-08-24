'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

export default function NotFound() {
  return (
    <div className="pt-32 pb-20 min-h-screen flex flex-col items-center justify-center text-center px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
      >
        <p className="font-display text-8xl md:text-9xl font-bold gold-text mb-4">404</p>
        <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-6">Lost in Space</p>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-starlight mb-4">
          This page drifted beyond our telescope
        </h1>
        <p className="text-silver/60 max-w-md mx-auto mb-8">
          The page you are looking for may have been moved or no longer exists. Let&apos;s get you back to familiar stars.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/" className="btn-gold">Back to Home</Link>
          <Link href="/shop" className="btn-outline">Browse Shop</Link>
        </div>
      </motion.div>
    </div>
  );
}
