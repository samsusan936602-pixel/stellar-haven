/**
 * Download full-res product images locally — v2 (resume + fast).
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8')
);

const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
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

function downloadImage(url, dest) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const chunks = [];
    mod.get(url, {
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
        if (buf.length < 5000) { reject(new Error('Too small')); return; }
        fs.writeFileSync(dest, buf);
        resolve(buf.length);
      });
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

function extractMurls(html) {
  const decoded = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const images = [];
  const murlPattern = /"murl":"(https?:\/\/[^"]+)"/g;
  let match;
  while ((match = murlPattern.exec(decoded)) !== null) {
    const url = match[1].replace(/\\u002f/gi, '/');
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

async function searchBingImages(query) {
  try {
    const url = 'https://cn.bing.com/images/search?q=' + encodeURIComponent(query) +
      '&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR&first=1';
    const html = await fetchUrl(url);
    return extractMurls(html);
  } catch (e) { return []; }
}

function saveCheckpoint() {
  fs.writeFileSync(
    path.join(__dirname, '..', 'src', 'data', 'products.json'),
    JSON.stringify(PRODUCTS, null, 2)
  );
}

async function main() {
  let count = 0, success = 0, totalDl = 0, skipped = 0;

  for (const p of PRODUCTS) {
    count++;

    // Resume: skip if already has local images
    if (p.images.length > 0 && p.images.every(i => i.startsWith('/images/products/'))) {
      skipped++;
      continue;
    }

    process.stdout.write(`[${count}/${PRODUCTS.length}] ${p.slug}: `);

    const query = p.title + ' ' + p.subcategory.replace(/-/g, ' ');
    let candidates = await searchBingImages(query);
    if (candidates.length < 2) candidates = candidates.concat(await searchBingImages(p.title));
    if (candidates.length < 2) candidates = candidates.concat(await searchBingImages(p.title + ' astronomy'));
    candidates = [...new Set(candidates)].slice(0, 5);

    if (candidates.length === 0) { console.log('NO CANDIDATES'); continue; }

    const localImages = [];
    for (const candUrl of candidates) {
      if (localImages.length >= 2) break; // 2 images per product is enough
      const ext = candUrl.match(/\.(jpg|jpeg|png|webp)/i)
        ? '.' + candUrl.match(/\.(jpg|jpeg|png|webp)/i)[1].toLowerCase().replace('jpeg', 'jpg')
        : '.jpg';
      const filename = `${p.slug}-${localImages.length}${ext}`;
      const dest = path.join(OUT_DIR, filename);
      try {
        await downloadImage(candUrl, dest);
        localImages.push(`/images/products/${filename}`);
        totalDl++;
        process.stdout.write('OK ');
      } catch (e) {
        process.stdout.write('x ');
        try { fs.unlinkSync(dest); } catch (_) {}
      }
    }

    if (localImages.length > 0) {
      p.images = localImages;
      success++;
      console.log(`(${localImages.length})`);
    } else {
      console.log('FAILED');
    }

    await new Promise((r) => setTimeout(r, 500));

    // Checkpoint every 5
    if (count % 5 === 0) {
      saveCheckpoint();
      console.log(`--- ckpt ${count}/${PRODUCTS.length}, ok=${success}, skip=${skipped} ---`);
    }
  }

  saveCheckpoint();
  console.log(`\n=== DONE ===`);
  console.log(`Updated: ${success}, Skipped: ${skipped}, Downloaded: ${totalDl}`);
  const localImg = PRODUCTS.filter(p => p.images.every(i => i.startsWith('/images/'))).length;
  console.log(`Products with local images: ${localImg}/${PRODUCTS.length}`);
}

main().catch(console.error);
