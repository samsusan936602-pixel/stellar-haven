/**
 * Verify every product by scraping Amazon product DETAIL PAGES (not search results).
 * For each product: search Amazon -> click first result -> extract images from detail page.
 * Replaces old images with verified ones from the actual product page.
 * Products that can't be verified are deleted.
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

function getHash(fp) { return crypto.createHash('md5').update(fs.readFileSync(fp)).digest('hex').slice(0, 12); }

async function scrapeAmazonProduct(page, query) {
  const searchUrl = 'https://www.amazon.com/s?k=' + encodeURIComponent(query);
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    if (await page.$('input[name="captchacharacters"]')) return { error: 'CAPTCHA' };

    const productLink = await page.evaluate(() => {
      const results = document.querySelectorAll('div[data-component-type="s-search-result"]');
      for (const r of results) {
        const link = r.querySelector('a.a-link-normal.s-no-outline[href*="/dp/"], a[href*="/dp/"]');
        if (link) {
          const title = r.querySelector('h2 a span, h2 span');
          if (title && title.textContent.trim().length > 5) return link.href;
        }
      }
      const dpLink = document.querySelector('a[href*="/dp/"]');
      return dpLink ? dpLink.href : null;
    });

    if (!productLink) return { error: 'No product found' };

    await page.goto(productLink, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(3000);
    if (await page.$('input[name="captchacharacters"]')) return { error: 'CAPTCHA on product page' };

    const data = await page.evaluate(() => {
      const result = { title: '', price: 0, images: [], specs: {}, brand: '' };
      const titleEl = document.querySelector('#productTitle, #title');
      if (titleEl) result.title = titleEl.textContent.trim();
      const brandEl = document.querySelector('#bylineInfo, .po-brand .a-span9');
      if (brandEl) result.brand = brandEl.textContent.trim().replace(/^Visit the\s+/i, '').replace(/\s+Store$/i, '');
      const priceEl = document.querySelector('.a-price .a-offscreen, #priceblock_ourprice, #priceblock_dealprice');
      if (priceEl) { const txt = priceEl.textContent.replace(/[^0-9.]/g, ''); result.price = parseFloat(txt) || 0; }

      // Images from landingImage
      const mainImg = document.querySelector('#landingImage, #imgBlkFront');
      if (mainImg) {
        const hiRes = mainImg.getAttribute('data-old-hires');
        if (hiRes) result.images.push(hiRes);
        const dynImg = mainImg.getAttribute('data-a-dynamic-image');
        if (dynImg) {
          try { const parsed = JSON.parse(dynImg); Object.keys(parsed).sort((a,b)=>parsed[b]-parsed[a]).forEach(u=>{if(!result.images.includes(u))result.images.push(u)}); } catch(_){}
        }
      }

      // Images from colorImages JSON
      document.querySelectorAll('script').forEach(s => {
        const text = s.textContent;
        if (text && text.includes("'colorImages'") && text.includes("'initial'")) {
          const match = text.match(/'initial':\s*(\[.*?\])/s);
          if (match) { try { JSON.parse(match[1]).forEach(img => { if (img.hiRes && !result.images.includes(img.hiRes)) result.images.push(img.hiRes); else if (img.large && !result.images.includes(img.large)) result.images.push(img.large); }); } catch(_){} }
        }
      });

      // Images from altImages
      document.querySelectorAll('#altImages img, #imageBlock img').forEach(img => {
        let src = img.src || img.getAttribute('data-src') || '';
        if (src && src.includes('m.media-amazon.com') && !src.includes('icon') && !src.includes('sprite') && !src.includes('transparent')) {
          const hi = src.replace(/\._[A-Z]+_\d+_\./, '._AC_SL1500_.');
          if (!result.images.includes(hi)) result.images.push(hi);
        }
      });

      // Fallback: any large Amazon image
      if (result.images.length === 0) {
        document.querySelectorAll('img').forEach(img => {
          const src = img.src;
          if (src && src.includes('m.media-amazon.com') && img.naturalWidth > 200 && !src.includes('icon') && !src.includes('logo') && !src.includes('sprite')) {
            const hi = src.replace(/\._[A-Z]+_\d+_\./, '._AC_SL1500_.');
            if (!result.images.includes(hi)) result.images.push(hi);
          }
        });
      }

      // Specs from tables
      document.querySelectorAll('#productDetails_techSpec_section_1 tr, #productDetails_detailBullets_sections1 tr, .a-normal.a-spacing-micro tr').forEach(row => {
        const th = row.querySelector('th, .a-text-bold');
        const td = row.querySelector('td');
        if (th && td) { const k = th.textContent.trim(); const v = td.textContent.trim(); if (k && v && k.length < 50 && v.length < 200 && k !== v) result.specs[k] = v; }
      });

      // About this item
      document.querySelectorAll('#feature-bullets li span.a-list-item').forEach(b => {
        const text = b.textContent.trim();
        if (text && text.length > 10 && text.length < 200 && !text.includes('See more')) {
          const ci = text.indexOf(':');
          if (ci > 0 && ci < 30) { const k = text.substring(0, ci).trim(); const v = text.substring(ci+1).trim(); if (k && v && !result.specs[k]) result.specs[k] = v; }
        }
      });

      return result;
    });

    if (!data.title || data.images.length < 2) return { error: 'Incomplete data' };
    return { data, productUrl: productLink.split('?')[0] };
  } catch (e) { return { error: e.message }; }
}

async function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf8'));
  console.log(`Loaded ${products.length} products. Re-scraping from Amazon detail pages...`);

  const browser = await chromium.launch({ headless: true, args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'] });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 }, locale: 'en-US',
  });
  const page = await context.newPage();

  const verified = [];
  const deleted = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const searchQuery = p.title.replace(/\|.*$/, '').trim();
    process.stdout.write(`[${i+1}/${products.length}] ${p.slug}: `);

    // Delete old images
    for (let j = 0; j < 2; j++) { const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`); if (fs.existsSync(fp)) fs.unlinkSync(fp); }

    const result = await scrapeAmazonProduct(page, searchQuery);

    if (result.error || !result.data) {
      console.log(`FAILED (${result.error || 'no data'}) -> deleting product`);
      deleted.push(p);
      await page.waitForTimeout(1200);
      continue;
    }

    const data = result.data;
    process.stdout.write(`OK "${data.title.substring(0,40)}..." ${data.images.length}imgs `);

    // Download images
    const savedHashes = new Set();
    const newImages = [];
    for (let j = 0; j < data.images.length && newImages.length < 2; j++) {
      const destPath = path.join(OUT_DIR, `${p.slug}-${newImages.length}.jpg`);
      try {
        const buf = await downloadBuffer(data.images[j]);
        const size = await processAndSave(buf, destPath);
        if (size < 10240) { try { fs.unlinkSync(destPath); } catch(_){} continue; }
        const h = getHash(destPath);
        if (savedHashes.has(h)) { fs.unlinkSync(destPath); continue; }
        savedHashes.add(h);
        newImages.push(`/images/products/${p.slug}-${newImages.length}.jpg`);
        process.stdout.write(`IMG(${Math.round(size/1024)}KB) `);
      } catch (e) { process.stdout.write('x '); try { fs.unlinkSync(destPath); } catch(_){} }
    }

    if (newImages.length < 2) {
      console.log(`=> Only ${newImages.length} images, deleting product`);
      for (let j = 0; j < 2; j++) { const fp = path.join(OUT_DIR, `${p.slug}-${j}.jpg`); if (fs.existsSync(fp)) fs.unlinkSync(fp); }
      deleted.push(p);
      await page.waitForTimeout(1200);
      continue;
    }

    // Update product with verified data from Amazon
    p.title = data.title.length > 80 ? data.title.substring(0, 77).trim() + '...' : data.title;
    p.price = data.price || p.price;
    p.compareAtPrice = data.price > 0 ? Math.round(data.price * 1.25 * 100) / 100 : p.compareAtPrice;
    p.images = newImages;
    p.sourceUrl = result.productUrl;

    // Update specs with real data from Amazon
    if (Object.keys(data.specs).length > 0) {
      const cleanSpecs = {};
      if (data.brand) cleanSpecs['Brand'] = data.brand;
      Object.entries(data.specs).slice(0, 10).forEach(([k, v]) => {
        if (v && v !== k && v.trim() !== '' && v.length < 100) cleanSpecs[k] = v;
      });
      if (Object.keys(cleanSpecs).length > 0) p.specifications = cleanSpecs;
    }

    // Update description from Amazon title + specs
    const specStr = Object.entries(p.specifications).map(([k,v]) => `${k}: ${v}`).join('. ');
    p.description = `${p.title}. ${specStr}.`;
    p.shortDescription = p.title.substring(0, 120) + '...';

    verified.push(p);
    console.log('=> VERIFIED');
    await page.waitForTimeout(1200);

    if ((i + 1) % 10 === 0) console.log(`--- Checkpoint: ${i+1}/${products.length} verified=${verified.length} deleted=${deleted.length} ---`);
  }

  await browser.close();

  // Re-number IDs
  verified.forEach((p, i) => { p.id = `prod_${1000 + i}`; p.sku = `SH-${1001 + i}`; });

  // Write updated products.json
  fs.writeFileSync(PRODUCTS_JSON, JSON.stringify(verified, null, 2));

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Verified: ${verified.length}, Deleted: ${deleted.length}`);
  if (deleted.length > 0) { console.log('Deleted products:'); deleted.forEach(p => console.log(`  - ${p.title}`)); }

  // Verify all images exist
  let missing = 0;
  verified.forEach(p => { p.images.forEach(img => { const fp = path.join(__dirname, '..', 'public', img); if (!fs.existsSync(fp) || fs.statSync(fp).size < 5000) { console.log(`  MISSING: ${img}`); missing++; } }); });
  if (missing === 0) console.log('All verified products have valid images.');

  // Check for duplicate images
  const hashMap = {};
  verified.forEach(p => { p.images.forEach(img => { const fp = path.join(__dirname, '..', 'public', img); if (fs.existsSync(fp)) { const h = getHash(fp); if (!hashMap[h]) hashMap[h] = []; hashMap[h].push(img); } }); });
  const dupes = Object.entries(hashMap).filter(([h, f]) => f.length > 1);
  console.log(`\nImage uniqueness: ${Object.keys(hashMap).length} unique, ${dupes.length} duplicate groups`);
  if (dupes.length > 0) dupes.forEach(([h, f]) => console.log(`  DUP: ${f.join(', ')}`));
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
