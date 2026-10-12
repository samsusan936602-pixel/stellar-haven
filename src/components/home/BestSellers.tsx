'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { getBestSellers } from '@/lib/products';
import { formatPrice } from '@/lib/utils';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export default function BestSellers() {
  const products = getBestSellers();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const handleQuickAdd = (e: React.MouseEvent, product: typeof products[0]) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, 1);
    showToast(`${product.title} added to cart!`);
  };

  return (
    <section className="section-padding relative z-10">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="flex flex-col md:flex-row md:items-end justify-between mb-12"
        >
          <div>
            <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">Explore Our Selection</p>
            <h2 className="font-display text-3xl md:text-5xl font-bold text-starlight">Featured Products</h2>
          </div>
          <Link href="/shop" className="text-gold hover:gold-light text-sm font-medium flex items-center gap-1 mt-4 md:mt-0">
            View All Products
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6 items-stretch">
          {products.map((product, idx) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.08 }}
              className="h-full"
            >
              <Link href={`/product/${product.slug}`} className="product-card block group">
                <div className="relative aspect-square overflow-hidden bg-midnight">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.images[0]}
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                  {product.badge && (
                    <span className="absolute top-2 left-2 bg-gold text-cosmic text-xs font-bold px-2 py-1 rounded">
                      {product.badge}
                    </span>
                  )}
                  <button
                    onClick={(e) => handleQuickAdd(e, product)}
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-gold/90 text-cosmic flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110"
                    aria-label="Add to cart"
                  >
                    <ShoppingBag size={16} />
                  </button>
                </div>
                <div className="product-card-body">
                  <p className="text-silver/50 text-xs uppercase tracking-wider mb-1">{product.subcategory.replace(/-/g, ' ')}</p>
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
    </section>
  );
}
