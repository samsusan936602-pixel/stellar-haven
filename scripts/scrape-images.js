const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Product search queries mapped to product slugs
const PRODUCT_QUERIES = {
  // Stargazing Kits
  'astronomy-starter-kit': 'astronomy starter kit stargazing',
  'family-astronomy-kit': 'family astronomy kit kids',
  'advanced-observer-kit': 'telescope accessory kit advanced',
  'pocket-stargazing-kit': 'stargazing kit pocket',
  'night-sky-discovery-set': 'night sky discovery set',
  'cosmic-explorer-bundle': 'astronomy bundle explorer',
  'backyard-observer-kit': 'backyard astronomy observer kit',
  'celestial-starter-pack': 'celestial astronomy starter',
  'junior-astronomer-kit': 'kids astronomy kit',
  'deep-sky-observer-kit': 'deep sky observer kit',
  'lunar-observation-set': 'moon observation set',
  'planetary-explorer-kit': 'planetary observation kit',
  'constellation-hunter-bundle': 'constellation guide bundle',
  'meteor-shower-watch-kit': 'meteor shower watching kit',
  'solar-observation-kit': 'solar observation filter kit',

  // Telescope Accessories - Lens Care
  'premium-lens-cleaning-kit': 'lens cleaning kit telescope',
  'microfiber-lens-cloth-set': 'microfiber lens cloth set',
  'anti-static-lens-brush': 'anti static lens brush',
  'lens-pen-cleaner-pro': 'lens pen cleaner optics',
  'telescope-dust-cover-set': 'telescope dust cover cap',
  'compressed-air-blower': 'camera air blower cleaner',
  'eyepiece-cleaning-solution': 'lens cleaning solution optics',

  // Telescope Accessories - Lens Storage
  'premium-eyepiece-case': 'eyepiece case telescope aluminum',
  'accessory-pouch-deluxe': 'telescope accessory pouch',
  'protective-hard-box': 'hard case foam storage',
  'eyepiece-organizer-tray': 'eyepiece organizer tray',
  'filter-storage-wallet': 'filter storage wallet telescope',
  'soft-lens-pouch-set': 'lens pouch neoprene set',

  // Telescope Accessories - Organization
  'telescope-accessory-tray': 'telescope accessory tray tripod',
  'cable-management-organizer': 'cable organizer velcro',
  'tool-pouch-for-telescope': 'tool pouch roll canvas',
  'mount-accessory-holder': 'mount accessory holder',
  'observation-session-organizer': 'observation organizer tray',
  'telescope-balance-weight-kit': 'telescope counterweight set',
  'dew-shield-with-storage': 'dew shield telescope',

  // Stargazing Gear - Star Maps
  'constellation-star-map-poster': 'constellation map poster',
  'glow-in-the-dark-star-chart': 'glow in the dark star chart',
  'rotating-star-finder': 'planisphere star finder rotating',
  'educational-astronomy-poster-set': 'astronomy poster set educational',
  'custom-star-map-print': 'custom star map print',
  'celestial-wall-chart-deluxe': 'celestial wall chart',
  'pocket-star-guide': 'pocket star guide book',

  // Stargazing Gear - Journals
  'astronomy-observation-journal': 'astronomy observation journal notebook',
  'stargazing-diary': 'stargazing diary leather',
  'moon-phase-tracking-journal': 'moon phase journal',
  'deep-sky-observation-logbook': 'observation logbook astronomy',
  'observation-notebook-refill': 'notebook refill astronomy',

  // Stargazing Gear - Field Accessories
  'red-light-flashlight-pro': 'red light flashlight astronomy',
  'observation-clipboard': 'clipboard with light',
  'outdoor-notebook-holder': 'waterproof notebook holder',
  'headlamp-red-light-mode': 'headlamp red light mode',
  'observation-chair': 'portable folding chair observation',
  'field-tripod-for-binoculars': 'binoculars tripod',
  'warm-observation-gloves': 'touchscreen gloves thermal',
  'thermal-observation-blanket': 'thermal blanket outdoor',

  // Space Decor - Moon Display
  'moon-lamp-3d-printed': '3d moon lamp',
  'lunar-surface-model': 'moon model replica',
  'moon-phase-wall-art': 'moon phase wall art prints',
  'glowing-moon-sphere': 'moon sphere lamp',
  'levitating-moon-lamp': 'levitating moon lamp magnetic',
  'moon-night-light-with-stand': 'moon night light wooden stand',

  // Space Decor - Star Charts Wall Art
  'constellation-canvas-print': 'constellation canvas print',
  'personalized-star-map-framed': 'personalized star map framed',
  'solar-system-poster-art': 'solar system poster art',
  'galaxy-triptych-wall-art': 'galaxy wall art triptych',
  'nebula-print-collection': 'nebula space print set',
  'vintage-astronomy-chart': 'vintage astronomy chart reproduction',

  // Space Decor - Room Decor
  'solar-system-model-set': 'solar system model kit',
  'crystal-planet-display': 'crystal planet stones set',
  'space-themed-throw-pillow-set': 'space throw pillow set',
  'nebula-area-rug': 'space galaxy area rug',
  'astronaut-desk-sculpture': 'astronaut figurine sculpture',
  'galaxy-projector-light': 'galaxy star projector room',
  'planet-mobile-hanging-decor': 'solar system mobile hanging',
  'cosmic-wall-clock': 'space wall clock unique',

  // Storage
  'telescope-hard-case': 'telescope hard case aluminum',
  'compact-travel-bag': 'telescope travel bag',
  'eyepiece-hard-case-deluxe': 'eyepiece hard case deluxe',
  'waterproof-gear-bag': 'waterproof duffel bag',
  'telescope-tube-case': 'telescope tube case padded',
  'accessory-backpack-pro': 'astronomy backpack',
  'astronomy-book-organizer': 'book organizer shelf',
  'poster-storage-tube': 'poster storage tube archival',
  'journal-storage-box': 'storage box archival',
  'collection-display-cabinet': 'wall display cabinet glass',
  'photo-archive-box-set': 'photo archive storage box',
  'document-storage-folder': 'document folder archival',
  'telescope-cover-large': 'telescope cover protective',
  'multi-purpose-gear-box': 'gear storage box adjustable',
  'collection-index-cards-set': 'index cards set tabbed',

  // Kids Education
  'solar-system-flash-cards': 'solar system flash cards kids',
  'constellation-learning-cards': 'constellation cards educational',
  'astronomy-activity-book': 'astronomy activity book kids',
  'planet-identification-guide': 'planet guide kids',
  'space-quiz-card-game': 'space card game educational',
  'interactive-star-wheel': 'star wheel planisphere kids',
  'educational-wall-poster-set': 'educational poster set space',
  'classroom-astronomy-kit': 'classroom astronomy kit teacher',
  'solar-system-chart-laminated': 'solar system chart laminated',
  'moon-phase-learning-chart': 'moon phase chart educational',
  'kids-observation-journal': 'kids observation journal',
  'astronomy-sticker-book': 'space sticker book kids',
};

function fetchUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const newUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
        res.resume();
        fetchUrl(newUrl, maxRedirects - 1).then(resolve).catch(reject);
        return;
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ data, statusCode: res.statusCode, url }));
    }).on('error', reject);
  });
}

async function searchAmazon(query) {
  try {
    const url = 'https://www.amazon.com/s?k=' + encodeURIComponent(query);
    const res = await fetchUrl(url);
    // Extract image URLs from Amazon search results
    const imgMatches = res.data.match(/"hiRes":"(https:\/\/[^"]+)"/g) || res.data.match(/"large":"(https:\/\/[^"]+)"/g) || [];
    return imgMatches.slice(0, 3).map(m => m.match(/"(https:\/\/[^"]+)"/)[1].replace(/\\\//g, '/'));
  } catch (e) {
    return [];
  }
}

async function searchAliExpress(query) {
  try {
    const url = 'https://www.aliexpress.com/wholesale?SearchText=' + encodeURIComponent(query);
    const res = await fetchUrl(url);
    // Extract image URLs from AliExpress search results
    const imgMatches = res.data.match(/"imgUrl":"(https?:\/\/[^"]+)"/g) || [];
    return imgMatches.slice(0, 3).map(m => {
      let url = m.match(/"(https?:\/\/[^"]+)"/)[1];
      url = url.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
      // Upgrade to higher resolution
      url = url.replace(/_\d+x\d+\./, '.');
      return url;
    });
  } catch (e) {
    return [];
  }
}

async function searchPexels(query) {
  try {
    const url = 'https://www.pexels.com/search/' + encodeURIComponent(query) + '/';
    const res = await fetchUrl(url);
    const imgMatches = res.data.match(/https:\/\/images\.pexels\.com\/photos\/\d+\/[^\s"']+/g) || [];
    return imgMatches.slice(0, 3).map(u => u.split('?')[0] + '?auto=compress&w=800');
  } catch (e) {
    return [];
  }
}

async function main() {
  const products = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'products.json'), 'utf8'));
  const results = {};
  let count = 0;
  const total = Object.keys(PRODUCT_QUERIES).length;

  for (const [slug, query] of Object.entries(PRODUCT_QUERIES)) {
    count++;
    process.stdout.write(`[${count}/${total}] ${slug}: `);

    let images = [];

    // Try Amazon first (most reliable product images)
    images = await searchAmazon(query);
    if (images.length < 2) {
      images = images.concat(await searchAliExpress(query));
    }
    if (images.length < 2) {
      images = images.concat(await searchPexels(query));
    }

    // Deduplicate
    images = [...new Set(images)].slice(0, 3);

    if (images.length > 0) {
      results[slug] = images;
      console.log(`${images.length} images found`);
    } else {
      console.log('NO IMAGES FOUND');
      // Keep existing images as fallback
    }

    // Small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 500));
  }

  // Update products.json with new images
  let updated = 0;
  products.forEach(p => {
    if (results[p.slug] && results[p.slug].length > 0) {
      p.images = results[p.slug];
      updated++;
    }
  });

  fs.writeFileSync(
    path.join(__dirname, '..', 'src', 'data', 'products.json'),
    JSON.stringify(products, null, 2)
  );

  console.log(`\nUpdated ${updated}/${products.length} products with real product images`);

  // Stats
  const imgMap = {};
  products.forEach(p => p.images.forEach(i => { imgMap[i] = (imgMap[i] || 0) + 1; }));
  const unique = Object.keys(imgMap).length;
  console.log(`Unique images: ${unique}, Max reuse: ${Math.max(...Object.values(imgMap))}x`);
}

main().catch(console.error);
