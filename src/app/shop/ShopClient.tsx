'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getAllProducts } from '@/lib/products';
import { CATEGORIES } from '@/lib/constants';
import { formatPrice } from '@/lib/utils';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export default function ShopClient() {
  const allProducts = getAllProducts();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('featured');
  const [priceRange, setPriceRange] = useState<string>('all');

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  const filtered = useMemo(() => {
    let result = [...allProducts];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.subcategory.replace(/-/g, ' ').includes(q)
      );
    }

    if (selectedCategory !== 'all') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    if (priceRange === 'under-50') result = result.filter((p) => p.price < 50);
    else if (priceRange === '50-100') result = result.filter((p) => p.price >= 50 && p.price < 100);
    else if (priceRange === '100-200') result = result.filter((p) => p.price >= 100 && p.price < 200);
    else if (priceRange === 'over-200') result = result.filter((p) => p.price >= 200);

    if (sortBy === 'price-asc') result.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') result.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else result.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

    return result;
  }, [selectedCategory, sortBy, priceRange, searchQuery, allProducts]);

  const { addItem } = useCart();
  const { showToast } = useToast();

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">All Products</p>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-starlight mb-4">Explore Our Collection</h1>
          <p className="text-silver/60 max-w-2xl mx-auto">
            Premium astronomy accessories, stargazing gear, and space decor curated for curious minds.
          </p>
        </motion.div>

        {/* Search bar */}
        <div className="mb-6 max-w-2xl mx-auto">
          <input
            type="text"
            placeholder="Search for stargazing gear, decor, and more..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 glass-card rounded-lg p-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 rounded text-sm font-medium transition-all ${
                selectedCategory === 'all' ? 'bg-gold text-cosmic' : 'glass text-silver hover:text-gold'
              }`}
            >
              All
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.slug}
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-4 py-2 rounded text-sm font-medium transition-all ${
                  selectedCategory === cat.slug ? 'bg-gold text-cosmic' : 'glass text-silver hover:text-gold'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <select
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              className="input-field py-2 px-3 text-sm w-auto"
            >
              <option value="all">All Prices</option>
              <option value="under-50">Under $50</option>
              <option value="50-100">$50 - $100</option>
              <option value="100-200">$100 - $200</option>
              <option value="over-200">Over $200</option>
            </select>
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
        </div>

        {/* Product count */}
        <div className="flex items-center justify-between mb-6">
          <p className="text-silver/50 text-sm">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
            {searchQuery && <span className="ml-2">for &ldquo;{searchQuery}&rdquo;</span>}
          </p>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-gold hover:gold-light text-sm"
            >
              Clear search
            </button>
          )}
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-silver/40 text-lg mb-4">No products found</p>
            <button onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setPriceRange('all'); }} className="btn-outline">
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 items-stretch">
            {filtered.map((product, idx) => (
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
        )}
      </div>
    </div>
  );
}
