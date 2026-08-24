const fs = require('fs');
const path = require('path');
const JSON_PATH = path.join(__dirname, '..', 'src', 'data', 'products.json');
const products = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

const FIXES = {
  '1-25-10mm-delos-eyepiece': {
    description: 'Tele Vue 1.25" 10mm Delos Eyepiece. Premium wide-field eyepiece with 72-degree apparent field of view and 20mm eye relief. Features proprietary anti-reflection coatings for high contrast and sharp images. Ideal for lunar, planetary, and deep-sky observation.',
    specs: {'Brand':'Tele Vue','Focal Length':'10mm','Barrel':'1.25"','Apparent Field':'72 degrees','Eye Relief':'20mm','Coatings':'Multi-coated','Weight':'0.7 lbs'},
  },
  'sky-telescope-s-pocket-sky-atlas': {
    description: 'Sky & Telescope Pocket Sky Atlas by Roger W. Sinnott. Compact 80-page spiral-bound atlas featuring 10 detailed star charts covering the entire sky. Stars down to magnitude 7.6 with deep-sky objects marked. Perfect for field use at the telescope.',
    specs: {'Brand':'Sky & Telescope','Author':'Roger W. Sinnott','Pages':'80','Size':'6 x 8 inch','Binding':'Spiral-bound','Stars to Magnitude':'7.6','Charts':'10'},
  },
  '1-000-facts-about-space': {
    description: '1,000 Facts About Space by Dean Regas. A comprehensive and entertaining guide packed with fascinating facts about planets, stars, galaxies, black holes, and space exploration. Perfect for curious kids and adults. Published by National Geographic Kids.',
    specs: {'Brand':'National Geographic Kids','Author':'Dean Regas','Pages':'256','Age':'8+','Binding':'Paperback','Publisher':'National Geographic'},
  },
};

products.forEach(p => {
  const fix = FIXES[p.slug];
  if (fix) {
    p.description = fix.description;
    p.shortDescription = fix.description.substring(0, 120).replace(/\s+\S*$/, '') + '...';
    p.specifications = fix.specs;
  }
  // Also fix titles that end with "...."
  if (p.title.endsWith('....')) {
    p.title = p.title.replace(/\.+$/, '...');
  }
});

fs.writeFileSync(JSON_PATH, JSON.stringify(products, null, 2));
console.log('Fixed 3 short descriptions + cleaned titles');

// Verify
const issues = [];
products.forEach((p, i) => {
  if (p.description.length < 50) issues.push(`[${i}] SHORT: ${p.slug} (${p.description.length}ch)`);
  if (p.description.includes('\n') || p.description.includes('\t')) issues.push(`[${i}] WS: ${p.slug}`);
  if (p.title.endsWith('....')) issues.push(`[${i}] TITLE END: ${p.slug}`);
});
console.log('Remaining issues:', issues.length);
issues.forEach(i => console.log('  ' + i));
if (issues.length === 0) console.log('ALL CLEAN!');
