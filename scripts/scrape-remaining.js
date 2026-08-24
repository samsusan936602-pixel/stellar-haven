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

function extractBingImages(html) {
  const images = [];
  const murlPattern = /"murl":"(https?:\/\/[^"]+)"/g;
  let match;
  while ((match = murlPattern.exec(html)) !== null) {
    const url = match[1].replace(/\\u002f/gi, '/');
    if (!url.includes('icon') && !url.includes('logo') && !url.includes('svg') && !url.includes('gif') && !url.includes('bing.com') && !url.includes('microsoft.com')) {
      images.push(url);
    }
  }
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
    const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query) + '&qft=+filterui:photo-photo&form=IRFLTR&first=1';
    const html = await fetchUrl(url);
    return extractBingImages(html).slice(0, 3);
  } catch (e) {
    return [];
  }
}

async function main() {
  // Only process products that still have unsplash/picsum images
  const needUpdate = PRODUCTS.filter(p => 
    !p.images[0] || p.images[0].includes('unsplash') || p.images[0].includes('picsum')
  );
  console.log(`Products needing real images: ${needUpdate.length}`);

  const results = {};
  let count = 0;
  let success = 0;

  for (const p of needUpdate) {
    count++;
    process.stdout.write(`[${count}/${needUpdate.length}] ${p.slug}: `);

    let images = await searchBingImages(p.title);

    if (images.length < 2) {
      images = images.concat(await searchBingImages(p.title + ' ' + p.subcategory.replace(/-/g, ' ')));
    }

    if (images.length < 2) {
      images = images.concat(await searchBingImages(p.title + ' astronomy'));
    }

    images = [...new Set(images)].slice(0, 3);

    if (images.length > 0) {
      results[p.slug] = images;
      success++;
      console.log(`${images.length} images`);
    } else {
      console.log('NO IMAGES');
    }

    await new Promise(r => setTimeout(r, 1500));

    if (count % 15 === 0) {
      console.log(`--- Checkpoint: ${count}/${needUpdate.length}, ${success} found ---`);
      PRODUCTS.forEach(pp => {
        if (results[pp.slug] && results[pp.slug].length > 0) {
          pp.images = results[pp.slug];
        }
      });
      fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));
    }
  }

  let updated = 0;
  PRODUCTS.forEach(p => {
    if (results[p.slug] && results[p.slug].length > 0) {
      p.images = results[p.slug];
      updated++;
    }
  });
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), JSON.stringify(PRODUCTS, null, 2));

  console.log(`\n=== FINAL ===`);
  console.log(`Updated: ${updated}/${needUpdate.length} remaining products`);

  // Final stats
  let real = 0, fallback = 0;
  PRODUCTS.forEach(x => {
    if (x.images[0] && !x.images[0].includes('unsplash') && !x.images[0].includes('picsum')) real++;
    else fallback++;
  });
  console.log(`Total real product images: ${real}/${PRODUCTS.length}, fallback: ${fallback}`);
}

main().catch(console.error);
