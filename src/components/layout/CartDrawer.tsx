'use client';

import Link from 'next/link';
import { X, Plus, Minus, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/utils';

export default function CartDrawer() {
  const { items, isOpen, closeDrawer, removeItem, updateQuantity, subtotal } = useCart();

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 z-[70] bg-cosmic/70 backdrop-blur-sm transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={closeDrawer}
      />

      {/* Drawer */}
      <aside
        className={`fixed right-0 top-0 bottom-0 z-[80] w-96 max-w-full bg-deep-navy border-l border-silver/10 shadow-2xl transition-transform duration-500 ease-out flex flex-col ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-silver/10">
          <h3 className="font-display text-lg font-bold text-starlight flex items-center gap-2">
            <ShoppingBag size={20} className="text-gold" />
            Your Cart ({items.length})
          </h3>
          <button onClick={closeDrawer} className="text-silver hover:text-gold transition-colors">
            <X size={22} />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-20">
              <div className="inline-block p-6 rounded-full glass mb-4">
                <ShoppingBag size={40} className="text-silver/30" />
              </div>
              <p className="text-silver/50 mb-4">Your cart is empty</p>
              <Link href="/shop" onClick={closeDrawer} className="btn-gold">
                Explore Products
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.product.id} className="flex gap-3 glass-card p-3 rounded-lg">
                <div className="w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-midnight">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.product.images[0]} alt={item.product.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm text-starlight font-medium truncate">{item.product.title}</h4>
                  {item.selectedVariant && Object.entries(item.selectedVariant).map(([k, v]) => (
                    <p key={k} className="text-xs text-silver/50">{k}: {v}</p>
                  ))}
                  <p className="text-gold font-semibold text-sm mt-1">{formatPrice(item.product.price)}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                      className="w-6 h-6 rounded glass flex items-center justify-center text-silver hover:text-gold"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-sm text-starlight w-6 text-center">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                      className="w-6 h-6 rounded glass flex items-center justify-center text-silver hover:text-gold"
                    >
                      <Plus size={12} />
                    </button>
                    <button
                      onClick={() => removeItem(item.product.id)}
                      className="ml-auto text-xs text-silver/40 hover:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-silver/10 p-6 space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-silver/70">Subtotal</span>
              <span className="text-starlight font-semibold">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-silver/70">Shipping</span>
              <span className="text-starlight">Calculated at checkout</span>
            </div>
            <div className="flex justify-between text-base font-bold border-t border-silver/10 pt-3">
              <span className="text-starlight">Total</span>
              <span className="text-gold">{formatPrice(subtotal)}</span>
            </div>
            <Link href="/checkout" onClick={closeDrawer} className="btn-gold w-full">
              Proceed to Checkout
            </Link>
            <Link href="/cart" onClick={closeDrawer} className="btn-outline w-full">
              View Full Cart
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
