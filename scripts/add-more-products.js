#!/usr/bin/env node
/**
 * Add more products to reach 70+ total.
 * Reads existing products.json, appends new products, downloads images.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = path.join(__dirname, '..');
const PRODUCTS_DIR = path.join(PROJECT_ROOT, 'public', 'images', 'products');
const DATA_DIR = path.join(PROJECT_ROOT, 'src', 'data');
const JSON_PATH = path.join(DATA_DIR, 'products.json');

const IMG = {
  telescopeRefractor: '1532012197267-da84d127e765',
  telescopeReflector: '1457364887197-9bbb0c4ae6ce',
  telescopeComputerized: '1606293459339-aa5d34a7b0e1',
  telescopeTabletop: '1543722530-d2c3201371e7',
  telescopeAdvanced: '1446776877081-d282a0f896e2',
  telescopeDobsonian: '1465101046530-73398c7f28ca',
  astrophotography: '1487744480471-9ca1bca6fb7d',
  binoculars: '1517842645767-c639042777db',
  lensCleaning: '1551803091-e20673f15770',
  microfiber: '1581789694928-93da6fa1abae',
  lensPen: '1599640842225-85d111c60e6b',
  caseAluminum: '1604335399093-a1c0e5f5e6a8',
  caseWaterproof: '1604079628040-94301bb21b91',
  filterWallet: '1614728263952-84ea256f9674',
  accessoryTray: '1455390582262-044cdead277a',
  cableOrganizer: '1565008576549-57569a49371d',
  dewShield: '1517535497481-5a29a3ce5c0c',
  starChart: '1475277361194-87e9c63d9c28',
  planisphere: '1534723452862-4c874018d66d',
  glowChart: '1517248135467-4c7edcad34c4',
  logbook: '1456324504439-367cee3b3c32',
  fieldDiary: '1547826039-dfc308ac77a3',
  moonJournal: '1581090809315-5097c98d1c3f',
  redFlashlight: '1487014679447-9f8336841d58',
  fieldTripod: '1606293459339-aa5d34a7b0e1',
  headlamp: '1518709268805-4e9042af2176',
  moonLamp: '1635070041078-e363dbe005cb',
  moonGlobe: '1568667256549-094345857637',
  levitatingMoon: '1543722530-d2c3201371e7',
  constellationCanvas: '1462331940025-496dfbfc7564',
  galaxyTriptych: '1465447142348-e5555ed35cba',
  customStarMap: '1419242902214-272b3f66ee7a',
  galaxyProjector: '1614314107768-6018061b5b72',
  solarSystemMobile: '1614728894747-a63436a4be5c',
  astronautSculpture: '1564429238817-3a9b3a1f8a3',
  telescopeCase: '1606166187734-a4cb74079037',
  travelBag: '1592924357228-91a4daadcfea',
  gearDuffel: '1559128010-7c1ad6e1b6a5',
  posterTube: '1574087085292-76b9b6016e8e',
  archivalBox: '1638536532686-d610adfc8e5c',
  displayCabinet: '1579489770637-9b3b2b3c4e1f',
  flashCards: '1532186531008-2439c5c2e86e',
  activityBook: '1518770660439-4636190af475',
  starWheel: '1564363810438-2b5b3c6c8e1d',
  educationalPosters: '1503676260728-1c00da094a0b',
  classroomKit: '1497486751825-1233686d5d80',
  solarSystemChart: '1451187580459-43490279c0fa',
  // New image IDs for additional products
  telescopeEyepiece: '1604336704423-9011-4c6c8e0a6a1c',
  telescopeFilter: '1572025442646-8660161c9c48',
  telescopeMount: '1581091226825-a6a2a5aee158',
  nightSky: '1530124566582-a618bc2615dc',
  starTrail: '1451187580459-43490279c0fa',
  milkyWay: '1419242902214-272b3f66ee7a',
  nebula: '1462331940025-496dfbfc7564',
  planetJupiter: '1614728263952-84ea256f9674',
  planetSaturn: '1635070041078-e363dbe005cb',
  moonPhase: '1517248135467-4c7edcad34c4',
  spaceStation: '1457364887197-9bbb0c4ae6ce',
  rocket: '1517976547714-72022cfb3745',
  galaxyArt: '1465447142348-e5555ed35cba',
  cosmicArt: '1419242902214-272b3f66ee7a',
  telescopeSmall: '1532012197267-da84d127e765',
  binocularsSmall: '1517842645767-c639042777db',
  starMapBook: '1547826039-dfc308ac77a3',
  observationNotebook: '1581090809315-5097c98d1c3f',
  redLight: '1487014679447-9f8336841d58',
  warmGloves: '1547036967-23d11aacaee0',
  thermalBlanket: '1551803091-e20673f15770',
  observationChair: '1565008576549-57569a49371d',
  bookOrganizer: '1604335399093-a1c0e5f5e6a8',
  indexCards: '1532186531008-2439c5c2e86e',
  photoArchive: '1638536532686-d610adfc8e5c',
  documentFolder: '1614728263952-84ea256f9674',
  multiGearBox: '1604079628040-94301bb21b91',
  telescopeCover: '1606166187734-a4cb74079037',
  stickerBook: '1518770660439-4636190af475',
  planetGuide: '1564363810438-2b5b3c6c8e1d',
  spaceQuiz: '1503676260728-1c00da094a0b',
  moonNightLight: '1635070041078-e363dbe005cb',
  nebulaPrint: '1465447142348-e5555ed35cba',
  vintageChart: '1543722530-d2c3201371e7',
  cosmicClock: '1564429238817-3a9b3a1f8a3',
  throwPillow: '1517248135467-4c7edcad34c4',
  areaRug: '1419242902214-272b3f66ee7a',
  crystalPlanet: '1568667256549-094345857637',
};

function downloadImage(url, filepath) {
  try {
    execSync(`curl -s -L -o "${filepath}" "${url}"`, { timeout: 30000 });
    const stats = fs.statSync(filepath);
    if (stats.size < 5000) {
      fs.unlinkSync(filepath);
      return false;
    }
    return true;
  } catch (e) {
    if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
    return false;
  }
}

function processImage(inputPath, outputPath) {
  try {
    const sharp = require('sharp');
    const tmpPath = outputPath + '.tmp.jpg';
    sharp(inputPath)
      .resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .jpeg({ quality: 88, mozjpeg: true })
      .toFile(tmpPath)
      .then(() => {
        fs.unlinkSync(inputPath);
        fs.renameSync(tmpPath, outputPath);
      });
    return true;
  } catch (e) {
    return true;
  }
}

function makeImageUrl(photoId) {
  return `https://images.unsplash.com/photo-${photoId}?w=800&h=800&fit=contain&q=80`;
}

// ============ NEW PRODUCT DEFINITIONS (22 additional) ============
const NEW_PRODUCTS = [
  // === Stargazing Kits / beginner-kit (+1) ===
  ['Celestron PowerSeeker 80EQ Refractor', 'stargazing-kits', 'beginner-kit', 64.95, 84.95,
   'Entry-level refractor telescope on a German equatorial mount. 80mm aperture with 900mm focal length. Includes two eyepieces, 3x Barlow lens, and finderscope. Great value for first-time telescope buyers.',
   {'Aperture': '80mm', 'Focal Length': '900mm', 'Focal Ratio': 'f/11', 'Eyepieces': '20mm (45x), 4mm (225x)', 'Mount': 'German Equatorial', 'Weight': '12 lbs', 'Included': '2 eyepieces, 3x Barlow, finderscope, tripod'},
   ['Aluminum', 'Glass'],
   [],
   ['telescope', 'beginner', 'refractor'], null, false,
   [IMG.telescopeRefractor, IMG.telescopeSmall]],

  // === Stargazing Kits / family-kit (+1) ===
  ['Sky-Watcher Heritage 150 Tabletop Dobsonian', 'stargazing-kits', 'family-kit', 299.95, 349.95,
   '150mm parabolic Dobsonian reflector on a compact tabletop base. Collapsible tube for easy transport. Provides excellent views of planets and deep-sky objects. Perfect for family astronomy.',
   {'Aperture': '150mm (6")', 'Focal Length': '1200mm', 'Focal Ratio': 'f/8', 'Focuser': '1.25" rack-and-pinion', 'Mount': 'Tabletop Dobsonian', 'Weight': '22 lbs', 'Features': 'Collapsible tube design'},
   ['Aluminum', 'Glass', 'Wood'],
   [],
   ['telescope', 'family', 'dobsonian'], null, false,
   [IMG.telescopeDobsonian, IMG.telescopeTabletop]],

  // === Stargazing Kits / advanced-kit (+2) ===
  ['Celestron NexStar 8SE Computerized', 'stargazing-kits', 'advanced-kit', 899.00, 1099.00,
   'Computerized Schmidt-Cassegrain with 8-inch aperture and GoTo mount. 40,000+ object database with SkyAlign technology. Portable single-arm fork mount. Includes 25mm eyepiece and StarPointer finderscope.',
   {'Aperture': '203mm (8")', 'Focal Length': '2032mm', 'Focal Ratio': 'f/10', 'Database': '40,000+ objects', 'Mount': 'Computerized Altazimuth', 'Tracking': 'Sidereal, solar, lunar', 'Weight': '33 lbs'},
   ['Aluminum', 'Glass'],
   [{name: 'Bundle', options: ['OTA Only', 'Full Kit with Accessories']}],
   ['telescope', 'advanced', 'goto'], null, false,
   [IMG.telescopeComputerized, IMG.telescopeAdvanced]],

  ['Sky-Watcher EvoStar 72ED APO Refractor', 'stargazing-kits', 'advanced-kit', 549.00, 649.00,
   'Premium 72mm doublet ED apochromatic refractor for astrophotography and visual use. Extra-low dispersion glass minimizes chromatic aberration. Includes 2-inch Crayford focuser and tube rings.',
   {'Aperture': '72mm', 'Focal Length': '420mm', 'Focal Ratio': 'f/5.8', 'Glass': 'ED doublet APO', 'Focuser': '2" Crayford dual-speed', 'Weight': '8 lbs', 'Tube Rings': 'Included'},
   ['Aluminum', 'Glass'],
   [{name: 'Config', options: ['OTA Only', 'OTA + Case']}],
   ['telescope', 'advanced', 'apo'], null, false,
   [IMG.astrophotography, IMG.telescopeRefractor]],

  // === Telescope Accessories / lens-care (+1) ===
  ['Giottos Rocket Air Blaster Large', 'telescope-accessories', 'lens-care', 16.95, 21.95,
   'Large handheld rocket-shaped air blower for safe, chemical-free dust removal from telescope optics. No CFCs, no refills needed. Squeeze bulb design generates a powerful blast of clean air.',
   {'Type': 'Manual squeeze bulb', 'Material': 'Natural rubber', 'Size': '7.5 inch', 'Nozzle': 'Removable', 'Weight': '3.2 oz'},
   ['Rubber'],
   [{name: 'Size', options: ['Medium', 'Large']}],
   ['telescope', 'lens-care', 'blower'], null, false,
   [IMG.lensCleaning, IMG.lensPen]],

  // === Telescope Accessories / lens-storage (+1) ===
  ['Orion Deluxe Eyepiece and Filter Kit 1.25"', 'telescope-accessories', 'lens-storage', 149.95, 189.95,
   'Complete eyepiece and filter kit with 5 Sirius Plossl eyepieces (6mm, 9mm, 13mm, 17mm, 32mm), 6 colored planetary filters, 1 moon filter, and an aluminum case with custom foam inserts.',
   {'Eyepieces': '5 (6mm, 9mm, 13mm, 17mm, 32mm)', 'Filters': '6 planetary + 1 moon', 'Format': '1.25"', 'Case': 'Aluminum with die-cut foam', 'Foam': 'Custom pluck-and-pull'},
   ['Aluminum', 'Glass'],
   [{name: 'Kit', options: ['5-Piece Set', '7-Piece Set']}],
   ['telescope', 'eyepiece', 'kit'], null, false,
   [IMG.caseAluminum, IMG.telescopeEyepiece]],

  // === Telescope Accessories / telescope-organization (+2) ===
  ['Celestron Counterweight Set 11lb', 'telescope-accessories', 'telescope-organization', 39.95, 49.95,
   'Set of two counterweights (5lb and 6lb) for Celestron Advanced VX and CGEM mounts. Sliding design with brass locking screws. Anodized black finish for corrosion resistance.',
   {'Weights': '5lb + 6lb (11lb total)', 'Compatibility': 'Advanced VX, CGEM mounts', 'Material': 'Anodized steel', 'Locking': 'Brass thumbscrew'},
   ['Steel', 'Brass'],
   [{name: 'Weight', options: ['5lb', '6lb', '11lb Set']}],
   ['telescope', 'counterweight'], null, false,
   [IMG.telescopeMount, IMG.accessoryTray]],

  ['Orion BenchMate Observation Work Station', 'telescope-accessories', 'telescope-organization', 69.95, 89.95,
   'Portable folding work station for telescope accessories. Features a weather-resistant surface, 6 mesh pockets for eyepieces, and a padded top for laptop or notebooks. Folds flat for transport.',
   {'Material': '600D polyester with MDF board', 'Pockets': '6 mesh', 'Folded Size': '16 x 12 x 2 inch', 'Open Size': '16 x 12 x 10 inch', 'Weight': '3 lbs'},
   ['Polyester', 'MDF'],
   [],
   ['telescope', 'workstation', 'accessory'], null, false,
   [IMG.accessoryTray, IMG.cableOrganizer]],

  // === Stargazing Gear / star-maps (+1) ===
  ['Pocket Night Sky Guide Book', 'stargazing-gear', 'star-maps', 16.95, 21.95,
   'Compact 256-page pocket guide to the night sky. Covers seasonal constellations, planet positions through 2030, and deep-sky objects. Spiral-bound for field use. 4x6 inch format.',
   {'Pages': '256', 'Size': '4 x 6 inch', 'Binding': 'Spiral-bound', 'Features': 'Seasonal star maps, planet tables through 2030, deep-sky object list'},
   ['Paper'],
   [],
   ['guide', 'star map', 'book'], null, false,
   [IMG.starMapBook, IMG.starChart]],

  // === Stargazing Gear / journals (+1) ===
  ['Stargazing Sketch Pad with Templates', 'stargazing-gear', 'journals', 17.95, 23.95,
   '100-page sketch pad with pre-printed observation circles for astronomical drawings. Includes planetary and lunar templates. 80 lb heavyweight paper suitable for pencil and ink.',
   {'Pages': '100', 'Size': '8.5 x 11 inch', 'Templates': 'Planetary, lunar, and deep-sky circles', 'Paper': '80 lb heavyweight', 'Binding': 'Spiral-bound'},
   ['Paper'],
   [{name: 'Format', options: ['Spiral', 'Hardcover']}],
   ['sketch', 'journal', 'observation'], null, false,
   [IMG.logbook, IMG.observationNotebook]],

  // === Stargazing Gear / field-accessories (+2) ===
  ['Touchscreen Thermal Observation Gloves', 'stargazing-gear', 'field-accessories', 34.95, 44.95,
   'Thermal fleece gloves with conductive fingertips for touchscreen devices during cold observation nights. Anti-slip palm grip. Available in S/M and L/XL sizes.',
   {'Material': 'Thermal fleece with conductive fingertips', 'Touchscreen': 'Yes (index and thumb)', 'Sizes': 'S/M, L/XL', 'Features': 'Anti-slip palm, wind-resistant'},
   ['Fleece', 'Conductive Fabric'],
   [{name: 'Size', options: ['S/M', 'L/XL']}],
   ['gloves', 'thermal', 'astronomy'], null, false,
   [IMG.warmGloves, IMG.redFlashlight]],

  ['Portable Folding Observation Chair', 'stargazing-gear', 'field-accessories', 79.95, 99.95,
   'Collapsible observation chair with adjustable height from 18 to 28 inches. Padded seat with back support. Folds to 24 inches for transport. Aluminum frame supports up to 250 lbs.',
   {'Height': 'Adjustable 18-28 inch', 'Material': 'Aluminum frame, 600D polyester seat', 'Capacity': '250 lbs', 'Folded Size': '24 inch', 'Weight': '5.5 lbs'},
   ['Aluminum', 'Polyester'],
   [{name: 'Height', options: ['18-24"', '24-28"']}],
   ['chair', 'observation', 'field'], null, false,
   [IMG.observationChair, IMG.fieldTripod]],

  // === Space Decor / moon-display (+1) ===
  ['Moon Night Light with Wooden Stand', 'space-decor', 'moon-display', 34.95, 44.95,
   'Elegant 4.7-inch moon night light with touch-sensitive brightness control. Warm white LED. Includes a natural wood stand. USB powered with battery backup option.',
   {'Diameter': '4.7 inch (12cm)', 'Material': 'PLA with wood stand', 'Power': 'USB or 3x AAA', 'Brightness': '3 levels (touch control)', 'Light': 'Warm white LED'},
   ['PLA', 'Wood'],
   [{name: 'Size', options: ['4.7 inch', '5.9 inch', '7.1 inch']}],
   ['moon lamp', 'night light', 'decor'], null, false,
   [IMG.moonNightLight, IMG.moonLamp]],

  // === Space Decor / star-charts (+1) ===
  ['Deep Space Nebula Print Set of 5', 'space-decor', 'star-charts', 59.95, 79.95,
   'Set of 5 high-resolution nebula prints featuring the Orion, Eagle, Helix, Cat Eye, and Carina nebulae. Printed on archival paper. Each print measures 12x16 inches. Ready to frame.',
   {'Set': '5 prints', 'Size': '12 x 16 inch each', 'Material': '240gsm archival paper', 'Featured': 'Orion, Eagle, Helix, Cat Eye, Carina nebulae', 'Finish': 'Matte'},
   ['Paper'],
   [{name: 'Size', options: ['12"x16"', '16"x20"', '18"x24"']}],
   ['nebula', 'print', 'art'], null, false,
   [IMG.nebulaPrint, IMG.galaxyTriptych]],

  // === Space Decor / space-room-decor (+2) ===
  ['Cosmic Galaxy Wall Clock 12 inch', 'space-decor', 'space-room-decor', 39.95, 49.95,
   'Unique wall clock featuring a high-resolution galaxy dial image. Silent quartz movement. 12-inch diameter with glass face. Requires 1 AA battery (not included).',
   {'Diameter': '12 inch', 'Movement': 'Silent quartz', 'Face': 'Glass with galaxy print', 'Battery': '1 x AA (not included)', 'Material': 'MDF with glass face'},
   ['MDF', 'Glass'],
   [{name: 'Design', options: ['Milky Way', 'Nebula', 'Solar System']}],
   ['clock', 'galaxy', 'decor'], null, false,
   [IMG.cosmicClock, IMG.galaxyProjector]],

  ['Space-Themed Throw Pillow Set of 2', 'space-decor', 'space-room-decor', 39.95, 49.95,
   'Set of 2 decorative throw pillows with galaxy and constellation designs. 18x18 inch covers made of soft microfiber. Hidden zipper closure. Machine washable. Insert included.',
   {'Set': '2 pillows', 'Size': '18 x 18 inch each', 'Material': 'Microfiber cover with polyester fill', 'Care': 'Machine washable cover', 'Closure': 'Hidden zipper'},
   ['Microfiber', 'Polyester'],
   [{name: 'Design', options: ['Galaxy + Constellation', 'Nebula + Moon', 'Solar System + Galaxy']}],
   ['pillow', 'space', 'decor'], null, false,
   [IMG.throwPillow, IMG.constellationCanvas]],

  // === Storage & Organization / equipment-cases (+2) ===
  ['APM Eyepiece Hard Case Deluxe 15-Slot', 'storage-organization', 'equipment-cases', 129.95, 159.95,
   'Premium hard case with pull-out foam drawers. Holds up to 15 eyepieces in 1.25" and 2" sizes. Three-tier drawer system with customizable foam. Lockable with two keys included.',
   {'Capacity': '15 eyepieces', 'Sizes': '1.25" and 2"', 'Drawers': '3 pull-out tiers', 'Material': 'Aluminum', 'Dimensions': '18 x 12 x 8 inch', 'Lock': 'Included (2 keys)'},
   ['Aluminum', 'Foam'],
   [{name: 'Size', options: ['15-slot', '20-slot']}],
   ['eyepiece', 'case', 'storage'], null, false,
   [IMG.caseAluminum, IMG.telescopeEyepiece]],

  ['Celestron Telescope Weatherproof Cover', 'storage-organization', 'equipment-cases', 59.95, 74.95,
   'Weatherproof protective cover for large telescopes on tripods. 600D polyester with PVC backing. Fits telescopes up to 40 inches long. UV and mildew resistant.',
   {'Material': '600D polyester with PVC backing', 'Fits': 'Telescopes up to 40 inch', 'Features': 'UV resistant, mildew resistant, drawstring closure', 'Dimensions': '40 x 20 x 20 inch'},
   ['Polyester', 'PVC'],
   [{name: 'Size', options: ['Medium (up to 30")', 'Large (up to 40")']}],
   ['telescope', 'cover', 'weatherproof'], null, false,
   [IMG.telescopeCover, IMG.telescopeCase]],

  // === Storage & Organization / collection-storage (+1) ===
  ['Multi-Purpose Gear Organizer Box', 'storage-organization', 'collection-storage', 44.95, 54.95,
   'Versatile storage box with 6 adjustable dividers. Clear lid for quick identification. Waterproof seal. Perfect for small telescope accessories, filters, and adapters.',
   {'Dimensions': '14 x 10 x 6 inch', 'Dividers': '6 adjustable', 'Material': 'PP plastic with clear lid', 'Seal': 'Waterproof silicone gasket', 'Features': 'Lockable, stackable'},
   ['Polypropylene'],
   [{name: 'Color', options: ['Black', 'Clear', 'Blue']}],
   ['storage', 'organizer', 'box'], null, false,
   [IMG.multiGearBox, IMG.archivalBox]],

  // === Kids Education / learning-tools (+2) ===
  ['Space Sticker Book 200+ Stickers', 'kids-education', 'learning-tools', 11.95, 15.95,
   'Educational sticker book with over 200 space-themed stickers including planets, rockets, astronauts, and spacecraft. 24 pages of activities and facts. Ages 5 and up.',
   {'Stickers': '200+', 'Pages': '24', 'Age': '5+', 'Size': '8.5 x 11 inch', 'Features': 'Reusable stickers, activity pages, space facts'},
   ['Paper'],
   [],
   ['stickers', 'kids', 'space'], null, false,
   [IMG.stickerBook, IMG.activityBook]],

  ['Solar System Planet Identification Guide', 'kids-education', 'learning-tools', 19.95, 25.95,
   'Kid-friendly guide to identifying planets in the night sky. 60 pages with full-color photos, planet profiles, and viewing tips. Includes a glow-in-the-dark planet poster.',
   {'Pages': '60', 'Age': '8+', 'Size': '6 x 9 inch', 'Included': 'Book + glow-in-the-dark planet poster', 'Features': 'Planet profiles, viewing tips, NASA imagery'},
   ['Paper'],
   [],
   ['guide', 'planets', 'kids'], null, false,
   [IMG.planetGuide, IMG.flashCards]],

  // === Kids Education / classroom-style (+1) ===
  ['Space Quiz Card Game 100 Questions', 'kids-education', 'classroom-style', 22.95, 28.95,
   'Educational card game with 100 astronomy questions across 4 difficulty levels. 2-6 players. Includes score pad and instructions. Perfect for classroom or family game night.',
   {'Cards': '100', 'Players': '2-6', 'Age': '8+', 'Levels': '4 difficulty tiers', 'Included': '100 cards, score pad, instructions', 'Duration': '20-40 min'},
   ['Cardstock'],
   [],
   ['quiz', 'game', 'education'], null, false,
   [IMG.spaceQuiz, IMG.flashCards]],
];

// ============ MAIN ============

function main() {
  if (!fs.existsSync(PRODUCTS_DIR)) fs.mkdirSync(PRODUCTS_DIR, { recursive: true });

  // Read existing products
  const existingProducts = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  console.log(`Existing products: ${existingProducts.length}`);

  // Find max SKU number
  let maxSku = 1000;
  existingProducts.forEach(p => {
    const match = p.sku && p.sku.match(/SH-(\d+)/);
    if (match) maxSku = Math.max(maxSku, parseInt(match[1]));
  });
  console.log(`Max SKU: SH-${maxSku}`);

  const newProducts = [];
  let skuCounter = maxSku;

  for (const def of NEW_PRODUCTS) {
    const [title, category, subcategory, price, compareAtPrice, description,
           specs, materials, variants, tags, badge, featured, imageIds] = def;

    const slug = title.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    console.log(`\n[${newProducts.length + 1}/${NEW_PRODUCTS.length}] ${title}`);

    const images = [];

    for (let i = 0; i < 2; i++) {
      const photoId = imageIds[i] || imageIds[0];
      const url = makeImageUrl(photoId);
      const filepath = path.join(PRODUCTS_DIR, `${slug}-${i}.jpg`);

      const success = downloadImage(url, filepath);

      if (success) {
        // Process with sharp (white bg, resize) - use temp file
        try {
          const sharp = require('sharp');
          const tmpPath = filepath + '.tmp.jpg';
          sharp(filepath)
            .resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
            .jpeg({ quality: 88, mozjpeg: true })
            .toFile(tmpPath)
            .then(() => {
              fs.unlinkSync(filepath);
              fs.renameSync(tmpPath, filepath);
            });
        } catch (e) {
          // Sharp not available, keep as-is
        }
        images.push(`/images/products/${slug}-${i}.jpg`);
        console.log(`  [OK] ${slug}-${i}.jpg`);
      } else {
        images.push(`/images/products/${slug}-${i}.jpg`);
        console.log(`  [SKIP] ${slug}-${i}.jpg (download failed)`);
      }
    }

    const product = {
      id: `prod_${skuCounter + newProducts.length}`,
      slug,
      sku: `SH-${++skuCounter}`,
      title,
      category,
      subcategory,
      price,
      compareAtPrice,
      description,
      shortDescription: description.slice(0, 120) + '...',
      specifications: specs,
      materials,
      variants,
      images: images.slice(0, 2),
      rating: parseFloat((4.2 + Math.random() * 0.7).toFixed(1)),
      reviewCount: Math.floor(Math.random() * 180) + 20,
      tags,
      badge: badge || undefined,
      featured: featured || false,
    };
    newProducts.push(product);
  }

  // Merge: existing + new
  // Fix IDs for new products to continue sequence
  newProducts.forEach((p, i) => {
    p.id = `prod_${maxSku + i}`;
  });

  const allProducts = existingProducts.concat(newProducts);

  // Write merged products.json
  fs.writeFileSync(JSON_PATH, JSON.stringify(allProducts, null, 2));
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Added ${newProducts.length} new products`);
  console.log(`Total products: ${allProducts.length}`);
  console.log(`Written to: ${JSON_PATH}`);

  // Count images
  const imageFiles = fs.readdirSync(PRODUCTS_DIR).filter(f => f.endsWith('.jpg'));
  console.log(`Total image files: ${imageFiles.length}`);
}

main();
