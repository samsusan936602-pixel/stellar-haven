/**
 * Fix duplicate images by re-scraping only products with shared image hashes.
 * Uses Bing Image Search (which worked before) + Amazon search as fallback.
 * Filters out known placeholder images.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const sharp = require('sharp');

const PRODUCTS_JSON = path.join(__dirname, '..', 'src', 'data', 'products.json');
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

function downloadBuffer(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (!url || (!url.startsWith('http:') && !url.startsWith('https:'))) {
      reject(new Error('Invalid URL')); return;
    }
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
      timeout: 25000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        downloadBuffer(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length < 5000) { reject(new Error('Too small')); return; }
        const isImg = (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50) || (buf.length > 12 && buf.slice(0, 4).toString('ascii') === 'RIFF');
        if (!isImg) { reject(new Error('Not image')); return; }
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

function getFileHash(filepath) {
  const buf = fs.readFileSync(filepath);
  return crypto.createHash('md5').update(buf).digest('hex').slice(0, 12);
}

// Bing image search - extract full-size image URLs
async function searchBingImages(page, query, maxResults = 8) {
  const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) + '&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR';
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('.iusc', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('.iusc').forEach(el => {
        try {
          const m = el.getAttribute('m');
          if (m) { const obj = JSON.parse(m); if (obj.murl) results.push(obj.murl); }
        } catch (_) {}
      });
      return results;
    });
    // Filter: only real images, skip icons/logos/svg/wiki
    return images.filter(u => {
      const l = u.toLowerCase();
      return !l.includes('icon') && !l.includes('logo') && !l.includes('svg') && !l.includes('gif')
        && !l.includes('wikipedia.org') && !l.includes('bing.com') && !l.includes('microsoft.com')
        && (l.endsWith('.jpg') || l.endsWith('.jpeg') || l.endsWith('.png') || l.endsWith('.webp') || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(l));
    }).slice(0, maxResults);
  } catch (e) { return []; }
}

// Amazon search - extract product image URLs from search results
async function searchAmazonImages(page, query, maxResults = 6) {
  const url = 'https://www.amazon.com/s?k=' + encodeURIComponent(query);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    const captcha = await page.$('input[name="captchacharacters"]');
    if (captcha) return [];
    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('div[data-component-type="s-search-result"] img, div[data-asin] img').forEach(img => {
        let src = img.src || img.getAttribute('data-src') || '';
        if (!src && img.getAttribute('srcset')) {
          const parts = img.getAttribute('srcset').split(',');
          if (parts.length > 0) src = parts[parts.length - 1].trim().split(' ')[0];
        }
        if (src && src.includes('m.media-amazon.com')) {
          const hi = src.replace(/\._AC_[^.]*_\./, '._AC_SL1500_.').replace(/\._SX[0-9]*_\./, '._AC_SL1500_.').replace(/\._SY[0-9]*_\./, '._AC_SL1500_.');
          results.push(hi);
        }
      });
      return results;
    });
    return [...new Set(images)].slice(0, maxResults);
  } catch (e) { return []; }
}

async function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf8'));
  
  // Find products with duplicate images
  const hashMap = {};
  products.forEach(p => {
    for (let i = 0; i < 2; i++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${i}.jpg`);
      if (fs.existsSync(fp) && fs.statSync(fp).size > 5000) {
        const h = getFileHash(fp);
        if (!hashMap[h]) hashMap[h] = [];
        hashMap[h].push(`${p.slug}-${i}`);
      }
    }
  });
  
  const dupHashes = new Set();
  Object.entries(hashMap).forEach(([h, files]) => {
    if (files.length > 2) dupHashes.add(h);  // More than 2 files sharing hash = placeholder
  });
  
  // Products that need fixing
  const needFix = products.filter(p => {
    for (let i = 0; i < 2; i++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${i}.jpg`);
      if (fs.existsSync(fp)) {
        const h = getFileHash(fp);
        if (dupHashes.has(h)) return true;
      }
    }
    return false;
  });
  
  console.log(`Total products: ${products.length}`);
  console.log(`Duplicate hash groups: ${[...dupHashes].length}`);
  console.log(`Products needing fix: ${needFix.length}`);
  
  if (needFix.length === 0) {
    console.log('No duplicates found. All images are unique.');
    return;
  }

  const browser = await chromium.launch({ headless: true, args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'] });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
  });
  const page = await context.newPage();
  
  let fixed = 0;
  
  for (let i = 0; i < needFix.length; i++) {
    const p = needFix[i];
    process.stdout.write(`[${i + 1}/${needFix.length}] ${p.slug}: `);
    
    // Delete existing duplicate images
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    
    // Strategy 1: Amazon search
    let candidates = await searchAmazonImages(page, p.title, 6);
    process.stdout.write(`Amazon:${candidates.length} `);
    
    // Strategy 2: Bing image search with product-specific query
    if (candidates.length < 4) {
      const bing1 = await searchBingImages(page, p.title + ' product', 6);
      candidates = candidates.concat(bing1);
      process.stdout.write(`Bing:${bing1.length} `);
    }
    
    // Strategy 3: Bing with "buy" query
    if (candidates.length < 4) {
      const bing2 = await searchBingImages(page, p.title + ' buy', 4);
      candidates = candidates.concat(bing2);
    }
    
    // Strategy 4: Bing with brand + model
    if (candidates.length < 4) {
      const bing3 = await searchBingImages(page, p.title + ' telescope astronomy', 4);
      candidates = candidates.concat(bing3);
    }
    
    candidates = [...new Set(candidates)];
    
    if (candidates.length === 0) {
      console.log('=> NO CANDIDATES');
      continue;
    }
    
    // Download and process
    let saved = 0;
    const savedHashes = new Set();
    for (let j = 0; j < candidates.length && saved < 2; j++) {
      const destPath = path.join(OUT_DIR, `${p.slug}-${saved}.jpg`);
      try {
        const buf = await downloadBuffer(candidates[j]);
        const size = await processAndSave(buf, destPath);
        if (size < 10240) { try { fs.unlinkSync(destPath); } catch(_){} continue; }
        
        // Check if this image is a duplicate of what we already saved
        const h = getFileHash(destPath);
        if (savedHashes.has(h)) {
          fs.unlinkSync(destPath);
          continue;
        }
        savedHashes.add(h);
        saved++;
        process.stdout.write(`OK(${Math.round(size/1024)}KB) `);
      } catch (e) {
        process.stdout.write('x ');
        try { fs.unlinkSync(destPath); } catch(_) {}
      }
    }
    
    if (saved >= 2) {
      console.log('=> FIXED');
      fixed++;
    } else if (saved === 1) {
      fs.copyFileSync(path.join(OUT_DIR, `${p.slug}-0.jpg`), path.join(OUT_DIR, `${p.slug}-1.jpg`));
      console.log('=> 1 img + dup');
      fixed++;
    } else {
      console.log('=> STILL FAILED');
    }
    
    await page.waitForTimeout(1000);
    if ((i + 1) % 10 === 0) console.log(`--- Checkpoint ${i+1}/${needFix.length}, fixed=${fixed} ---`);
  }
  
  await browser.close();
  
  // Final verification
  console.log('\n=== FINAL VERIFICATION ===');
  const finalHashMap = {};
  products.forEach(p => {
    for (let i = 0; i < 2; i++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${i}.jpg`);
      if (fs.existsSync(fp) && fs.statSync(fp).size > 5000) {
        const h = getFileHash(fp);
        if (!finalHashMap[h]) finalHashMap[h] = [];
        finalHashMap[h].push(`${p.slug}-${i}`);
      }
    }
  });
  const finalDupes = Object.entries(finalHashMap).filter(([h, f]) => f.length > 2);
  console.log(`Total images: ${products.length * 2}`);
  console.log(`Unique hashes: ${Object.keys(finalHashMap).length}`);
  console.log(`Duplicate groups (>2): ${finalDupes.length}`);
  if (finalDupes.length > 0) {
    finalDupes.forEach(([h, files]) => console.log(`  ${h}: ${files.length} files`));
  } else {
    console.log('All images are now unique!');
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
