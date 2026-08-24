'use client';

import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/utils';
import { ShoppingBag, Plus, Minus, Trash2, ArrowRight } from 'lucide-react';

export default function CartClient() {
  const { items, updateQuantity, removeItem, subtotal, itemCount } = useCart();

  if (items.length === 0) {
    return (
      <div className="pt-32 pb-20 min-h-screen flex flex-col items-center justify-center text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <ShoppingBag size={64} className="text-silver/20 mx-auto mb-6" />
          <h1 className="font-display text-3xl text-starlight mb-4">Your Cart is Empty</h1>
          <p className="text-silver/60 mb-8 max-w-md">
            Explore our collection of premium astronomy accessories and start your cosmic journey.
          </p>
          <Link href="/shop" className="btn-gold">Browse Products</Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-3xl md:text-4xl font-bold text-starlight mb-8"
        >
          Shopping Cart ({itemCount})
        </motion.h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items */}
          <div className="lg:col-span-2 space-y-4">
            <AnimatePresence>
              {items.map((item) => (
                <motion.div
                  key={`${item.product.id}-${JSON.stringify(item.selectedVariant)}`}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  className="glass-card rounded-lg p-4 flex gap-4"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.product.images[0]}
                    alt={item.product.title}
                    className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <Link href={`/product/${item.product.slug}`}>
                      <h3 className="text-starlight font-medium hover:text-gold transition-colors mb-1 truncate">
                        {item.product.title}
                      </h3>
                    </Link>
                    {item.selectedVariant && Object.entries(item.selectedVariant).map(([k, v]) => (
                      <p key={k} className="text-silver/50 text-xs mb-1">{k}: {v}</p>
                    ))}
                    <p className="text-gold font-semibold text-sm mb-3">{formatPrice(item.product.price)}</p>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="w-8 h-8 rounded glass flex items-center justify-center text-silver hover:text-gold"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="text-starlight text-sm w-8 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          className="w-8 h-8 rounded glass flex items-center justify-center text-silver hover:text-gold"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.product.id)}
                        className="text-silver/40 hover:text-red-400 text-xs flex items-center gap-1 ml-2"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-starlight font-semibold">{formatPrice(item.product.price * item.quantity)}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            <Link href="/shop" className="inline-block text-gold hover:gold-light text-sm flex items-center gap-1 mt-4">
              ← Continue Shopping
            </Link>
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="glass-card rounded-lg p-6 sticky top-24">
              <h2 className="font-display text-xl font-bold text-starlight mb-6">Order Summary</h2>
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-silver/60">Subtotal</span>
                  <span className="text-starlight">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-silver/60">Shipping</span>
                  <span className="text-starlight">{subtotal >= 75 ? 'Free' : formatPrice(7.99)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-silver/60">Tax (estimated)</span>
                  <span className="text-starlight">{formatPrice(subtotal * 0.08)}</span>
                </div>
                <div className="flex justify-between text-base font-bold border-t border-silver/10 pt-3">
                  <span className="text-starlight">Total</span>
                  <span className="text-gold">{formatPrice(subtotal + (subtotal >= 75 ? 0 : 7.99) + subtotal * 0.08)}</span>
                </div>
              </div>
              {subtotal < 75 && (
                <p className="text-silver/50 text-xs mb-4 text-center">
                  Add {formatPrice(75 - subtotal)} more for free shipping!
                </p>
              )}
              <Link href="/checkout" className="btn-gold w-full flex items-center justify-center gap-2">
                Checkout <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
