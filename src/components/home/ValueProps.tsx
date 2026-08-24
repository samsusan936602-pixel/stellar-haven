'use client';

import { motion } from 'framer-motion';
import { Award, BookOpen, Headphones } from 'lucide-react';

const VALUES = [
  {
    icon: Award,
    title: 'Quality Crafted',
    description: 'Every product is selected for durability, precision, and premium feel. We stand behind everything we sell.',
  },
  {
    icon: BookOpen,
    title: 'Educational Focus',
    description: 'More than products — we provide knowledge. Each purchase includes guides and resources to deepen your understanding.',
  },
  {
    icon: Headphones,
    title: 'Lifetime Support',
    description: 'Our team of astronomy enthusiasts is always here to help. Questions about gear, observing, or anything cosmic — just ask.',
  },
];

export default function ValueProps() {
  return (
    <section className="section-padding relative z-10">
      <div className="container-custom">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {VALUES.map((val, idx) => (
            <motion.div
              key={val.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: idx * 0.15 }}
              className="glass-card rounded-lg p-8 text-center hover-glow"
            >
              <div className="inline-flex p-4 rounded-full bg-gold/10 mb-6">
                <val.icon size={28} className="text-gold" />
              </div>
              <h3 className="font-display text-xl font-bold text-starlight mb-3">{val.title}</h3>
              <p className="text-silver/60 text-sm leading-relaxed">{val.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
