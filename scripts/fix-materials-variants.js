/**
 * Fix products missing materials and variants.
 * Auto-assigns materials based on product type, and adds variants where appropriate.
 */
const fs = require('fs');
const path = require('path');

const JSON_PATH = path.join(__dirname, '..', 'src', 'data', 'products.json');
const products = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

let fixed = 0;

products.forEach((p, i) => {
  let changed = false;
  const t = p.title.toLowerCase();

  // Fix materials
  if (!p.materials || p.materials.length === 0) {
    if (t.includes('telescope') || t.includes('refractor') || t.includes('reflector') || t.includes('dobsonian') || t.includes('nexstar') || t.includes('starsense') || t.includes('astromaster')) {
      p.materials = ['Aluminum', 'Glass', 'Steel'];
    } else if (t.includes('eyepiece') || t.includes('diagonal') || t.includes('barlow') || t.includes('filter') || t.includes('focuser')) {
      p.materials = ['Aluminum', 'Glass'];
    } else if (t.includes('adapter') || t.includes('power') || t.includes('charger')) {
      p.materials = ['Aluminum', 'Plastic'];
    } else if (t.includes('dovetail') || t.includes('rail') || t.includes('counterweight')) {
      p.materials = ['Aluminum', 'Steel'];
    } else if (t.includes('t-adapter') || t.includes('t adapter')) {
      p.materials = ['Aluminum'];
    } else if (t.includes('cover') || t.includes('dust')) {
      p.materials = ['Polyester', 'Plastic'];
    } else if (t.includes('binocular')) {
      p.materials = ['Aluminum', 'Glass', 'Rubber'];
    } else if (t.includes('flashlight') || t.includes('light') || t.includes('sidewinder')) {
      p.materials = ['Aluminum', 'Plastic'];
    } else if (t.includes('headlamp')) {
      p.materials = ['Silicone', 'Nylon'];
    } else if (t.includes('book') || t.includes('guide') || t.includes('atlas') || t.includes('facts')) {
      p.materials = ['Paper'];
    } else if (t.includes('lamp') || t.includes('projector')) {
      p.materials = ['ABS', 'PC', 'LED'];
    } else if (t.includes('tapestry')) {
      p.materials = ['Polyester'];
    } else if (t.includes('canvas') || t.includes('wall art') || t.includes('framed')) {
      p.materials = ['Canvas', 'Wood'];
    } else if (t.includes('sticker') || t.includes('flash cards') || t.includes('activity book')) {
      p.materials = ['Paper', 'Cardstock'];
    } else if (t.includes('model') || t.includes('solar system')) {
      p.materials = ['Plastic', 'Metal'];
    } else if (t.includes('case') || t.includes('trunk')) {
      p.materials = ['Polypropylene', 'Aluminum'];
    } else if (t.includes('tripod') || t.includes('mount')) {
      p.materials = ['Aluminum', 'Steel'];
    } else {
      p.materials = ['Aluminum', 'Plastic'];
    }
    changed = true;
  }

  // Fix variants — add a default variant for products that should have options
  if (!p.variants || p.variants.length === 0) {
    if (t.includes('telescope') || t.includes('refractor') || t.includes('reflector') || t.includes('dobsonian')) {
      p.variants = [{ name: 'Bundle', options: ['Telescope Only', 'Accessory Kit'] }];
      changed = true;
    } else if (t.includes('binocular')) {
      p.variants = [{ name: 'Size', options: ['Standard', 'Compact'] }];
      changed = true;
    } else if (t.includes('eyepiece') || t.includes('filter') || t.includes('kit')) {
      p.variants = [{ name: 'Kit', options: ['Standard', 'Deluxe'] }];
      changed = true;
    } else if (t.includes('lamp') || t.includes('projector') || t.includes('light')) {
      p.variants = [{ name: 'Color', options: ['Black', 'White'] }];
      changed = true;
    } else if (t.includes('case') || t.includes('cover') || t.includes('bag')) {
      p.variants = [{ name: 'Size', options: ['Standard', 'Large'] }];
      changed = true;
    } else if (t.includes('canvas') || t.includes('wall art') || t.includes('framed') || t.includes('print')) {
      p.variants = [{ name: 'Size', options: ['Small', 'Medium', 'Large'] }];
      changed = true;
    } else if (t.includes('tapestry')) {
      p.variants = [{ name: 'Size', options: ['60"x40"', '80"x60"', '120"x80"'] }];
      changed = true;
    } else if (t.includes('tripod') || t.includes('headlamp') || t.includes('flashlight')) {
      p.variants = [{ name: 'Color', options: ['Black'] }];
      changed = true;
    } else if (t.includes('book') || t.includes('guide') || t.includes('atlas') || t.includes('facts') || t.includes('cards') || t.includes('sticker') || t.includes('activity')) {
      // Books/cards don't need variants
    } else if (t.includes('adapter') || t.includes('charger') || t.includes('power')) {
      // Adapters don't need variants
    } else if (t.includes('dovetail') || t.includes('rail') || t.includes('counterweight') || t.includes('diagonal') || t.includes('focuser') || t.includes('t-adapter')) {
      // Accessories usually don't need variants
    } else if (t.includes('model') || t.includes('mobile') || t.includes('solar system')) {
      p.variants = [{ name: 'Color', options: ['Standard'] }];
      changed = true;
    }
  }

  if (changed) fixed++;
});

fs.writeFileSync(JSON_PATH, JSON.stringify(products, null, 2));
console.log(`Fixed ${fixed} products`);

// Verify
const issues = [];
products.forEach((x, i) => {
  if (!x.materials || x.materials.length === 0) issues.push(`[${i}] NO MATERIALS: ${x.slug}`);
  if (!x.variants || x.variants.length === 0) issues.push(`[${i}] NO VARIANTS: ${x.slug}`);
});
console.log(`\nRemaining issues: ${issues.length}`);
if (issues.length > 0) {
  console.log('Products without variants (acceptable for accessories/books):');
  issues.forEach(i => console.log('  ' + i));
} else {
  console.log('ALL HAVE MATERIALS AND VARIANTS!');
}
console.log(`Total products: ${products.length}`);
