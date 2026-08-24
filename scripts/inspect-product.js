const path = require('path');
const p = require(path.join(__dirname, '..', 'src', 'data', 'products.json'));
console.log(JSON.stringify(p[0], null, 2));
console.log('\n--- Sample 5 ---');
p.slice(0, 5).forEach(x => {
  console.log(x.slug + ' | ' + x.title + ' | ' + x.subcategory + ' | ' + x.category);
  console.log('  desc: ' + (x.description || '').substring(0, 100));
  console.log('  tags: ' + JSON.stringify(x.tags || []));
  console.log('  specs: ' + JSON.stringify(x.specifications || {}).substring(0, 200));
});
