/**
 * Scrape real product images using Playwright browser automation.
 * Searches Bing Images + retailer sites for each product.
 * Downloads, processes with Sharp (800x800, white bg, JPEG 88).
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const sharp = require('sharp');

const PRODUCTS_JSON = path.join(__dirname, '..', 'src', 'data', 'products.json');
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

// Ensure output dir exists
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

// ── Helpers ──────────────────────────────────────────────────────────────────

function downloadBuffer(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.bing.com/',
      },
      timeout: 20000,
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
        // Basic validation: must be a real image and > 5KB
        const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isWebp = buf[0] === 0x52 && buf[1] === 0x49;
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
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('timeout'));
    });
  });
}

async function processAndSave(buf, destPath) {
  await sharp(buf)
    .resize(800, 800, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .jpeg({ quality: 88 })
    .toFile(destPath);

  const stat = fs.statSync(destPath);
  if (stat.size < 1024) {
    throw new Error('Processed file too small: ' + stat.size);
  }
  return stat.size;
}

// ── Bing Image Search via Playwright ─────────────────────────────────────────

async function searchBingImages(page, query, maxResults = 6) {
  const searchUrl = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) +
    '&qft=+filterui:photo-photo+filterui:aspect-square+filterui:imagesize-medium&form=IRFLTR';
  
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    // Wait for image thumbnails to appear
    await page.waitForSelector('.iusc', { timeout: 10000 }).catch(() => {});
    // Small extra delay for JS to populate
    await page.waitForTimeout(1500);

    // Extract murl (full-size image URL) from the iusc elements
    const images = await page.evaluate(() => {
      const results = [];
      const els = document.querySelectorAll('.iusc');
      els.forEach(el => {
        try {
          const m = el.getAttribute('m');
          if (m) {
            const obj = JSON.parse(m);
            if (obj.murl) results.push(obj.murl);
          }
        } catch (_) {}
      });
      return results;
    });

    // Filter out non-product-like URLs
    const filtered = images.filter(u => {
      const lower = u.toLowerCase();
      return !lower.includes('icon') &&
             !lower.includes('logo') &&
             !lower.includes('svg') &&
             !lower.includes('gif') &&
             !lower.includes('wikipedia.org') &&
             !lower.includes('pinimg.com') &&
             !lower.includes('bing.com') &&
             !lower.includes('microsoft.com') &&
             (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp') ||
              lower.match(/\.(jpg|jpeg|png|webp)(\?|$)/i));
    });

    return [...new Set(filtered)].slice(0, maxResults);
  } catch (e) {
    console.log('  [bing search error: ' + e.message + ']');
    return [];
  }
}

// ── Retailer search via Playwright ───────────────────────────────────────────

async function searchRetailerSite(page, query, site, maxResults = 4) {
  const searchUrl = `https://${site}/search?q=${encodeURIComponent(query)}`;
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2000);

    const images = await page.evaluate(() => {
      const results = [];
      // Common e-commerce image selectors
      const selectors = [
        'img.product-image',
        'img.product__image',
        '.product-card img',
        '.card-img-top img',
        '.search-result img',
        'img[src*="product"]',
        'img[data-src*="product"]',
        'img[srcset]',
      ];
      for (const sel of selectors) {
        document.querySelectorAll(sel).forEach(img => {
          const src = img.src || img.getAttribute('data-src') || img.getAttribute('srcset')?.split(' ')[0];
          if (src && src.startsWith('http') && (src.includes('.jpg') || src.includes('.jpeg') || src.includes('.png') || src.includes('.webp'))) {
            results.push(src);
          }
        });
        if (results.length >= maxResults) break;
      }
      // Fallback: any large image
      if (results.length === 0) {
        document.querySelectorAll('img').forEach(img => {
          const src = img.src;
          if (src && src.startsWith('http') && 
              (img.naturalWidth > 200 || img.width > 200) &&
              (src.includes('.jpg') || src.includes('.jpeg') || src.includes('.png') || src.includes('.webp'))) {
            results.push(src);
          }
        });
      }
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    return [];
  }
}

// ── Google Shopping search via Playwright ────────────────────────────────────

async function searchGoogleShopping(page, query, maxResults = 4) {
  const searchUrl = 'https://www.google.com/search?tbm=shop&q=' + encodeURIComponent(query);
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2000);

    const images = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('img').forEach(img => {
        const src = img.src;
        if (src && src.startsWith('http') &&
            (img.naturalWidth > 100 || img.width > 100) &&
            !src.includes('gstatic') &&
            !src.includes('googlelogo')) {
          results.push(src);
        }
      });
      return results;
    });

    return [...new Set(images)].slice(0, maxResults);
  } catch (e) {
    return [];
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf8'));
  console.log(`Loaded ${products.length} products`);

  // Launch browser
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
  });

  // Block unnecessary resources for speed
  await context.route('**/*.{woff,woff2,ttf,eot,css}', (route) => route.continue());
  
  const page = await context.newPage();

  let success = 0;
  let failed = 0;
  let totalDownloaded = 0;
  const failures = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const slug = p.slug;
    const title = p.title;
    process.stdout.write(`[${i + 1}/${products.length}] ${slug}: `);

    // Check if images already exist and are valid (>10KB)
    const img0Path = path.join(OUT_DIR, `${slug}-0.jpg`);
    const img1Path = path.join(OUT_DIR, `${slug}-1.jpg`);
    const img0Ok = fs.existsSync(img0Path) && fs.statSync(img0Path).size > 10240;
    const img1Ok = fs.existsSync(img1Path) && fs.statSync(img1Path).size > 10240;

    if (img0Ok && img1Ok) {
      console.log('SKIP (already has valid images)');
      success++;
      continue;
    }

    // Build search queries — try multiple strategies
    const queries = [
      title + ' product',
      title + ' white background',
      title + ' buy',
      title + ' for sale',
    ];

    // Add brand-specific retailer search for known brands
    let retailerSite = null;
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('celestron')) {
      retailerSite = 'www.celestron.com';
    } else if (lowerTitle.includes('orion')) {
      retailerSite = 'www.telescope.com';
    } else if (lowerTitle.includes('sky-watcher') || lowerTitle.includes('skywatcher')) {
      retailerSite = 'www.skywatcherusa.com';
    } else if (lowerTitle.includes('pelican')) {
      retailerSite = 'www.pelican.com';
    } else if (lowerTitle.includes('zeiss')) {
      retailerSite = 'www.zeiss.com';
    } else if (lowerTitle.includes('biolite')) {
      retailerSite = 'www.bioliteenergy.com';
    } else if (lowerTitle.includes('giottos')) {
      retailerSite = 'www.giottos.com';
    } else if (lowerTitle.includes('lenspen')) {
      retailerSite = 'www.lenspen.com';
    } else if (lowerTitle.includes('astrozap')) {
      retailerSite = 'www.astrozap.com';
    } else if (lowerTitle.includes('replogle')) {
      retailerSite = 'www.replogleglobes.com';
    } else if (lowerTitle.includes('national geographic')) {
      retailerSite = 'www.nationalgeographic.com';
    }

    // Collect candidate image URLs from multiple sources
    let candidates = [];

    // Strategy 1: Bing Image Search with multiple query variations
    for (const q of queries) {
      if (candidates.length >= 8) break;
      const imgs = await searchBingImages(page, q, 6);
      candidates = candidates.concat(imgs);
      candidates = [...new Set(candidates)];
      await page.waitForTimeout(500);
    }

    // Strategy 2: Retailer site
    if (retailerSite && candidates.length < 6) {
      const imgs = await searchRetailerSite(page, title, retailerSite, 4);
      candidates = candidates.concat(imgs);
      candidates = [...new Set(candidates)];
    }

    // Strategy 3: Google Shopping (often blocked, but try)
    if (candidates.length < 4) {
      const imgs = await searchGoogleShopping(page, title, 4);
      candidates = candidates.concat(imgs);
      candidates = [...new Set(candidates)];
    }

    // Strategy 4: B&H Photo search
    if (candidates.length < 4) {
      const imgs = await searchRetailerSite(page, title, 'www.bhphotovideo.com', 4);
      candidates = candidates.concat(imgs);
      candidates = [...new Set(candidates)];
    }

    // Strategy 5: High Point Scientific
    if (candidates.length < 4) {
      const imgs = await searchRetailerSite(page, title, 'www.highpointscientific.com', 4);
      candidates = candidates.concat(imgs);
      candidates = [...new Set(candidates)];
    }

    if (candidates.length === 0) {
      console.log('NO CANDIDATES FOUND');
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
          // Too small after processing — try next candidate
          try { fs.unlinkSync(destPath); } catch (_) {}
          continue;
        }

        savedCount++;
        totalDownloaded++;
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
      // Duplicate the one good image for the second slot
      try {
        fs.copyFileSync(img0Path, img1Path);
        console.log('=> 1 image + duplicate');
        success++;
      } catch (e) {
        console.log('=> only 1 image, dup failed');
        failed++;
        failures.push(slug);
      }
    } else {
      console.log('FAILED (no valid downloads)');
      failed++;
      failures.push(slug);
    }

    // Rate limiting
    await page.waitForTimeout(800);

    // Checkpoint every 10 products
    if ((i + 1) % 10 === 0) {
      console.log(`--- Checkpoint: ${i + 1}/${products.length}, success=${success}, failed=${failed} ---`);
    }
  }

  await browser.close();

  // Summary
  console.log('\n=== SUMMARY ===');
  console.log(`Total products: ${products.length}`);
  console.log(`Success: ${success}`);
  console.log(`Failed: ${failed}`);
  console.log(`Images downloaded: ${totalDownloaded}`);

  if (failures.length > 0) {
    console.log('\nFailed products:');
    failures.forEach(f => console.log(`  - ${f}`));
  }

  // Verify all 70 products have 2 images
  let missing = 0;
  let smallFiles = 0;
  for (const p of products) {
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`);
      if (!fs.existsSync(fp)) {
        console.log(`  MISSING: ${p.slug}-${j}.jpg`);
        missing++;
      } else {
        const sz = fs.statSync(fp).size;
        if (sz < 10240) {
          console.log(`  SMALL: ${p.slug}-${j}.jpg (${sz} bytes)`);
          smallFiles++;
        }
      }
    }
  }

  if (missing === 0 && smallFiles === 0) {
    console.log('\nAll 70 products have 2 valid images (>10KB each).');
  } else {
    console.log(`\nMissing: ${missing}, Small: ${smallFiles}`);
  }
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
