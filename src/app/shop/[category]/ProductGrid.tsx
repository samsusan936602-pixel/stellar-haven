'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Product } from '@/lib/types';
import { formatPrice } from '@/lib/utils';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export default function ProductGrid({ products }: { products: Product[] }) {
  const [sortBy, setSortBy] = useState('featured');
  const { addItem } = useCart();
  const { showToast } = useToast();

  const sorted = useMemo(() => {
    let result = [...products];
    if (sortBy === 'price-asc') result.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') result.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return result;
  }, [products, sortBy]);

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <p className="text-silver/50 text-sm">{products.length} products</p>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="input-field py-2 px-3 text-sm w-auto"
        >
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="rating">Top Rated</option>
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 items-stretch">
        {sorted.map((product, idx) => (
          <motion.div
            key={product.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: Math.min(idx * 0.03, 0.6) }}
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
    </>
  );
}
