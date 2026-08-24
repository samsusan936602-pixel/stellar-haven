'use client';

import { motion } from 'framer-motion';

const SCENES = [
  {
    title: 'Backyard Stargazing',
    description: 'Set up your observation station in your own backyard. With the right gear, every clear night becomes an adventure.',
    image: '/images/story-backyard.jpg',
    stat: 'Step 01',
  },
  {
    title: 'Family Discovery',
    description: 'Share the wonder of the cosmos with your loved ones. Our kits make astronomy accessible and exciting for all ages.',
    image: '/images/story-family.jpg',
    stat: 'Step 02',
  },
  {
    title: 'Lifetime Hobby',
    description: 'Astronomy is not a purchase — it is a journey. Build your collection, deepen your knowledge, and explore forever.',
    image: '/images/story-lifetime.jpg',
    stat: 'Step 03',
  },
];

export default function StorySection() {
  return (
    <section className="section-padding relative z-10 bg-deep-navy/30">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">The Stellar Journey</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold text-starlight">From Backyard To Beyond</h2>
        </motion.div>

        <div className="space-y-20">
          {SCENES.map((scene, idx) => (
            <motion.div
              key={scene.title}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-100px' }}
              transition={{ duration: 0.8 }}
              className={`grid grid-cols-1 lg:grid-cols-2 gap-12 items-center ${
                idx % 2 === 1 ? 'lg:grid-flow-col-dense' : ''
              }`}
            >
              <div className={idx % 2 === 1 ? 'lg:col-start-2' : ''}>
                <p className="text-gold/60 font-mono text-sm mb-2">{scene.stat}</p>
                <h3 className="font-display text-2xl md:text-3xl font-bold text-starlight mb-4">{scene.title}</h3>
                <p className="text-silver/70 text-lg leading-relaxed">{scene.description}</p>
              </div>
              <div className={`relative h-72 md:h-96 rounded-lg overflow-hidden ${idx % 2 === 1 ? 'lg:col-start-1 lg:row-start-1' : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={scene.image} alt={scene.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-cosmic/60 to-transparent" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
