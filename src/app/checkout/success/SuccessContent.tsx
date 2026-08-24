'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check } from 'lucide-react';

export default function SuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || 'SH-DEMO';

  return (
    <div className="pt-32 pb-20 min-h-screen flex flex-col items-center justify-center text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <div className="w-20 h-20 rounded-full bg-gold/10 flex items-center justify-center mx-auto mb-6 border-2 border-gold">
          <Check size={40} className="text-gold" />
        </div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-starlight mb-4">Order Confirmed!</h1>
        <p className="text-silver/60 max-w-md mx-auto mb-2">
          Thank you for your purchase. Your cosmic journey begins now.
        </p>
        <p className="text-gold text-sm font-mono mb-8">Order ID: {orderId}</p>
        <div className="flex gap-4 justify-center">
          <Link href="/shop" className="btn-outline">Continue Shopping</Link>
          <Link href="/" className="btn-gold">Back to Home</Link>
        </div>
      </motion.div>
    </div>
  );
}
