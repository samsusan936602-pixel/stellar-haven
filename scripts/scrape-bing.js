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
        'Accept-Language': 'en-US,en;q=0.9',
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

// Extract image URLs from Bing Image Search HTML
function extractBingImages(html) {
  const images = [];
  // Bing embeds image data in JSON within the HTML - look for murl patterns
  const murlPattern = /"murl":"(https?:\/\/[^"]+)"/g;
  let match;
  while ((match = murlPattern.exec(html)) !== null) {
    const url = match[1].replace(/\\u002f/gi, '/');
    // Filter out icons, logos, svgs, tiny thumbnails
    if (!url.includes('icon') && !url.includes('logo') && !url.includes('svg') && !url.includes('gif') && !url.includes('bing.com') && !url.includes('microsoft.com')) {
      images.push(url);
    }
  }
  // Also try data-src patterns
  const dataSrcPattern = /data-src="(https:\/\/[^"]+murl[^"]+)"/g;
  while ((match = dataSrcPattern.exec(html)) !== null) {
    const inner = match[1].match(/murl":"(https?:\/\/[^"]+)"/);
    if (inner) {
      const url = inner[1].replace(/\\u002f/gi, '/');
      if (!url.includes('icon') && !url.includes('logo') && !url.includes('svg')) {
        images.push(url);
      }
    }
  }
  // Also try src patterns for img tags with class mimg
  const srcPattern = /class="mimg"[^>]*src="(https:\/\/[^"]+)"/g;
  while ((match = srcPattern.exec(html)) !== null) {
    const url = match[1];
    if (!url.includes('icon') && !url.includes('logo') && !url.includes('svg') && !url.includes('bing.com')) {
      images.push(url);
    }
  }
  return [...new Set(images)];
}

async function searchBingImages(query) {
  try {
    const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) + '&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR&first=1&tsc=ImageHoverTitle';
    const html = await fetchUrl(url);
    const images = extractBingImages(html);
    return images.slice(0, 3);
  } catch (e) {
    return [];
  }
}

async function main() {
  const results = {};
  let count = 0;
  let success = 0;

  for (const p of PRODUCTS) {
    count++;
    process.stdout.write(`[${count}/${PRODUCTS.length}] ${p.slug}: `);

    // Search with product title + "buy" to get product images
    const query = p.title;
    let images = await searchBingImages(query);

    // If not enough, try with category context
    if (images.length < 2) {
      const query2 = p.title + ' ' + p.subcategory.replace(/-/g, ' ');
      images = images.concat(await searchBingImages(query2));
    }

    // If still not enough, try generic
    if (images.length < 2) {
      const query3 = p.title + ' astronomy product';
      images = images.concat(await searchBingImages(query3));
    }

    images = [...new Set(images)].slice(0, 3);

    if (images.length > 0) {
      results[p.slug] = images;
      success++;
      console.log(`${images.length} images`);
    } else {
      console.log('NO IMAGES');
    }

    // Rate limiting - Bing allows reasonable rate
    await new Promise(r => setTimeout(r, 1200));

    // Checkpoint save every 20 products
    if (count % 20 === 0) {
      console.log(`--- Checkpoint: ${count}/${PRODUCTS.length} done, ${success} with images ---`);
      let partial = 0;
      PRODUCTS.forEach(pp => {
        if (results[pp.slug] && results[pp.slug].length > 0) {
          pp.images = results[pp.slug];
          partial++;
        }
      });
      fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));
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
  console.log(`Updated: ${updated}/${PRODUCTS.length} products with real images`);
  const imgMap = {};
  PRODUCTS.forEach(p => p.images.forEach(i => { imgMap[i] = (imgMap[i] || 0) + 1; }));
  console.log(`Unique images: ${Object.keys(imgMap).length}, Max reuse: ${Math.max(...Object.values(imgMap))}x`);
}

main().catch(console.error);
