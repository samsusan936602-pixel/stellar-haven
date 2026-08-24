'use client';

import { motion } from 'framer-motion';

import { BookOpen, Telescope, Star, Moon, Globe, Sparkles } from 'lucide-react';

const ARTICLES = [
  { icon: Star, title: 'Getting Started With Stargazing', excerpt: 'A beginner\'s guide to your first night under the stars — what to bring, where to go, and what to look for.', time: '8 min read', category: 'Beginner' },
  { icon: Telescope, title: 'Understanding Your Telescope', excerpt: 'Learn the basics of telescope types, magnification, and how to choose the right one for your needs.', time: '12 min read', category: 'Equipment' },
  { icon: Moon, title: 'Lunar Observation Guide', excerpt: 'Track moon phases, identify surface features, and plan your lunar observation sessions.', time: '6 min read', category: 'Observing' },
  { icon: Globe, title: 'Planetary Observation Tips', excerpt: 'When and how to observe Jupiter, Saturn, Mars, and Venus for the best views.', time: '10 min read', category: 'Observing' },
  { icon: BookOpen, title: 'Constellation Identification', excerpt: 'Learn to navigate the night sky and identify major constellations throughout the year.', time: '15 min read', category: 'Beginner' },
  { icon: Sparkles, title: 'Deep Sky Objects Guide', excerpt: 'Discover nebulae, galaxies, and star clusters — the jewels of the deep sky.', time: '14 min read', category: 'Advanced' },
];

export default function LearnPage() {
  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">Knowledge Base</p>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-starlight mb-4">Learn Stargazing</h1>
          <p className="text-silver/60 max-w-2xl mx-auto">
            Guides, tips, and resources to help you explore the universe from your backyard.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ARTICLES.map((article, i) => (
            <motion.div
              key={article.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
            >
              <div className="glass-card rounded-lg p-6 block group hover-glow transition-all cursor-pointer">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center">
                    <article.icon size={24} className="text-gold" />
                  </div>
                  <span className="text-gold/60 text-xs font-mono uppercase">{article.category}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-starlight mb-2 group-hover:text-gold transition-colors">
                  {article.title}
                </h3>
                <p className="text-silver/60 text-sm leading-relaxed mb-4">{article.excerpt}</p>
                <p className="text-silver/40 text-xs">{article.time}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
