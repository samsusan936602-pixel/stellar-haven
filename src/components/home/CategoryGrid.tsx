'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { CATEGORIES } from '@/lib/constants';

const CATEGORY_IMAGES: Record<string, string> = {
  'stargazing-kits': '/images/products/celestron-travel-scope-70-refractor-0.jpg',
  'telescope-accessories': '/images/products/celestron-lens-cleaning-kit-0.jpg',
  'stargazing-gear': '/images/products/celestron-cometron-7x50-astronomy-binoculars-0.jpg',
  'space-decor': '/images/products/3d-printed-moon-lamp-16-colors-0.jpg',
  'storage-organization': '/images/products/waterproof-telescope-cover-with-drawstring-0.jpg',
  'kids-education': '/images/products/solar-system-flash-cards-for-kids-0.jpg',
};

export default function CategoryGrid() {
  const featured = CATEGORIES;

  return (
    <section className="section-padding relative z-10">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">Explore By Category</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold text-starlight">Find Your Cosmic Path</h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featured.map((cat, idx) => (
            <motion.div
              key={cat.slug}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: idx * 0.1 }}
            >
              <Link href={`/shop/${cat.slug}`} className="group relative block overflow-hidden rounded-lg h-80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CATEGORY_IMAGES[cat.slug] || cat.image}
                  alt={cat.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-cosmic via-cosmic/50 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-end p-6">
                  <h3 className="font-display text-xl font-bold text-starlight mb-2 group-hover:gold-text transition-all">
                    {cat.name}
                  </h3>
                  <p className="text-silver/70 text-sm leading-relaxed mb-3 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    {cat.description.slice(0, 80)}...
                  </p>
                  <span className="text-gold text-sm font-medium flex items-center gap-1">
                    Shop Now
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="transition-transform group-hover:translate-x-1">
                      <path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
                <div className="absolute inset-0 border border-gold/0 group-hover:border-gold/30 rounded-lg transition-all duration-500" />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
