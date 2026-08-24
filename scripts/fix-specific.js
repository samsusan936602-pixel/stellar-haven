/**
 * Fix Custom Star Map Print images + check/fix category images.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8')
);
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0 Safari/537.36',
        Accept: 'text/html,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 12000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data));
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

function getImageSize(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5) };
      }
      const length = buf.readUInt16BE(offset + 2);
      offset += 2 + length;
    }
  }
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf[0] === 0x52 && buf[1] === 0x49) {
    if (buf.slice(12, 16).toString() === 'VP8X') {
      return { width: (buf.readUInt32BE(24) & 0x3fff) + 1, height: (buf.readUInt32BE(27) & 0x3fff) + 1 };
    }
    if (buf.slice(12, 16).toString() === 'VP8 ') {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (buf.slice(12, 16).toString() === 'VP8L') {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      return { width: 1 + ((b1 & 0x3f) << 8 | b0), height: 1 + ((b3 & 0x0f) << 10 | b2 << 2 | (b1 & 0xc0) >> 6) };
    }
  }
  return null;
}

function downloadImage(url, dest) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0 Safari/537.36',
        Accept: 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        downloadImage(newUrl, dest).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isWebp = buf[0] === 0x52 && buf[1] === 0x49;
        if (!isJpeg && !isPng && !isWebp) { reject(new Error('Not image')); return; }
        if (buf.length < 25000) { reject(new Error('Too small: ' + buf.length)); return; }
        fs.writeFileSync(dest, buf);
        const dims = getImageSize(dest);
        if (dims) {
          const minDim = Math.min(dims.width, dims.height);
          const ratio = dims.width / dims.height;
          if (minDim < 300 || ratio > 2.0 || ratio < 0.5) {
            fs.unlinkSync(dest);
            reject(new Error('Bad dims: ' + dims.width + 'x' + dims.height + ' ratio=' + Math.round(ratio*100)/100));
            return;
          }
        }
        resolve(buf.length);
      });
    }).on('error', reject).on('timeout', () => reject(new Error('download timeout')));
  });
}

function extractMurls(html) {
  const decoded = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const images = [];
  const re = /"murl":"(https?:\/\/[^"]+)"/g;
  let m;
  while ((m = re.exec(decoded)) !== null) {
    const url = m[1].replace(/\\u002f/gi, '/');
    if (
      !url.includes('icon') && !url.includes('logo') && !url.includes('svg') &&
      !url.includes('gif') && !url.includes('bing.com') && !url.includes('microsoft.com') &&
      !url.includes('wikipedia.org') && !url.includes('pinimg.com') &&
      (url.endsWith('.jpg') || url.endsWith('.jpeg') || url.endsWith('.png') || url.endsWith('.webp') ||
        url.match(/\.(jpg|jpeg|png|webp)(\?|$)/i))
    ) {
      images.push(url);
    }
  }
  return [...new Set(images)];
}

async function searchBing(query) {
  try {
    const url = 'https://cn.bing.com/images/search?q=' + encodeURIComponent(query) +
      '&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR&first=1';
    const html = await fetchUrl(url);
    return extractMurls(html);
  } catch { return []; }
}

async function fixProduct(slug, queries) {
  const p = PRODUCTS.find(x => x.slug === slug);
  if (!p) { console.log(slug + ': NOT FOUND'); return; }

  process.stdout.write(slug + ': ');

  // Delete old images
  p.images.forEach(img => {
    const fp = path.join(OUT_DIR, path.basename(img));
    try { fs.unlinkSync(fp); } catch (_) {}
  });
  p.images = [];

  let candidates = [];
  for (const q of queries) {
    if (candidates.length >= 10) break;
    candidates = candidates.concat(await searchBing(q));
    candidates = [...new Set(candidates)];
    await new Promise(r => setTimeout(r, 600));
  }

  // Also try without aspect-square
  if (candidates.length < 5) {
    try {
      const url2 = 'https://cn.bing.com/images/search?q=' + encodeURIComponent(queries[0]) + '&qft=+filterui:photo-photo&form=IRFLTR&first=1';
      const html2 = await fetchUrl(url2);
      candidates = candidates.concat(extractMurls(html2));
      candidates = [...new Set(candidates)];
    } catch {}
  }

  const localImages = [];
  for (const candUrl of candidates) {
    if (localImages.length >= 2) break;
    const ext = candUrl.match(/\.(jpg|jpeg|png|webp)/i)
      ? '.' + candUrl.match(/\.(jpg|jpeg|png|webp)/i)[1].toLowerCase().replace('jpeg', 'jpg')
      : '.jpg';
    const filename = slug + '-' + localImages.length + ext;
    const dest = path.join(OUT_DIR, filename);
    try {
      const sz = await downloadImage(candUrl, dest);
      localImages.push('/images/products/' + filename);
      process.stdout.write('OK(' + Math.round(sz / 1024) + 'KB) ');
    } catch (e) {
      process.stdout.write('x(' + e.message + ') ');
      try { fs.unlinkSync(dest); } catch (_) {}
    }
  }

  if (localImages.length > 0) {
    p.images = localImages;
    console.log('=> ' + localImages.length + ' images');
  } else {
    console.log('FAILED');
  }

  fs.writeFileSync(
    path.join(__dirname, '..', 'src', 'data', 'products.json'),
    JSON.stringify(PRODUCTS, null, 2)
  );
}

async function main() {
  // 1. Fix Custom Star Map Print
  console.log('=== Fix Custom Star Map Print ===');
  await fixProduct('custom-star-map-print', [
    'custom star map print framed',
    'personalized star map poster',
    'star map print night sky poster',
    'custom star chart print',
    'star map print product',
  ]);

  // 2. Check category images
  console.log('\n=== Check Category Images ===');
  const catImages = [
    'public/images/cat-stargazing-kits.jpg',
    'public/images/cat-telescope-accessories.jpg',
    'public/images/cat-stargazing-gear.jpg',
    'public/images/cat-space-decor.jpg',
    'public/images/cat-storage-organization.jpg',
    'public/images/cat-kids-education.jpg',
  ];
  catImages.forEach(f => {
    const full = path.join(__dirname, '..', f);
    if (fs.existsSync(full)) {
      const sz = fs.statSync(full).size;
      const dims = getImageSize(full);
      console.log(f + ': ' + Math.round(sz/1024) + 'KB ' + (dims ? dims.width + 'x' + dims.height : 'NO_DIMS'));
    } else {
      console.log(f + ': MISSING');
    }
  });

  console.log('\nDONE');
}

main().catch(console.error);
