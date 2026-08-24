'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Award, BookOpen, Headphones, Star } from 'lucide-react';

export default function AboutClient() {
  return (
    <div className="pt-24 pb-20 min-h-screen">
      {/* Hero */}
      <section className="section-padding relative">
        <div className="container-custom text-center max-w-3xl">
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-4"
          >
            Our Story
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl md:text-6xl font-bold text-starlight mb-6"
          >
            Bringing The Cosmos<br />Closer To Home
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-silver/70 text-lg leading-relaxed"
          >
            Stellar Haven was founded by a community of astronomy enthusiasts who believe that the universe
            should be accessible to everyone. We curate premium accessories, educational materials, and
            decor that transform stargazing from a hobby into a lifelong passion.
          </motion.p>
        </div>
      </section>

      {/* Stats */}
      <section className="section-padding">
        <div className="container-custom">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { value: '10K+', label: 'Happy Stargazers' },
              { value: '102', label: 'Premium Products' },
              { value: '4.8★', label: 'Average Rating' },
              { value: '30+', label: 'Countries Shipped' },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass-card rounded-lg p-6 text-center"
              >
                <p className="font-display text-3xl md:text-4xl font-bold text-gold mb-1">{stat.value}</p>
                <p className="text-silver/60 text-sm">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="section-padding">
        <div className="container-custom">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-starlight text-center mb-12">What We Believe</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Award, title: 'Quality First', desc: 'Every product is tested and selected for durability, precision, and premium feel. We stand behind everything we sell.' },
              { icon: BookOpen, title: 'Knowledge For All', desc: 'More than products — we provide educational resources. Each purchase includes guides to deepen your understanding.' },
              { icon: Headphones, title: 'Lifetime Support', desc: 'Our team of astronomy enthusiasts is always here to help with gear questions, observing tips, or anything cosmic.' },
            ].map((val, i) => (
              <motion.div
                key={val.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
                className="glass-card rounded-lg p-8"
              >
                <div className="w-14 h-14 rounded-full bg-gold/10 flex items-center justify-center mb-4">
                  <val.icon size={28} className="text-gold" />
                </div>
                <h3 className="font-display text-xl font-bold text-starlight mb-3">{val.title}</h3>
                <p className="text-silver/60 leading-relaxed">{val.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section-padding text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass-card rounded-lg p-12 max-w-2xl mx-auto"
        >
          <Star size={32} className="text-gold mx-auto mb-4" />
          <h2 className="font-display text-2xl md:text-3xl font-bold text-starlight mb-4">
            Ready To Explore?
          </h2>
          <p className="text-silver/60 mb-8">
            Browse our collection and start your cosmic journey today.
          </p>
          <Link href="/shop" className="btn-gold">Explore Collection</Link>
        </motion.div>
      </section>
    </div>
  );
}
