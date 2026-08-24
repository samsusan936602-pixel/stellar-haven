const https = require('https');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        fetchUrl(newUrl).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(d));
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

function extractImages(html) {
  const imgs = [];
  const m = html.match(/"murl":"(https?:\/\/[^"]+)"/g) || [];
  m.forEach(x => {
    const u = x.match(/"(https?:\/\/[^"]+)"/)[1].replace(/\\u002f/gi, '/');
    if (!u.includes('icon') && !u.includes('logo') && !u.includes('svg') && !u.includes('gif') && !u.includes('bing.com')) imgs.push(u);
  });
  const s = html.match(/class="mimg"[^>]*src="(https:\/\/[^"]+)"/g) || [];
  s.forEach(x => {
    const u = x.match(/src="([^"]+)"/)[1];
    if (!u.includes('icon') && !u.includes('logo') && !u.includes('bing.com')) imgs.push(u);
  });
  return [...new Set(imgs)];
}

async function main() {
  const p = PRODUCTS.find(x => x.slug === 'kids-observation-journal');
  if (!p) { console.log('Product not found'); return; }

  const queries = [
    'astronomy journal kids notebook',
    'observation journal children space',
    'science journal for kids astronomy',
    'kids nature observation notebook',
    'space journal kids educational',
  ];

  let imgs = [];
  for (const q of queries) {
    if (imgs.length >= 2) break;
    try {
      console.log('Trying: ' + q);
      const html = await fetchUrl('https://www.bing.com/images/search?q=' + encodeURIComponent(q) + '&qft=+filterui:photo-photo&form=IRFLTR');
      const found = extractImages(html);
      console.log('  Found: ' + found.length + ' images');
      imgs = imgs.concat(found);
    } catch (e) { console.log('  Failed: ' + e.message); }
    await new Promise(r => setTimeout(r, 2000));
  }

  imgs = [...new Set(imgs)].slice(0, 3);
  console.log('Total unique: ' + imgs.length);
  if (imgs.length > 0) {
    p.images = imgs;
    fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));
    console.log('Updated!');
  }

  let real = 0;
  PRODUCTS.forEach(x => {
    if (x.images[0] && !x.images[0].includes('unsplash') && !x.images[0].includes('picsum')) real++;
  });
  console.log('Final: Real product images: ' + real + '/' + PRODUCTS.length);
}

main().catch(console.error);
