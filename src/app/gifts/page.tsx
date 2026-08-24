'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { getAllProducts } from '@/lib/products';
import { formatPrice } from '@/lib/utils';
import { Gift, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export default function GiftsPage() {
  const products = getAllProducts().filter((p) => p.tags?.includes('gift') || p.badge === 'Best Seller' || p.price < 50);
  const { addItem } = useCart();
  const { showToast } = useToast();

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <Gift size={40} className="text-gold mx-auto mb-4" />
          <h1 className="font-display text-4xl md:text-5xl font-bold text-starlight mb-4">Gift Guide</h1>
          <p className="text-silver/60 max-w-2xl mx-auto">
            Perfect gifts for the stargazers and curious minds in your life.
          </p>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 items-stretch">
          {products.slice(0, 16).map((product, i) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.5) }}
              className="h-full"
            >
              <Link href={`/product/${product.slug}`} className="product-card block group">
                <div className="relative aspect-square overflow-hidden bg-midnight">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
                  {product.badge && (
                    <span className="absolute top-2 left-2 bg-gold text-cosmic text-xs font-bold px-2 py-1 rounded">
                      {product.badge}
                    </span>
                  )}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      addItem(product, 1);
                      showToast(`${product.title} added to cart!`);
                    }}
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-gold/90 text-cosmic flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110"
                    aria-label="Add to cart"
                  >
                    <ShoppingBag size={16} />
                  </button>
                </div>
                <div className="product-card-body">
                  <p className="text-silver/50 text-xs uppercase tracking-wider mb-1">
                    {product.subcategory.replace(/-/g, ' ')}
                  </p>
                  <h3 className="product-card-title text-starlight text-sm font-medium group-hover:text-gold transition-colors">
                    {product.title}
                  </h3>
                  <div className="product-card-price">
                    <span className="text-gold font-semibold text-sm">{formatPrice(product.price)}</span>
                    {product.compareAtPrice && (
                      <span className="text-silver/40 text-xs line-through">{formatPrice(product.compareAtPrice)}</span>
                    )}
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
