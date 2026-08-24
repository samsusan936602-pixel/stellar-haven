const fs = require('fs');
const path = require('path');
const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));

let noVariants = 0;
let hasVariants = 0;
let noSpecs = 0;
let hasSpecs = 0;
let issues = [];

PRODUCTS.forEach(x => {
  // Check variants
  if (!x.variants || x.variants.length === 0) {
    noVariants++;
    issues.push('NO_VARIANT: ' + x.slug + ' | ' + x.title);
  } else {
    hasVariants++;
    x.variants.forEach(v => {
      if (!v.options || v.options.length === 0) {
        issues.push('EMPTY_OPTIONS: ' + x.slug);
      }
    });
  }
  // Check specifications
  if (!x.specifications || Object.keys(x.specifications).length === 0) {
    noSpecs++;
    issues.push('NO_SPECS: ' + x.slug);
  } else {
    hasSpecs++;
  }
  // Check description
  if (!x.description || x.description.length < 20) {
    issues.push('SHORT_DESC: ' + x.slug + ' (len=' + (x.description||'').length + ')');
  }
  // Check materials
  if (!x.materials || x.materials.length === 0) {
    issues.push('NO_MATERIALS: ' + x.slug);
  }
});

console.log('=== AUDIT REPORT ===');
console.log('Total products:', PRODUCTS.length);
console.log('');
console.log('Variants:');
console.log('  Has variants:', hasVariants, '/', PRODUCTS.length);
console.log('  No variants:', noVariants, '/', PRODUCTS.length);
console.log('');
console.log('Specifications:');
console.log('  Has specs:', hasSpecs, '/', PRODUCTS.length);
console.log('  No specs:', noSpecs, '/', PRODUCTS.length);
console.log('');
console.log('Issues found:', issues.length);
issues.forEach(i => console.log('  ' + i));

// Show sample products with their variants and specs
console.log('');
console.log('=== SAMPLE PRODUCTS (first 10) ===');
PRODUCTS.slice(0, 10).forEach(p => {
  console.log('');
  console.log('Slug:', p.slug);
  console.log('  Title:', p.title);
  console.log('  Variants:', JSON.stringify(p.variants));
  console.log('  Specs:', JSON.stringify(p.specifications));
  console.log('  Materials:', JSON.stringify(p.materials));
  console.log('  Image[0]:', p.images[0] ? p.images[0].substring(0, 80) : 'NONE');
});
