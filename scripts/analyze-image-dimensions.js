/**
 * Analyze all product images: check dimensions, aspect ratio, file size.
 * Flag images that are likely NOT product photos (banners, landscapes, too wide/tall).
 */
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8')
);
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

// Read image header to get dimensions (JPEG/PNG/WebP)
function getImageSize(filePath) {
  const buf = fs.readFileSync(filePath);
  
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { width, height };
      }
      const length = buf.readUInt16BE(offset + 2);
      offset += 2 + length;
    }
  }
  
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { width, height };
  }
  
  // WebP (RIFF)
  if (buf[0] === 0x52 && buf[1] === 0x49) {
    // VP8X (extended)
    if (buf.slice(12, 16).toString() === 'VP8X') {
      const width = (buf.readUInt32BE(24) & 0x3fff) + 1;
      const height = (buf.readUInt32BE(27) & 0x3fff) + 1;
      return { width, height };
    }
    // VP8 (lossy)
    if (buf.slice(12, 16).toString() === 'VP8 ') {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      return { width, height };
    }
    // VP8L (lossless)
    if (buf.slice(12, 16).toString() === 'VP8L') {
      const b0 = buf[21];
      const b1 = buf[22];
      const b2 = buf[23];
      const b3 = buf[24];
      const width = 1 + ((b1 & 0x3f) << 8 | b0);
      const height = 1 + ((b3 & 0x0f) << 10 | b2 << 2 | (b1 & 0xc0) >> 6);
      return { width, height };
    }
  }
  
  return null;
}

const results = [];
const flagged = [];

PRODUCTS.forEach(p => {
  p.images.forEach((img, idx) => {
    const fp = path.join(OUT_DIR, path.basename(img));
    if (!fs.existsSync(fp)) {
      flagged.push({ slug: p.slug, title: p.title, idx, issue: 'MISSING', path: img });
      return;
    }
    
    const sz = fs.statSync(fp).size;
    const dims = getImageSize(fp);
    
    if (!dims) {
      flagged.push({ slug: p.slug, title: p.title, idx, issue: 'CANNOT_READ_DIMS', sizeKB: Math.round(sz/1024), path: img });
      return;
    }
    
    const aspectRatio = dims.width / dims.height;
    const minDim = Math.min(dims.width, dims.height);
    const maxDim = Math.max(dims.width, dims.height);
    
    const entry = {
      slug: p.slug,
      title: p.title,
      idx,
      width: dims.width,
      height: dims.height,
      aspectRatio: Math.round(aspectRatio * 100) / 100,
      sizeKB: Math.round(sz / 1024),
      path: img,
    };
    results.push(entry);
    
    // Storefront acceptance criteria. Content relevance still needs visual
    // review, but these checks prevent objectively unusable assets.
    const issues = [];
    if (aspectRatio > 2.0) issues.push('TOO_WIDE');
    if (aspectRatio < 0.5) issues.push('TOO_TALL');
    if (minDim < 400) issues.push('LOW_RES');
    if (sz < 30000) issues.push('SMALL_FILE');
    
    if (issues.length > 0) {
      flagged.push({ ...entry, issue: issues.join(',') });
    }
  });
});

// A product gallery must contain two distinct source files. Identical paths
// offer no second view and make a missing asset easy to overlook.
PRODUCTS.forEach(p => {
  if (p.images.length < 2) {
    flagged.push({ slug: p.slug, title: p.title, issue: 'FEWER_THAN_TWO_IMAGES' });
  } else if (new Set(p.images).size < 2) {
    flagged.push({ slug: p.slug, title: p.title, issue: 'DUPLICATE_IMAGE_PATHS', images: p.images });
  }
});

// Print all results
console.log('=== ALL IMAGES ===');
console.log('Total images:', results.length);
console.log('');

// Dimension distribution
const ratios = results.map(r => r.aspectRatio);
const square = ratios.filter(r => r >= 0.8 && r <= 1.25).length;
const wide = ratios.filter(r => r > 1.25).length;
const tall = ratios.filter(r => r < 0.8).length;
console.log('Square (0.8-1.25):', square);
console.log('Wide (>1.25):', wide);
console.log('Tall (<0.8):', tall);
console.log('');

// Resolution distribution
const res = results.map(r => Math.min(r.width, r.height));
const lowRes = res.filter(r => r < 300).length;
const midRes = res.filter(r => r >= 300 && r < 600).length;
const highRes = res.filter(r => r >= 600).length;
console.log('Low res (<300px):', lowRes);
console.log('Mid res (300-600px):', midRes);
console.log('High res (>=600px):', highRes);
console.log('');

// Flagged
console.log('=== FLAGGED (' + flagged.length + ') ===');
flagged.forEach(f => {
  console.log(JSON.stringify(f));
});

// Print all non-square for review
console.log('');
console.log('=== NON-SQUARE IMAGES (aspect ratio outside 0.8-1.25) ===');
results.filter(r => r.aspectRatio < 0.8 || r.aspectRatio > 1.25).forEach(r => {
  console.log(r.slug + ' [' + r.idx + '] ' + r.width + 'x' + r.height + ' ratio=' + r.aspectRatio + ' ' + r.sizeKB + 'KB');
});
