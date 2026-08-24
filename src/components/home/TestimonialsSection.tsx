'use client';

import { motion } from 'framer-motion';
import { Star, Quote } from 'lucide-react';

const TESTIMONIALS = [
  {
    name: 'Sarah M.',
    location: 'Boulder, CO',
    rating: 5,
    text: 'The Astronomy Starter Kit exceeded my expectations. The star map alone is worth the price. My kids and I have had the best time learning constellations together.',
    product: 'Astronomy Starter Kit',
  },
  {
    name: 'James T.',
    location: 'Portland, OR',
    rating: 5,
    text: 'As a long-time stargazer, I appreciate the quality of the Advanced Observer Kit. The lens cleaning kit is professional grade and the storage case is excellent.',
    product: 'Advanced Observer Kit',
  },
  {
    name: 'Emily R.',
    location: 'Austin, TX',
    rating: 5,
    text: 'The Moon Lamp is absolutely stunning. It has become the centerpiece of my reading nook. The quality and detail are incredible for the price.',
    product: 'Moon Lamp 3D Printed',
  },
];

export default function TestimonialsSection() {
  return (
    <section className="section-padding relative z-10 bg-deep-navy/30">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">Customer Stories</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold text-starlight">From Our Community</h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, idx) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.12 }}
              className="glass-card rounded-lg p-8 relative hover-glow"
            >
              <Quote size={32} className="text-gold/20 absolute top-4 right-4" />
              <div className="flex gap-1 mb-4">
                {Array.from({ length: t.rating }).map((_, i) => (
                  <Star key={i} size={16} className="text-gold fill-gold" />
                ))}
              </div>
              <p className="text-silver/70 text-sm leading-relaxed mb-6 italic">&ldquo;{t.text}&rdquo;</p>
              <div className="border-t border-silver/10 pt-4">
                <p className="text-starlight font-medium text-sm">{t.name}</p>
                <p className="text-silver/40 text-xs">{t.location}</p>
                <p className="text-gold/60 text-xs mt-1">Verified Purchase: {t.product}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
