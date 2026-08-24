const fs = require('fs');
const path = require('path');
const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));

// Variant templates by subcategory — each gets contextually appropriate variants
const VARIANT_MAP = {
  // Lens Care
  'lens-care': [
    { name: 'Kit Size', options: ['Travel Size', 'Full Kit'] },
    { name: 'Quantity', options: ['Single', '3-Pack'] },
  ],
  'lens-storage': [
    { name: 'Size', options: ['Small', 'Medium', 'Large'] },
    { name: 'Color', options: ['Black', 'Silver'] },
  ],
  'telescope-organization': [
    { name: 'Mount Type', options: ['Universal', 'Dobsonian', 'EQ'] },
    { name: 'Color', options: ['Black', 'Silver'] },
  ],
  // Star Maps
  'star-maps': [
    { name: 'Size', options: ['18"x24"', '24"x36"', '36"x48"'] },
    { name: 'Finish', options: ['Matte', 'Glossy'] },
  ],
  // Journals
  'journals': [
    { name: 'Cover', options: ['Hardcover', 'Softcover'] },
    { name: 'Color', options: ['Midnight Blue', 'Starlight White', 'Cosmic Black'] },
  ],
  // Field Accessories
  'field-accessories': [
    { name: 'Color', options: ['Black', 'Red'] },
    { name: 'Size', options: ['Standard', 'Compact'] },
  ],
  // Moon Display
  'moon-display': [
    { name: 'Size', options: ['4.7"', '5.9"', '7"', '8"'] },
    { name: 'Color Temperature', options: ['Warm White', 'Cool White', 'Adjustable'] },
  ],
  // Star Charts Wall Art
  'star-charts': [
    { name: 'Size', options: ['12"x16"', '18"x24"', '24"x36"'] },
    { name: 'Frame', options: ['Unframed', 'Black Wood', 'Silver Metal'] },
  ],
  // Space Room Decor
  'space-room-decor': [
    { name: 'Size', options: ['Small', 'Medium', 'Large'] },
    { name: 'Color', options: ['Black', 'Silver', 'Gold'] },
  ],
  // Storage
  'equipment-cases': [
    { name: 'Size', options: ['Compact', 'Standard', 'Large'] },
    { name: 'Color', options: ['Black', 'Silver', 'Navy'] },
  ],
  'collection-storage': [
    { name: 'Capacity', options: ['Small', 'Medium', 'Large'] },
    { name: 'Finish', options: ['Espresso', 'Natural', 'Black'] },
  ],
  // Kids Education
  'learning-tools': [
    { name: 'Age Group', options: ['3-5 years', '6-8 years', '9-12 years'] },
    { name: 'Bundle', options: ['Single Pack', 'Double Pack'] },
  ],
  'classroom-style': [
    { name: 'Size', options: ['Standard', 'Jumbo'] },
    { name: 'Lamination', options: ['Laminated', 'Non-laminated'] },
  ],
};

