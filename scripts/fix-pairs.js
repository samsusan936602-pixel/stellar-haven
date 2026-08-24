/**
 * Fix 9 pairs of cross-product duplicate images by re-scraping with specific queries.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const sharp = require('sharp');

const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

function downloadBuffer(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (!url || (!url.startsWith('http:') && !url.startsWith('https:'))) { reject(new Error('Invalid URL')); return; }
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36', 'Accept': 'image/*,*/*' },
      timeout: 25000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const nu = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume(); downloadBuffer(nu, maxRedirects - 1).then(resolve).catch(reject); return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length < 5000) { reject(new Error('Too small')); return; }
        const ok = (buf[0]===0xff&&buf[1]===0xd8) || (buf[0]===0x89&&buf[1]===0x50) || (buf.length>12&&buf.slice(0,4).toString('ascii')==='RIFF');
        if (!ok) { reject(new Error('Not image')); return; }
        resolve(buf);
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

async function processAndSave(buf, destPath) {
  const tmp = destPath + '.tmp';
  await sharp(buf).resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).jpeg({ quality: 88 }).toFile(tmp);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(tmp, destPath);
  return fs.statSync(destPath).size;
}

function getHash(filepath) {
  return crypto.createHash('md5').update(fs.readFileSync(filepath)).digest('hex').slice(0, 12);
}

async function searchAmazon(page, query, maxResults = 8) {
  const url = 'https://www.amazon.com/s?k=' + encodeURIComponent(query);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    if (await page.$('input[name="captchacharacters"]')) return [];
    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('div[data-component-type="s-search-result"] img, div[data-asin] img').forEach(img => {
        let src = img.src || img.getAttribute('data-src') || '';
        if (!src && img.getAttribute('srcset')) {
          const parts = img.getAttribute('srcset').split(',');
          if (parts.length > 0) src = parts[parts.length - 1].trim().split(' ')[0];
        }
        if (src && src.includes('m.media-amazon.com')) {
          results.push(src.replace(/\._AC_[^.]*_\./, '._AC_SL1500_.').replace(/\._SX[0-9]*_\./, '._AC_SL1500_.').replace(/\._SY[0-9]*_\./, '._AC_SL1500_.'));
        }
      });
      return results;
    });
    return [...new Set(images)].slice(0, maxResults);
  } catch (e) { return []; }
}

async function searchBing(page, query, maxResults = 8) {
  const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) + '&qft=+filterui:photo-photo&form=IRFLTR';
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('.iusc', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('.iusc').forEach(el => {
        try { const m = el.getAttribute('m'); if (m) { const o = JSON.parse(m); if (o.murl) results.push(o.murl); } } catch (_) {}
      });
      return results;
    });
    return images.filter(u => {
      const l = u.toLowerCase();
      return !l.includes('icon') && !l.includes('logo') && !l.includes('svg') && !l.includes('gif') && !l.includes('wikipedia.org') && !l.includes('bing.com');
    }).slice(0, maxResults);
  } catch (e) { return []; }
}

