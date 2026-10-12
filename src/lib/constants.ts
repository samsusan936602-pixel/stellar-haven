import { Category } from './types';

export const CATEGORIES: Category[] = [
  {
    slug: 'stargazing-kits',
    name: 'Stargazing Kits',
    description: 'Everything you need to begin your cosmic journey — curated bundles for beginners, families, and advanced observers.',
    image: 'https://images.unsplash.com/photo-1465101046530-73398c7f28ca?w=800&q=80',
    subcategories: [
      { slug: 'beginner-kit', name: 'Beginner Stargazing Kit', description: 'Start your journey with essential tools' },
      { slug: 'family-kit', name: 'Family Astronomy Kit', description: 'Explore the cosmos together' },
      { slug: 'advanced-kit', name: 'Advanced Observer Kit', description: 'Premium gear for seasoned stargazers' },
    ],
  },
  {
    slug: 'telescope-accessories',
    name: 'Telescope Accessories',
    description: 'Premium care, storage, and organization tools to keep your optics performing at their best.',
    image: 'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?w=800&q=80',
    subcategories: [
      { slug: 'lens-care', name: 'Lens Care', description: 'Cleaning kits, cloths, and protective caps' },
      { slug: 'lens-storage', name: 'Lens Storage', description: 'Cases and pouches for eyepieces' },
      { slug: 'telescope-organization', name: 'Telescope Organization', description: 'Trays, organizers, and tool pouches' },
    ],
  },
  {
    slug: 'stargazing-gear',
    name: 'Stargazing Gear',
    description: 'Star maps, journals, and field accessories designed for memorable nights under the sky.',
    image: 'https://images.unsplash.com/photo-1487744480471-9ca1bca6fb7d?w=800&q=80',
    subcategories: [
      { slug: 'star-maps', name: 'Star Maps', description: 'Constellation maps and glow charts' },
      { slug: 'journals', name: 'Astronomy Journals', description: 'Observation notebooks and diaries' },
      { slug: 'field-accessories', name: 'Field Accessories', description: 'Red flashlights and clipboards' },
    ],
  },
  {
    slug: 'space-decor',
    name: 'Space Decor',
    description: 'Transform your space with lunar displays, constellation art, and cosmic room decor.',
    image: 'https://images.unsplash.com/photo-1543722530-d2c3201371e7?w=800&q=80',
    subcategories: [
      { slug: 'moon-display', name: 'Moon Display', description: 'Moon lamps and lunar models' },
      { slug: 'star-charts', name: 'Star Charts Wall Art', description: 'Custom star maps and posters' },
      { slug: 'space-room-decor', name: 'Space Room Decor', description: 'Planet models and solar system displays' },
    ],
  },
  {
    slug: 'storage-organization',
    name: 'Storage & Organization',
    description: 'Premium cases and organizers to protect your astronomy investment for years to come.',
    image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80',
    subcategories: [
      { slug: 'equipment-cases', name: 'Equipment Cases', description: 'Hard cases and travel bags' },
      { slug: 'collection-storage', name: 'Collection Storage', description: 'Book holders and poster storage' },
    ],
  },
  {
    slug: 'kids-education',
    name: 'Kids Astronomy Education',
    description: 'Inspire young minds with educational tools that spark curiosity about the universe.',
    image: 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=800&q=80',
    subcategories: [
      { slug: 'learning-tools', name: 'Learning Tools', description: 'Solar system cards and activity books' },
      { slug: 'classroom-style', name: 'Classroom Style', description: 'Educational posters and learning kits' },
    ],
  },
];

export const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'Gifts', href: '/gifts' },
  { label: 'Learn', href: '/learn' },
  { label: 'About', href: '/about' },
];

export const COMPANY = {
  name: 'KAVIRO TRADING LLC',
  slogan: 'Explore The Universe From Home',
  email: 'support@kavirotrading.com',
  phone: '',
  address: '10421 S JORDAN GATEWAY STE 1067',
  city: 'SOUTH JORDAN',
  state: 'UT',
  zip: '84095',
  country: 'United States',
  domain: 'kavirotrading.com',
  registeredOn: 'September 10, 2026',
};

export const FEATURED_PRODUCTS_SLUGS = [
  'celestron-travel-scope-70-refractor',
  'celestron-nexstar-8se-computerized',
  '3d-printed-moon-lamp-16-colors',
  'pelican-1200-waterproof-hard-case',
  'celestron-eyepiece-filter-accessory-kit',
];
