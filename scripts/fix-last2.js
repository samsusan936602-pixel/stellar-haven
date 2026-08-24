const https = require('https');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0 Safari/537.36', Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 12000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume(); fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject); return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let data = ''; res.on('data', c => data += c); res.on('end', () => resolve(data));
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

function downloadImage(url, dest) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/121.0.0.0', Accept: 'image/*,*/*;q=0.8' },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume(); downloadImage(newUrl, dest).then(resolve).catch(reject); return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length < 20000) { reject(new Error('Too small')); return; }
        const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        if (!isJpg && !isPng) { reject(new Error('Not image')); return; }
        fs.writeFileSync(dest, buf); resolve(buf.length);
      });
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

function extractMurls(html) {
  const decoded = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const images = [];
  const re = /"murl":"(https?:\/\/[^"]+)"/g;
  let m;
  while ((m = re.exec(decoded)) !== null) {
    const url = m[1].replace(/\\u002f/gi, '/');
    if (!url.includes('icon') && !url.includes('logo') && !url.includes('svg') && !url.includes('gif') &&
        !url.includes('bing.com') && !url.includes('microsoft.com') && !url.includes('wikipedia.org') &&
        (url.endsWith('.jpg') || url.endsWith('.jpeg') || url.endsWith('.png') || url.match(/\.(jpg|jpeg|png)(\?|$)/i))) {
      images.push(url);
    }
  }
  return [...new Set(images)];
}

async function search(q) {
  try {
    const url = 'https://cn.bing.com/images/search?q=' + encodeURIComponent(q) + '&qft=+filterui:photo-photo&form=IRFLTR&first=1';
    const html = await fetchUrl(url);
    return extractMurls(html);
  } catch { return []; }
}

async function fixProduct(slug, queries) {
  const p = PRODUCTS.find(x => x.slug === slug);
  if (!p) return;
  process.stdout.write(slug + ': ');
  let candidates = [];
  for (const q of queries) {
    if (candidates.length >= 8) break;
    candidates = candidates.concat(await search(q));
    candidates = [...new Set(candidates)];
    await new Promise(r => setTimeout(r, 500));
  }
  // Also try without aspect-square filter (already done above)
  const localImages = [...p.images.filter(i => {
    const fp = path.join(OUT_DIR, path.basename(i));
    return fs.existsSync(fp) && fs.statSync(fp).size >= 20000;
  })];

  for (const candUrl of candidates) {
    if (localImages.length >= 2) break;
    const ext = candUrl.match(/\.(jpg|jpeg|png)/i) ? '.' + candUrl.match(/\.(jpg|jpeg|png)/i)[1].toLowerCase().replace('jpeg', 'jpg') : '.jpg';
    const filename = slug + '-' + localImages.length + ext;
    const dest = path.join(OUT_DIR, filename);
    try {
      const sz = await downloadImage(candUrl, dest);
      localImages.push('/images/products/' + filename);
      process.stdout.write('OK(' + Math.round(sz/1024) + 'KB) ');
    } catch (e) {
      process.stdout.write('x ');
      try { fs.unlinkSync(dest); } catch {}
    }
  }
  if (localImages.length > 0) {
    p.images = localImages;
    console.log('=> ' + localImages.length + ' images');
  } else {
    console.log('FAILED');
  }
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));
}

async function main() {
  await fixProduct('solar-observation-kit', [
    'solar telescope filter', 'solar observation filter', 'sun telescope viewing', 'solar filter for telescope', 'white light solar filter'
  ]);
  await fixProduct('glowing-moon-sphere', [
    'glowing moon ball', 'moon sphere lamp', 'moon glow ball decor', 'lunar sphere light', 'moon globe light'
  ]);
  console.log('DONE');
}
main().catch(console.error);