// Products to fix: [slug, specific search query, which image index to replace (0/1/both)]
const FIXES = [
  ['orion-starblast-4-5-astro-reflector', 'Orion StarBlast 4.5 Astro Reflector Telescope', 'both'],
  ['orion-skyscanner-100mm-tabletop', 'Orion SkyScanner 100mm TableTop Reflector Telescope', 'both'],
  ['orion-xt10-classic-dobsonian', 'Orion XT10 Classic Dobsonian Telescope 10 inch', 'both'],
  ['celestron-advanced-vx-8-sct', 'Celestron Advanced VX 8 SCT Schmidt Cassegrain', 'both'],
  ['apm-eyepiece-hard-case-deluxe-15-slot', 'APM eyepiece case 15 slot aluminum hard case', 'both'],
  ['celestron-counterweight-set-11lb', 'Celestron counterweight set 11lb Advanced VX', 'both'],
  ['sky-watcher-evostar-72ed-apo-refractor', 'Sky-Watcher EvoStar 72ED APO refractor telescope', 'both'],
];

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'] });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 }, locale: 'en-US',
  });
  const page = await context.newPage();

  // Collect ALL existing hashes so we can avoid downloading duplicates
  const existingHashes = new Set();
  const allFiles = fs.readdirSync(OUT_DIR).filter(f => f.endsWith('.jpg'));
  allFiles.forEach(f => { existingHashes.add(getHash(path.join(OUT_DIR, f))); });

  for (const [slug, query, which] of FIXES) {
    process.stdout.write(`Fixing ${slug}: `);

    // Delete images for this product
    for (let i = 0; i < 2; i++) {
      const fp = path.join(OUT_DIR, `${slug}-${i}.jpg`);
      if (fs.existsSync(fp)) { existingHashes.delete(getHash(fp)); fs.unlinkSync(fp); }
    }

    // Search Amazon with specific query
    let candidates = await searchAmazon(page, query, 8);
    process.stdout.write(`Amazon:${candidates.length} `);

    // Also try Bing with specific query
    if (candidates.length < 4) {
      const bing = await searchBing(page, query + ' product white background', 6);
      candidates = candidates.concat(bing);
      process.stdout.write(`Bing:${bing.length} `);
    }

    // Try Amazon with shorter query
    if (candidates.length < 4) {
      const shortQuery = query.split(' ').slice(0, 4).join(' ');
      const am2 = await searchAmazon(page, shortQuery, 6);
      candidates = candidates.concat(am2);
      process.stdout.write(`Am2:${am2.length} `);
    }

    candidates = [...new Set(candidates)];
    if (candidates.length === 0) { console.log('=> NO CANDIDATES'); continue; }

    // Download and process - must be unique vs all other images
    let saved = 0;
    const savedHashes = new Set();
    for (let j = 0; j < candidates.length && saved < 2; j++) {
      const destPath = path.join(OUT_DIR, `${slug}-${saved}.jpg`);
      try {
        const buf = await downloadBuffer(candidates[j]);
        const size = await processAndSave(buf, destPath);
        if (size < 10240) { try { fs.unlinkSync(destPath); } catch(_){} continue; }

        const h = getHash(destPath);
        // Check if this hash is already used by another product
        if (existingHashes.has(h) || savedHashes.has(h)) {
          fs.unlinkSync(destPath);
          process.stdout.write('dup ');
          continue;
        }
        savedHashes.add(h);
        existingHashes.add(h);
        saved++;
        process.stdout.write(`OK(${Math.round(size/1024)}KB) `);
      } catch (e) {
        process.stdout.write('x ');
        try { fs.unlinkSync(destPath); } catch(_) {}
      }
    }

    if (saved >= 2) {
      console.log('=> FIXED');
    } else if (saved === 1) {
      fs.copyFileSync(path.join(OUT_DIR, `${slug}-0.jpg`), path.join(OUT_DIR, `${slug}-1.jpg`));
      console.log('=> 1 img + dup');
    } else {
      console.log('=> FAILED');
    }
    await page.waitForTimeout(1000);
  }

  await browser.close();

  // Final check
  const products = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));
  const hashMap = {};
  products.forEach(p => {
    for (let i = 0; i < 2; i++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${i}.jpg`);
      if (fs.existsSync(fp) && fs.statSync(fp).size > 5000) {
        const h = getHash(fp);
        if (!hashMap[h]) hashMap[h] = [];
        hashMap[h].push(`${p.slug}-${i}`);
      }
    }
  });
  const dupes = Object.entries(hashMap).filter(([h, f]) => f.length > 1);
  console.log(`\n=== FINAL CHECK ===`);
  console.log(`Total images: ${products.length * 2}`);
  console.log(`Unique hashes: ${Object.keys(hashMap).length}`);
  console.log(`Duplicate pairs: ${dupes.length}`);
  if (dupes.length > 0) {
    dupes.forEach(([h, files]) => console.log(`  ${h}: ${files.join(', ')}`));
  } else {
    console.log('ALL IMAGES UNIQUE!');
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
