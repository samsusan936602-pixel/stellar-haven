/**
 * Scrape real product images from Amazon + AliExpress using Playwright.
 * Visits actual e-commerce search pages and extracts product photo URLs.
 * Downloads high-res images, processes with Sharp (800x800, white bg, JPEG 88).
 *
 * Usage: node scripts/scrape-ecommerce-images.js
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const sharp = require('sharp');

const PRODUCTS_JSON = path.join(__dirname, '..', 'src', 'data', 'products.json');
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

// ── Download helper ──────────────────────────────────────────────────────────
function downloadBuffer(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (!url || (!url.startsWith('http:') && !url.startsWith('https:'))) {
      reject(new Error('Invalid URL: ' + url));
      return;
    }
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 25000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http')
          ? res.headers.location
          : new URL(res.headers.location, url).href;
        res.resume();
        downloadBuffer(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isWebp = buf.length > 12 && buf.slice(0, 4).toString('ascii') === 'RIFF';
        if (!isJpeg && !isPng && !isWebp) {
          reject(new Error('Not an image'));
          return;
        }
        if (buf.length < 5000) {
          reject(new Error('Too small: ' + buf.length));
          return;
        }
        resolve(buf);
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

async function processAndSave(buf, destPath) {
  const tmpPath = destPath + '.tmp';
  await sharp(buf)
    .resize(800, 800, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .jpeg({ quality: 88 })
    .toFile(tmpPath);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(tmpPath, destPath);
  return fs.statSync(destPath).size;
}

// ── Amazon search ────────────────────────────────────────────────────────────
async function searchAmazon(page, query, maxResults = 6) {
  const searchUrl = 'https://www.amazon.com/s?k=' + encodeURIComponent(query) + '&s=exact-aware-popularity-rank';
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);

    // Check for CAPTCHA
    const captcha = await page.$('input[name="captchacharacters"]');
    if (captcha) {
      console.log('  [Amazon CAPTCHA detected, skipping]');
      return [];
    }

    // Extract product image URLs from search results
    const images = await page.evaluate(() => {
      const results = [];
      // Amazon search result images
      document.querySelectorAll('div[data-component-type="s-search-result"] img, div[data-asin] img').forEach(img => {
        let src = img.src || img.getAttribute('data-src') || '';
        // Amazon uses data-src for lazy-loaded images
        if (!src && img.getAttribute('srcset')) {
          const srcset = img.getAttribute('srcset');
          const parts = srcset.split(',');
          if (parts.length > 0) {
            const last = parts[parts.length - 1].trim().split(' ')[0];
            src = last;
          }
        }
        if (src && src.includes('m.media-amazon.com')) {
          // Upgrade to high-res: replace size suffix with SL1500
          const hiRes = src
            .replace(/\._AC_[^.]*_\./, '._AC_SL1500_.')
            .replace(/\._SX[0-9]*_\./, '._AC_SL1500_.')
            .replace(/\._SY[0-9]*_\./, '._AC_SL1500_.')
            .replace(/\._SS[0-9]*_\./, '._AC_SL1500_.');
          results.push(hiRes);
        }
      });
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    console.log('  [Amazon error: ' + e.message + ']');
    return [];
  }
}

// ── AliExpress search ────────────────────────────────────────────────────────
async function searchAliExpress(page, query, maxResults = 6) {
  const searchUrl = 'https://www.aliexpress.com/wholesale?SearchText=' + encodeURIComponent(query);
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(3000);

    const images = await page.evaluate(() => {
      const results = [];
      // AliExpress product card images
      document.querySelectorAll('img').forEach(img => {
        const src = img.src || img.getAttribute('data-src') || '';
        if (src && (src.includes('alicdn.com') || src.includes('aliexpress'))) {
          // Upgrade to high-res: remove size suffix
          const hiRes = src.replace(/_\d+x\d+\.\w+$/, '').replace(/\?.*$/, '');
          results.push(hiRes);
        }
      });
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    console.log('  [AliExpress error: ' + e.message + ']');
    return [];
  }
}

// ── Walmart search ───────────────────────────────────────────────────────────
async function searchWalmart(page, query, maxResults = 6) {
  const searchUrl = 'https://www.walmart.com/search?q=' + encodeURIComponent(query);
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(3000);

    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('img').forEach(img => {
        const src = img.src || img.getAttribute('data-src') || '';
        if (src && (src.includes('walmartimages') || src.includes('i5.walmartimages'))) {
          results.push(src);
        }
      });
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    console.log('  [Walmart error: ' + e.message + ']');
    return [];
  }
}

// ── eBay search ──────────────────────────────────────────────────────────────
async function searchEbay(page, query, maxResults = 6) {
  const searchUrl = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(query) + '&_sop=15';
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2000);

    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('img').forEach(img => {
        const src = img.src || img.getAttribute('data-src') || '';
        if (src && src.includes('ebayimg')) {
          // Get high-res version
          const hiRes = src.replace(/s-l\d+/, 's-l1600');
          results.push(hiRes);
        }
      });
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    console.log('  [eBay error: ' + e.message + ']');
    return [];
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf8'));
  console.log(`Loaded ${products.length} products`);

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ],
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
  });

  const page = await context.newPage();

  let success = 0;
  let failed = 0;
  const failures = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const slug = p.slug;
    const title = p.title;
    process.stdout.write(`[${i + 1}/${products.length}] ${slug}: `);

    // Force re-download: delete existing images
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${slug}-${j}.jpg`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }

    // Collect candidates from multiple e-commerce sites
    let candidates = [];

    // Strategy 1: Amazon
    const amazonImgs = await searchAmazon(page, title, 6);
    candidates = candidates.concat(amazonImgs);
    process.stdout.write(`Amazon:${amazonImgs.length} `);
    await page.waitForTimeout(500);

    // Strategy 2: AliExpress
    if (candidates.length < 6) {
      const aliImgs = await searchAliExpress(page, title, 6);
      candidates = candidates.concat(aliImgs);
      process.stdout.write(`Ali:${aliImgs.length} `);
      await page.waitForTimeout(500);
    }

    // Strategy 3: eBay
    if (candidates.length < 4) {
      const ebayImgs = await searchEbay(page, title, 6);
      candidates = candidates.concat(ebayImgs);
      process.stdout.write(`eBay:${ebayImgs.length} `);
      await page.waitForTimeout(500);
    }

    // Strategy 4: Walmart
    if (candidates.length < 4) {
      const wmImgs = await searchWalmart(page, title, 6);
      candidates = candidates.concat(wmImgs);
      process.stdout.write(`WM:${wmImgs.length} `);
      await page.waitForTimeout(500);
    }

    // Deduplicate
    candidates = [...new Set(candidates)];

    if (candidates.length === 0) {
      console.log('=> NO CANDIDATES');
      failed++;
      failures.push(slug);
      continue;
    }

    // Download and process images
    let savedCount = 0;
    for (let j = 0; j < candidates.length && savedCount < 2; j++) {
      const imgUrl = candidates[j];
      const destPath = path.join(OUT_DIR, `${slug}-${savedCount}.jpg`);
      try {
        const buf = await downloadBuffer(imgUrl);
        const fileSize = await processAndSave(buf, destPath);
        if (fileSize < 10240) {
          try { fs.unlinkSync(destPath); } catch (_) {}
          continue;
        }
        savedCount++;
        process.stdout.write(`OK(${Math.round(fileSize / 1024)}KB) `);
      } catch (e) {
        process.stdout.write('x ');
        try { fs.unlinkSync(destPath); } catch (_) {}
      }
    }

    if (savedCount >= 2) {
      console.log(`=> ${savedCount} images saved`);
      success++;
    } else if (savedCount === 1) {
      fs.copyFileSync(path.join(OUT_DIR, `${slug}-0.jpg`), path.join(OUT_DIR, `${slug}-1.jpg`));
      console.log('=> 1 image + duplicate');
      success++;
    } else {
      console.log('=> FAILED');
      failed++;
      failures.push(slug);
    }

    await page.waitForTimeout(800);

    if ((i + 1) % 10 === 0) {
      console.log(`--- Checkpoint: ${i + 1}/${products.length}, success=${success}, failed=${failed} ---`);
    }
  }

  await browser.close();

  console.log('\n=== SUMMARY ===');
  console.log(`Total: ${products.length}, Success: ${success}, Failed: ${failed}`);

  if (failures.length > 0) {
    console.log('Failed:');
    failures.forEach(f => console.log(`  - ${f}`));
  }

  // Verify
  let missing = 0;
  for (const p of products) {
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`);
      if (!fs.existsSync(fp) || fs.statSync(fp).size < 10240) {
        console.log(`  MISSING: ${p.slug}-${j}.jpg`);
        missing++;
      }
    }
  }
  if (missing === 0) console.log('All 70 products have 2 valid images.');
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
