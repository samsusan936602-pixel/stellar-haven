/**
 * Scrape REAL Amazon product images by visiting actual product detail pages.
 * Strategy: search Amazon -> click first result -> extract main product images.
 * Much more accurate than scraping search result thumbnails.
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

function downloadBuffer(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (!url || (!url.startsWith('http:') && !url.startsWith('https:'))) {
      reject(new Error('Invalid URL: ' + url)); return;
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
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isWebp = buf.length > 12 && buf.slice(0, 4).toString('ascii') === 'RIFF';
        if (!isJpeg && !isPng && !isWebp) { reject(new Error('Not an image')); return; }
        if (buf.length < 5000) { reject(new Error('Too small: ' + buf.length)); return; }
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
    .resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .jpeg({ quality: 88 })
    .toFile(tmpPath);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(tmpPath, destPath);
  return fs.statSync(destPath).size;
}

/**
 * Search Amazon, click first real product result, extract images from product page.
 */
async function scrapeAmazonProduct(page, query) {
  const searchUrl = 'https://www.amazon.com/s?k=' + encodeURIComponent(query);
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2000);

    // Check for CAPTCHA
    const captcha = await page.$('input[name="captchacharacters"]');
    if (captcha) return { error: 'CAPTCHA' };

    // Find first organic product link
    const productLink = await page.evaluate(() => {
      // Get first s-search-result that has a product link
      const results = document.querySelectorAll('div[data-component-type="s-search-result"]');
      for (const r of results) {
        const link = r.querySelector('a.a-link-normal.s-no-outline[href*="/dp/"]');
        if (link) return link.href;
      }
      // Fallback: any link to /dp/
      const dpLink = document.querySelector('a[href*="/dp/"]');
      return dpLink ? dpLink.href : null;
    });

    if (!productLink) return { error: 'No product found' };

    // Navigate to product detail page
    await page.goto(productLink, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);

    // Check for CAPTCHA on product page
    const captcha2 = await page.$('input[name="captchacharacters"]');
    if (captcha2) return { error: 'CAPTCHA on product page' };

    // Extract main product images from the product detail page
    const images = await page.evaluate(() => {
      const results = [];

      // Main image: #landingImage or #imgBlkFront
      const mainImg = document.querySelector('#landingImage, #imgBlkFront, #ebooksImgBlkFront');
      if (mainImg) {
        // Try data-old-hires first (high-res), then src
        const hiRes = mainImg.getAttribute('data-old-hires');
        if (hiRes) results.push(hiRes);
        // Also try to get from the image gallery JSON
        const imgData = mainImg.getAttribute('data-a-dynamic-image');
        if (imgData) {
          try {
            const parsed = JSON.parse(imgData);
            const urls = Object.keys(parsed).sort((a, b) => parsed[b] - parsed[a]);
            for (const u of urls) {
              if (!results.includes(u)) results.push(u);
            }
          } catch (_) {}
        }
        if (results.length === 0 && mainImg.src) {
          // Upgrade src to high-res
          const hi = mainImg.src.replace(/\._[A-Z]+_\d+_\./, '._AC_SL1500_.');
          results.push(hi);
        }
      }

      // Thumbnail gallery: alternate views
      const thumbs = document.querySelectorAll('#altImages img, #imageBlock img, .a-dynamic-image');
      thumbs.forEach(img => {
        let src = img.src || img.getAttribute('data-src') || '';
        if (src && src.includes('m.media-amazon.com') && !src.includes('icon') && !src.includes('sprite')) {
          // Upgrade to high-res
          const hi = src.replace(/\._[A-Z]+_\d+_\./, '._AC_SL1500_.').replace(/_s-l\d+/, 's-l1500');
          if (!results.includes(hi)) results.push(hi);
        }
      });

      // Also try imageBlock feature data (Amazon stores image list in a script)
      const imgBlockScript = document.getElementById('imgBlock');
      if (imgBlockScript && imgBlockScript.textContent) {
        try {
          const text = imgBlockScript.textContent;
          // Look for 'initial' or 'mainImage' keys with colorImage data
          const matches = text.match(/"hiRes":"([^"]+)"/g);
          if (matches) {
            matches.forEach(m => {
              const url = m.match(/"hiRes":"([^"]+)"/)[1];
              if (url && !results.includes(url)) results.push(url);
            });
          }
        } catch (_) {}
      }

      return results.slice(0, 6);
    });

    return { images, productUrl: productLink };
  } catch (e) {
    return { error: e.message };
  }
}

async function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf8'));
  console.log(`Loaded ${products.length} products`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
  });

  const page = await context.newPage();
  let success = 0, failed = 0;
  const failures = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const slug = p.slug;
    process.stdout.write(`[${i + 1}/${products.length}] ${slug}: `);

    // Delete existing images
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${slug}-${j}.jpg`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }

    // Try Amazon product page
    const result = await scrapeAmazonProduct(page, p.title);

    if (result.error || !result.images || result.images.length === 0) {
      console.log(`Amazon failed (${result.error || 'no images'}), trying AliExpress...`);

      // Fallback: AliExpress
      const aliImgs = await searchAliExpress(page, p.title);
      if (aliImgs.length > 0) {
        result.images = aliImgs;
      } else {
        console.log('=> NO CANDIDATES');
        failed++; failures.push(slug);
        continue;
      }
    }

    process.stdout.write(`Found ${result.images.length} candidates. `);

    // Download and process
    let savedCount = 0;
    for (let j = 0; j < result.images.length && savedCount < 2; j++) {
      const destPath = path.join(OUT_DIR, `${slug}-${savedCount}.jpg`);
      try {
        const buf = await downloadBuffer(result.images[j]);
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
      console.log('=> 1 image + dup');
      success++;
    } else {
      console.log('=> FAILED');
      failed++; failures.push(slug);
    }

    await page.waitForTimeout(1000);

    if ((i + 1) % 10 === 0)
      console.log(`--- Checkpoint: ${i + 1}/${products.length} s=${success} f=${failed} ---`);
  }

  await browser.close();
  console.log(`\n=== SUMMARY ===\nTotal: ${products.length}, Success: ${success}, Failed: ${failed}`);
  if (failures.length) { console.log('Failed:'); failures.forEach(f => console.log('  - ' + f)); }

  // Verify
  let missing = 0;
  for (const p of products) {
    for (let j = 0; j < 2; j++) {
      const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`);
      if (!fs.existsSync(fp) || fs.statSync(fp).size < 10240) { console.log(`  MISSING: ${p.slug}-${j}`); missing++; }
    }
  }
  if (!missing) console.log('All 70 products have 2 valid images.');
}

async function searchAliExpress(page, query) {
  const url = 'https://www.aliexpress.com/wholesale?SearchText=' + encodeURIComponent(query);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(3000);
    const imgs = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('img').forEach(img => {
        const src = img.src || '';
        if (src.includes('alicdn.com') && !src.includes('logo') && !src.includes('icon')) {
          results.push(src.replace(/_\d+x\d+\.\w+$/, '').replace(/\?.*$/, ''));
        }
      });
      return results;
    });
    return [...new Set(imgs)].slice(0, 6);
  } catch (e) { return []; }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
