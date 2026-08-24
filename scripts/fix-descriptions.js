/**
 * Fix all product descriptions to be clean, complete, and professional.
 * Removes garbage brand formatting, truncation, and incomplete specs.
 */
const fs = require('fs');
const path = require('path');

const JSON_PATH = path.join(__dirname, '..', 'src', 'data', 'products.json');
const products = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

// Clean description: remove "Brand: Brand: X" duplicates, fix whitespace, remove tabs/newlines
function cleanDesc(desc, specs, title) {
  // Build a clean description from title + key specs
  const specEntries = Object.entries(specs).filter(([k, v]) => {
    if (!v || !v.trim()) return false;
    if (v === k) return false;
    if (v.includes('\n') || v.includes('\t')) return false;
    if (v.length > 80) return false;
    return true;
  });

  const specStr = specEntries.map(([k, v]) => `${k}: ${v}`).join('. ');
  let clean = `${title}. ${specStr}.`;

  // Clean up multiple spaces, tabs, newlines
  clean = clean.replace(/[\t\n\r]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  // Remove "Brand: Brand: X" -> "Brand: X"
  clean = clean.replace(/Brand:\s*Brand:\s*/g, 'Brand: ');
  // Remove "by\n\t\tAuthor" patterns
  clean = clean.replace(/Brand:\s*by\s+/g, 'Brand: ');
  // Remove "‎" invisible chars
  clean = clean.replace(/[\u200E\u200F\u202A-\u202E]/g, '');
  // Truncate if too long
  if (clean.length > 300) {
    clean = clean.substring(0, 297).trim() + '...';
  }

  return clean;
}

// Also clean specs
function cleanSpecs(specs) {
  const cleaned = {};
  Object.entries(specs).forEach(([k, v]) => {
    if (!v || !v.trim()) return;
    // Clean value
    let val = v.replace(/[\t\n\r]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    // Remove invisible chars
    val = val.replace(/[\u200E\u200F\u202A-\u202E]/g, '');
    // Skip if value equals key or is garbage
    if (val === k || val.toLowerCase() === k.toLowerCase()) return;
    if (val.startsWith('by ') || val.includes('\n')) {
      // Extract actual name from "by\n\t\tAuthor Name"
      const match = val.match(/by\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/);
      if (match) val = match[1];
      else return;
    }
    if (val.length > 80) val = val.substring(0, 77) + '...';
    cleaned[k] = val;
  });
  return cleaned;
}

let fixed = 0;
products.forEach((p, i) => {
  const oldDesc = p.description;
  const oldSpecs = p.specifications;

  // Clean specs
  p.specifications = cleanSpecs(oldSpecs);

  // Clean description
  p.description = cleanDesc(p.description, p.specifications, p.title);
  p.shortDescription = p.description.substring(0, 120).replace(/\s+\S*$/, '') + '...';

  if (p.description !== oldDesc) fixed++;
});

fs.writeFileSync(JSON_PATH, JSON.stringify(products, null, 2));
console.log(`Fixed ${fixed} product descriptions`);

// Verify
const issues = [];
products.forEach((p, i) => {
  const d = p.description;
  if (d.length < 50) issues.push(`[${i}] SHORT DESC (${d.length}): ${p.slug}: ${d}`);
  if (d.includes('\n') || d.includes('\t')) issues.push(`[${i}] WHITESPACE: ${p.slug}`);
  if (/Brand:\s*Brand:/.test(d)) issues.push(`[${i}] DUP BRAND: ${p.slug}`);
  if (/[\u200E\u200F\u202A-\u202E]/.test(d)) issues.push(`[${i}] INVISIBLE CHARS: ${p.slug}`);
  if (d.includes('undefined')) issues.push(`[${i}] UNDEFINED: ${p.slug}`);

  // Check specs
  Object.entries(p.specifications).forEach(([k, v]) => {
    if (!v || !v.trim()) issues.push(`[${i}] EMPTY SPEC ${k}: ${p.slug}`);
    if (v === k) issues.push(`[${i}] SPEC=KEY ${k}: ${p.slug}`);
    if (v.includes('\n') || v.includes('\t')) issues.push(`[${i}] SPEC WHITESPACE ${k}: ${p.slug}`);
  });
});

console.log(`\nRemaining issues: ${issues.length}`);
issues.forEach(i => console.log('  ' + i));
if (issues.length === 0) console.log('ALL DESCRIPTIONS CLEAN!');

// Show sample
console.log('\nSample descriptions:');
[0, 10, 23, 49, 60, 68].forEach(i => {
  console.log(`  [${i}] ${products[i].slug.substring(0, 35)}: ${products[i].description}`);
});
