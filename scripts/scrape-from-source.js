/**
 * Scrape product images from each product's sourceUrl page.
 * Visits the actual product page, extracts og:image + product img tags,
 * downloads the best product image. 1 product = 1 sourceUrl = 1 image.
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

function fetchUrl(url, maxRedirects = 8) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http')
          ? res.headers.location
          : new URL(res.headers.location, url).href;
        res.resume();
        fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode + ' for ' + url));
        return;
      }
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ html: data, finalUrl: url }));
    }).on('error', reject).on('timeout', () => reject(new Error('timeout for ' + url)));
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
      timeout: 20000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const newUrl = res.headers.location.startsWith('http')
          ? res.headers.location
          : new URL(res.headers.location, url).href;
        res.resume();
        downloadImage(newUrl, dest).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isWebp = buf[0] === 0x52 && buf[1] === 0x49;
        if (!isJpeg && !isPng && !isWebp) { reject(new Error('Not image')); return; }
        if (buf.length < 10000) { reject(new Error('Too small: ' + buf.length)); return; }
        fs.writeFileSync(dest, buf);
        resolve(buf.length);
      });
    }).on('error', reject).on('timeout', () => reject(new Error('download timeout')));
  });
}

/**
 * Extract product image URLs from a product page HTML.
 * Priority: og:image > twitter:image > large <img> in product area > data-src
 */
function extractProductImages(html, baseUrl) {
  const images = [];

  // 1. og:image meta tag
  const ogMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  if (ogMatch) {
    images.push(resolveUrl(ogMatch[1], baseUrl));
  }

  // 2. twitter:image
  const twMatch = html.match(/<meta\s+name="twitter:image"\s+content="([^"]+)"/i);
  if (twMatch) {
    images.push(resolveUrl(twMatch[1], baseUrl));
  }

  // 3. Large <img> tags with product-related classes/ids
  const imgRegex = /<img[^>]+src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"[^>]*>/gi;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const src = match[0];
    const url = resolveUrl(match[1], baseUrl);
    // Skip icons, logos, sprites, tiny thumbs
    if (
      !url.includes('icon') &&
      !url.includes('logo') &&
      !url.includes('sprite') &&
      !url.includes('placeholder') &&
      !url.includes('blank') &&
      !url.includes('1x1') &&
      !url.includes('pixel') &&
      !url.includes('banner') &&
      !url.includes('nav') &&
      !url.includes('header') &&
      !url.includes('footer') &&
      !url.includes('favicon')
    ) {
      images.push(url);
    }
  }

  // 4. data-src lazy-loaded images
  const dataSrcRegex = /data-src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi;
  while ((match = dataSrcRegex.exec(html)) !== null) {
    const url = resolveUrl(match[1], baseUrl);
    if (
      !url.includes('icon') &&
      !url.includes('logo') &&
      !url.includes('sprite') &&
      !url.includes('placeholder')
    ) {
      images.push(url);
    }
  }

  // 5. srcset images
  const srcsetRegex = /srcset="([^"]+)"/gi;
  while ((match = srcsetRegex.exec(html)) !== null) {
    const srcset = match[1];
    // Take the highest resolution
    const candidates = srcset.split(',').map(s => {
      const parts = s.trim().split(/\s+/);
      return { url: resolveUrl(parts[0], baseUrl), w: parts[1] ? parseInt(parts[1]) : 0 };
    });
    candidates.sort((a, b) => b.w - a.w);
    if (candidates.length > 0) {
      const url = candidates[0].url;
      if (
        !url.includes('icon') &&
        !url.includes('logo') &&
        !url.includes('sprite') &&
        !url.includes('placeholder')
      ) {
        images.push(url);
      }
    }
  }

  return [...new Set(images)];
}

function resolveUrl(url, baseUrl) {
  if (url.startsWith('http')) return url;
  if (url.startsWith('//')) return 'https:' + url;
  if (url.startsWith('/')) {
    try { return new URL(baseUrl).origin + url; } catch { return url; }
  }
  try { return new URL(url, baseUrl).href; } catch { return url; }
}

/**
 * If sourceUrl fails, fall back to Bing search with product title + source domain.
 */
async function searchBingFallback(query) {
  try {
    const searchUrl = 'https://cn.bing.com/images/search?q=' + encodeURIComponent(query) +
      '&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR&first=1';
    const { html } = await fetchUrl(searchUrl);
    const decoded = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const murls = [];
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
        murls.push(url);
      }
    }
    return [...new Set(murls)];
  } catch { return []; }
}

