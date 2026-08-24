const https = require('https');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      timeout: 15000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let data = ''; res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    }).on('error', reject).on('timeout', () => reject(new Error('timeout')));
  });
}

// Shopify stores expose /products.json and /collections/all/products.json
// Also /search?q= returns product cards with image URLs

const SHOPIFY_STORES = [
  'highpointscientific.com',
  'optcorp.com',
  'astronomics.com',
  'telescope.com',
  'agenaastro.com',
  'skywatcherusa.com',
  'bintel.com.au',
  'firstlightoptics.com',
];

// Generic product image search via DuckDuckGo (no API key needed)
async function searchDDG(query) {
  try {
    const url = 'https://duckduckgo.com/?q=' + encodeURIComponent(query + ' product buy') + '&iax=images&ia=images';
    const html = await fetchUrl(url);
    // DDG embeds image results in JSON within the HTML
    const m = html.match(/"image":"(https?:\/\/[^"]+)"/g) || [];
    let imgs = m.map(x => x.match(/"(https?:\/\/[^"]+)"/)[1]);
    imgs = imgs.filter(u => !u.includes('icon') && !u.includes('logo') && !u.includes('svg') && !u.includes('gif'));
    return [...new Set(imgs)].slice(0, 3);
  } catch { return []; }
}

// Try Shopify product JSON endpoints
async function searchShopify(query, store) {
  try {
    const url = `https://${store}/search?q=${encodeURIComponent(query)}&view=json`;
    const data = await fetchUrl(url);
    let json;
    try { json = JSON.parse(data); } catch { return []; }
    if (json.products) {
      return json.products.slice(0, 3).map(p => {
        if (p.featured_image) return p.featured_image.replace('{width}x{height}', '800x800').replace('.jpg', '_800x800.jpg');
        if (p.images && p.images[0]) return p.images[0].replace('{width}x{height}', '800x800').replace('.jpg', '_800x800.jpg');
        return null;
      }).filter(Boolean);
    }
    return [];
  } catch { return []; }
}

// Google Shopping search (scrape HTML)
async function searchGoogleShopping(query) {
  try {
    const url = 'https://www.google.com/search?q=' + encodeURIComponent(query + ' buy') + '&tbm=shop&tbs=vw:l';
    const html = await fetchUrl(url);
    // Google Shopping image URLs
    const patterns = [
      /"img_url":"(https?:\/\/[^"]+)"/g,
      /data-src="(https:\/\/[^"]*googleusercontent[^"]+)"/g,
      /"(https:\/\/encrypted-tbn\d*\.gstatic\.com\/images\?[^"]+)"/g,
    ];
    let imgs = [];
    for (const p of patterns) {
      const m = html.match(p);
      if (m) {
        m.forEach(x => {
          const url = x.match(/"(https?:\/\/[^"]+)"/)?.[1] || x.match(/data-src="([^"]+)"/)?.[1];
          if (url) imgs.push(url);
        });
      }
      if (imgs.length >= 3) break;
    }
    return [...new Set(imgs)].slice(0, 3);
  } catch { return []; }
}

// Wikipedia/Wikimedia for astronomy items
async function searchWikimedia(query) {
  try {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(query) + '&srnamespace=6&format=json&srlimit=3';
    const data = await fetchUrl(url);
    const json = JSON.parse(data);
    if (!json.query || !json.query.search) return [];
    const fileTitles = json.query.search.map(s => s.title);
    let imgs = [];
    for (const title of fileTitles) {
      try {
        const imgInfoUrl = 'https://commons.wikimedia.org/w/api.php?action=query&titles=' + encodeURIComponent(title) + '&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json';
        const imgData = await fetchUrl(imgInfoUrl);
        const imgJson = JSON.parse(imgData);
        const pages = imgJson.query.pages;
        for (const k of Object.keys(pages)) {
          if (pages[k].imageinfo && pages[k].imageinfo[0] && pages[k].imageinfo[0].thumburl) {
            imgs.push(pages[k].imageinfo[0].thumburl);
          }
        }
      } catch {}
    }
    return imgs.slice(0, 3);
  } catch { return []; }
}

async function main() {
  const results = {};
  let count = 0;

  for (const p of PRODUCTS) {
    count++;
    process.stdout.write(`[${count}/${PRODUCTS.length}] ${p.slug}: `);

    let images = [];

    // Try DDG first (most likely to work)
    images = await searchDDG(p.title);
    
    // Try Google Shopping
    if (images.length < 2) {
      images = images.concat(await searchGoogleShopping(p.title));
    }

    // Try Shopify stores
    if (images.length < 2) {
      for (const store of SHOPIFY_STORES.slice(0, 3)) {
        if (images.length >= 3) break;
        images = images.concat(await searchShopify(p.title, store));
      }
    }

    // Try Wikimedia for educational/space items
    if (images.length < 2) {
      images = images.concat(await searchWikimedia(p.title));
    }

    images = [...new Set(images)].filter(u => u && !u.includes('svg') && !u.includes('icon')).slice(0, 3);

    if (images.length > 0) {
      results[p.slug] = images;
      console.log(`${images.length} images`);
    } else {
      console.log('NO IMAGES');
    }

    await new Promise(r => setTimeout(r, 600));

    if (count % 15 === 0) {
      console.log(`--- Checkpoint: ${count}/${PRODUCTS.length}, ${Object.keys(results).length} updated ---`);
      // Save partial results
      let partial = 0;
      PRODUCTS.forEach(pp => {
        if (results[pp.slug] && results[pp.slug].length > 0) {
          pp.images = results[pp.slug];
          partial++;
        }
      });
      fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));
      console.log(`Partial save: ${partial} products updated so far`);
    }
  }

  // Final save
  let updated = 0;
  PRODUCTS.forEach(p => {
    if (results[p.slug] && results[p.slug].length > 0) {
      p.images = results[p.slug];
      updated++;
    }
  });
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));

  console.log(`\n=== FINAL ===`);
  console.log(`Updated: ${updated}/${PRODUCTS.length}`);
  const imgMap = {};
  PRODUCTS.forEach(p => p.images.forEach(i => { imgMap[i] = (imgMap[i] || 0) + 1; }));
  console.log(`Unique images: ${Object.keys(imgMap).length}, Max reuse: ${Math.max(...Object.values(imgMap))}x`);
}

main().catch(console.error);