// Product-specific variant overrides (for products needing unique variants)
const PRODUCT_VARIANTS = {
  'telescope-dust-cover-set': [{ name: 'Aperture Size', options: ['1.25"', '2"', '2.5"', '3"'] }],
  'premium-eyepiece-case': [{ name: 'Capacity', options: ['8-slot', '12-slot'] }],
  'telescope-balance-weight-kit': [{ name: 'Weight Set', options: ['2lb+3lb', '3lb+5lb', '2lb+3lb+5lb'] }],
  'custom-star-map-print': [{ name: 'Size', options: ['12"x16"', '18"x24"', '24"x36"'] }, { name: 'Style', options: ['Classic', 'Minimalist', 'Vintage'] }],
  'personalized-star-map-framed': [{ name: 'Size', options: ['12"x16"', '18"x24"', '24"x36"'] }, { name: 'Frame', options: ['Black Wood', 'White Wood', 'Silver Metal'] }],
  'moon-lamp-3d-printed': [{ name: 'Size', options: ['3.5"', '4.7"', '5.9"', '7.1"'] }, { name: 'Color Mode', options: ['Warm White', 'Cool White', 'RGB'] }],
  'levitating-moon-lamp': [{ name: 'Size', options: ['5.5"', '7"'] }, { name: 'Base Finish', options: ['Black', 'Silver', 'Wood'] }],
  'galaxy-projector-light': [{ name: 'Coverage', options: ['300 sq ft', '500 sq ft', '800 sq ft'] }, { name: 'Modes', options: ['10 modes', '16 modes'] }],
  'nebula-area-rug': [{ name: 'Size', options: ['4"x6"', '5"x7"', '6"x9"'] }],
  'solar-system-model-set': [{ name: 'Scale', options: ['Desktop', 'Classroom'] }],
  'galaxy-triptych-wall-art': [{ name: 'Panel Size', options: ['12"x16" each', '16"x24" each', '20"x30" each'] }],
  'space-themed-throw-pillow-set': [{ name: 'Size', options: ['16"x16"', '18"x18"', '20"x20"'] }],
  'cosmic-wall-clock': [{ name: 'Diameter', options: ['10"', '12"', '14"'] }],
  'warm-observation-gloves': [{ name: 'Size', options: ['S/M', 'L/XL'] }],
  'observation-chair': [{ name: 'Height', options: ['Adjustable 18-24"', 'Adjustable 24-32"'] }],
  'field-tripod-for-binoculars': [{ name: 'Max Height', options: ['48"', '55"', '65"'] }],
  'red-light-flashlight-pro': [{ name: 'Brightness', options: ['Single Mode', '3-Mode Adjustable'] }],
  'headlamp-red-light-mode': [{ name: 'Battery', options: ['USB Rechargeable', 'AAA'] }],
  'telescope-hard-case': [{ name: 'Tube Length', options: ['Up to 24"', 'Up to 36"', 'Up to 48"'] }],
  'compact-travel-bag': [{ name: 'Capacity', options: ['25L', '35L', '45L'] }],
  'waterproof-gear-bag': [{ name: 'Capacity', options: ['40L', '60L', '80L'] }],
  'telescope-tube-case': [{ name: 'Length', options: ['24"', '30"', '36"', '42"'] }],
  'accessory-backpack-pro': [{ name: 'Capacity', options: ['25L', '35L', '45L'] }],
  'collection-display-cabinet': [{ name: 'Size', options: ['24"x32"', '30"x40"'] }],
  'poster-storage-tube': [{ name: 'Length', options: ['24"', '30"', '36"', '40"'] }],
  'classroom-astronomy-kit': [{ name: 'Class Size', options: ['15 students', '30 students', '45 students'] }],
  'educational-wall-poster-set': [{ name: 'Set Size', options: ['3 posters', '5 posters', '10 posters'] }],
  'nebula-print-collection': [{ name: 'Set Size', options: ['3 prints', '5 prints', '7 prints'] }],
  'moon-phase-wall-art': [{ name: 'Set Size', options: ['4 prints', '8 prints'] }],
};

let updated = 0;
PRODUCTS.forEach(p => {
  // Skip if already has variants
  if (p.variants && p.variants.length > 0) return;

  // Check for product-specific variants first
  if (PRODUCT_VARIANTS[p.slug]) {
    p.variants = PRODUCT_VARIANTS[p.slug];
    updated++;
    return;
  }

  // Use subcategory-based variants
  const subVariants = VARIANT_MAP[p.subcategory];
  if (subVariants) {
    // Pick 1-2 variants appropriate for the product
    p.variants = subVariants.slice(0, 2);
    updated++;
  } else {
    // Fallback: generic variants
    p.variants = [
      { name: 'Size', options: ['Standard', 'Large'] },
      { name: 'Color', options: ['Black', 'Silver'] },
    ];
    updated++;
  }
});

fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));

// Verify
let noVariants = 0;
let hasVariants = 0;
PRODUCTS.forEach(p => {
  if (!p.variants || p.variants.length === 0) noVariants++;
  else hasVariants++;
});

console.log('Updated:', updated, 'products');
console.log('Has variants:', hasVariants, '/', PRODUCTS.length);
console.log('No variants:', noVariants, '/', PRODUCTS.length);

// Show sample
console.log('\n=== SAMPLE (products 15-25) ===');
PRODUCTS.slice(15, 25).forEach(p => {
  console.log(p.slug, '=>', JSON.stringify(p.variants));
});