async function processProduct(p, index) {
  process.stdout.write('[' + (index + 1) + '/' + PRODUCTS.length + '] ' + p.slug + ': ');

  // Clean old images
  const oldFiles = fs.readdirSync(OUT_DIR).filter(f => f.startsWith(p.slug + '-'));
  oldFiles.forEach(f => { try { fs.unlinkSync(path.join(OUT_DIR, f)); } catch (_) {} });

  const sourceUrl = p.sourceUrl;
  let candidates = [];

  // Step 1: Try fetching the source page
  try {
    const { html, finalUrl } = await fetchUrl(sourceUrl);
    candidates = extractProductImages(html, finalUrl);
    process.stdout.write('page(' + candidates.length + ' imgs) ');
  } catch (e) {
    process.stdout.write('page-FAIL(' + e.message + ') ');
  }

  // Step 2: If page fetch failed or no images, Bing fallback with title + domain
  if (candidates.length === 0) {
    let domain = '';
    try { domain = new URL(sourceUrl).hostname.replace('www.', ''); } catch {}
    const query = p.title + ' ' + domain;
    candidates = await searchBingFallback(query);
    process.stdout.write('bing-fallback(' + candidates.length + ') ');
  }

  // Step 3: If still no candidates, try generic Bing search
  if (candidates.length === 0) {
    candidates = await searchBingFallback(p.title + ' product');
    process.stdout.write('bing-generic(' + candidates.length + ') ');
  }

  if (candidates.length === 0) {
    console.log('NO IMAGES');
    return false;
  }

  // Download: try each candidate until we get 2 good images
  const localImages = [];
  for (const candUrl of candidates) {
    if (localImages.length >= 2) break;
    const ext = candUrl.match(/\.(jpg|jpeg|png|webp)/i)
      ? '.' + candUrl.match(/\.(jpg|jpeg|png|webp)/i)[1].toLowerCase().replace('jpeg', 'jpg')
      : '.jpg';
    const filename = p.slug + '-' + localImages.length + ext;
    const dest = path.join(OUT_DIR, filename);
    try {
      const sz = await downloadImage(candUrl, dest);
      localImages.push('/images/products/' + filename);
      process.stdout.write('OK(' + Math.round(sz / 1024) + 'KB) ');
    } catch (e) {
      process.stdout.write('x ');
      try { fs.unlinkSync(dest); } catch (_) {}
    }
  }

  if (localImages.length > 0) {
    p.images = localImages;
    console.log('=> ' + localImages.length + ' images');
    return true;
  } else {
    console.log('ALL DOWNLOADS FAILED');
    return false;
  }
}

async function main() {
  let success = 0;
  let totalDl = 0;

  for (let i = 0; i < PRODUCTS.length; i++) {
    const ok = await processProduct(PRODUCTS[i], i);
    if (ok) success++;

    // Rate limiting
    await new Promise(r => setTimeout(r, 500));

    // Checkpoint every 5
    if ((i + 1) % 5 === 0) {
      fs.writeFileSync(
        path.join(__dirname, '..', 'src', 'data', 'products.json'),
        JSON.stringify(PRODUCTS, null, 2)
      );
      console.log('--- ckpt ' + (i + 1) + '/' + PRODUCTS.length + ', ok=' + success + ' ---');
    }
  }

  // Final save
  fs.writeFileSync(
    path.join(__dirname, '..', 'src', 'data', 'products.json'),
    JSON.stringify(PRODUCTS, null, 2)
  );

  console.log('\n=== DONE ===');
  console.log('Updated: ' + success + '/' + PRODUCTS.length);

  // Verify
  let missing = 0, tiny = 0;
  PRODUCTS.forEach(p => {
    p.images.forEach(img => {
      const fp = path.join(OUT_DIR, path.basename(img));
      if (!fs.existsSync(fp)) { missing++; console.log('MISSING: ' + p.slug + ' ' + img); }
      else {
        const sz = fs.statSync(fp).size;
        if (sz < 15000) { tiny++; console.log('TINY: ' + p.slug + ' ' + Math.round(sz/1024) + 'KB'); }
      }
    });
  });
  console.log('Missing: ' + missing + ', Tiny: ' + tiny);
}

main().catch(console.error);
