const https = require('https');
const fs = require('fs');
const path = require('path');

const PRODUCTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : require('http');
    mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'identity',
      },
      timeout: 10000,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ data, statusCode: res.statusCode, url }));
    }).on('error', reject).on('timeout', () => {
      reject(new Error('timeout'));
    });
  });
}

// Search eBay for product images
async function searchEbay(query) {
  try {
    const url = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(query) + '&_sop=15';
    const res = await fetchUrl(url);
    // eBay image URLs in search results
    const patterns = [
      /"imageUrl":"(https:\/\/[^"]+\.jpg)"/g,
      /"imgUrl":"(https:\/\/[^"]+\.jpg)"/g,
      /src="(https:\/\/i\.ebayimg\.com\/[^"]+)"/g,
      /data-src="(https:\/\/i\.ebayimg\.com\/[^"]+)"/g,
    ];
    let images = [];
    for (const p of patterns) {
      const m = res.data.match(p);
      if (m) {
        m.forEach(x => {
          const url = x.match(/"(https:\/\/[^"]+)"/)?.[1] || x.match(/src="([^"]+)"/)?.[1] || x.match(/data-src="([^"]+)"/)?.[1];
          if (url && !url.includes('thumb') && !url.includes('icon')) {
            // Get larger version
            const clean = url.replace(/~~60_\d+\.jpg/, '~~1.jpg').replace(/s-l\d+\.jpg/, 's-l500.jpg');
            images.push(clean);
          }
        });
      }
      if (images.length >= 3) break;
    }
    return [...new Set(images)].slice(0, 3);
  } catch (e) {
    return [];
  }
}

// Search Bing Images
async function searchBingImages(query) {
  try {
    const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query + ' product') + '&form=HDRSC2&first=1';
    const res = await fetchUrl(url);
    const m = res.data.match(/"murl":"(https?:\/\/[^"]+)"/g) || [];
    let images = m.map(x => x.match(/"murl":"(https?:\/\/[^"]+)"/)?.[1]).filter(Boolean);
    images = images.filter(u => !u.includes('svg') && !u.includes('icon') && !u.includes('logo') && !u.includes('gif'));
    return [...new Set(images)].slice(0, 3);
  } catch (e) {
    return [];
  }
}

// Search specific astronomy retailers
async function searchRetailer(query, site) {
  try {
    const url = `https://${site}/search?q=${encodeURIComponent(query)}`;
    const res = await fetchUrl(url);
    const patterns = [
      /src="(https:\/\/[^"]*\/cdn\/[^"]*\.(jpg|jpeg|png|webp)[^"]*)"/gi,
      /src="(https:\/\/[^"]*\/products\/[^"]*\.(jpg|jpeg|png|webp)[^"]*)"/gi,
      /data-src="(https:\/\/[^"]+\.(jpg|jpeg|png|webp)[^"]*)"/gi,
    ];
    let images = [];
    for (const p of patterns) {
      const m = res.data.match(p);
      if (m) {
        m.forEach(x => {
          const url = x.match(/src="([^"]+)"/i)?.[1] || x.match(/data-src="([^"]+)"/i)?.[1];
          if (url) images.push(url.replace(/\?v=\d+.*$/, '?v=1').replace(/_\d+x\d+/, '_800x800'));
        });
      }
      if (images.length >= 3) break;
    }
    return [...new Set(images)].slice(0, 3);
  } catch (e) {
    return [];
  }
}

const PRODUCT_QUERIES = {};
PRODUCTS.forEach(p => {
  // Use the product title as search query
  PRODUCT_QUERIES[p.slug] = p.title;
});

async function main() {
  const results = {};
  let count = 0;
  const slugs = Object.keys(PRODUCT_QUERIES);
  const total = slugs.length;

  for (const slug of slugs) {
    count++;
    const query = PRODUCT_QUERIES[slug];
    process.stdout.write(`[${count}/${total}] ${slug}: `);

    let images = [];

    // Try eBay first
    images = await searchEbay(query);
    
    // Try Bing Images if not enough
    if (images.length < 2) {
      const bing = await searchBingImages(query);
      images = images.concat(bing);
    }

    // Try astronomy-specific retailer
    if (images.length < 2) {
      const retailer = await searchRetailer(query, 'www.telescope.com');
      images = images.concat(retailer);
    }

    // Deduplicate
    images = [...new Set(images)].slice(0, 3);

    if (images.length > 0) {
      results[slug] = images;
      console.log(`${images.length} images`);
    } else {
      console.log('NO IMAGES (will keep existing)');
    }

    // Rate limiting
    await new Promise(r => setTimeout(r, 800));
    
    // Progress checkpoint every 20 products
    if (count % 20 === 0) {
      console.log(`--- Checkpoint: ${count}/${total} processed, ${Object.keys(results).length} updated ---`);
    }
  }

  // Update products.json
  let updated = 0;
  PRODUCTS.forEach(p => {
    if (results[p.slug] && results[p.slug].length > 0) {
      p.images = results[p.slug];
      updated++;
    }
  });

  fs.writeFileSync(
    path.join(__dirname, '..', 'src', 'data', 'products.json'),
    JSON.stringify(PRODUCTS, null, 2)
  );

  console.log(`\n=== RESULTS ===`);
  console.log(`Updated: ${updated}/${PRODUCTS.length} products`);
  
  const imgMap = {};
  PRODUCTS.forEach(p => p.images.forEach(i => { imgMap[i] = (imgMap[i] || 0) + 1; }));
  const unique = Object.keys(imgMap).length;
  console.log(`Unique images: ${unique}, Max reuse: ${Math.max(...Object.values(imgMap))}x`);
}

main().catch(console.error);
