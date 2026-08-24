const path = require('path');
const fs = require('fs');
const p = require(path.join(__dirname, '..', 'src', 'data', 'products.json'));
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

const issues = [];
p.forEach(x => {
  x.images.forEach((img, idx) => {
    const fp = path.join(OUT_DIR, path.basename(img));
    if (!fs.existsSync(fp)) {
      issues.push({ slug: x.slug, title: x.title, idx, issue: 'MISSING', path: img });
    } else {
      const sz = fs.statSync(fp).size;
      if (sz < 15000) {
        issues.push({ slug: x.slug, title: x.title, idx, issue: 'TINY', size: Math.round(sz/1024) + 'KB', path: img });
      }
    }
  });
});
console.log('Issues:', issues.length);
issues.forEach(i => console.log(JSON.stringify(i)));
