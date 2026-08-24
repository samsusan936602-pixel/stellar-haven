const path = require('path');
const p = require(path.join(__dirname, '..', 'src', 'data', 'products.json'));

// Check sourceUrl patterns
const urls = p.map(x => x.sourceUrl).filter(Boolean);
console.log('Products with sourceUrl:', urls.length);
console.log('Sample URLs:');
urls.slice(0, 10).forEach(u => console.log('  ' + u));

// Check unique domains
const domains = [...new Set(urls.map(u => { try { return new URL(u).hostname; } catch { return 'invalid'; } }))];
console.log('\nDomains:', domains);

// Products without sourceUrl
const noUrl = p.filter(x => !x.sourceUrl);
console.log('\nProducts without sourceUrl:', noUrl.length);
noUrl.slice(0, 5).forEach(x => console.log('  ' + x.slug));
