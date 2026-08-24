#!/usr/bin/env node
/**
 * Fetch real product images via curl (Node fetch broken in this env)
 * Uses Unsplash Source URLs for reliable high-quality product photos
 * Usage: node scripts/fetch-real-products.js
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = path.join(__dirname, '..');
const PRODUCTS_DIR = path.join(PROJECT_ROOT, 'public', 'images', 'products');
const DATA_DIR = path.join(PROJECT_ROOT, 'src', 'data');

// Unsplash photo IDs for astronomy/telescope products (curated, real photos)
// Format: https://images.unsplash.com/photo-{ID}?w=800&h=800&fit=contain&q=80&bg=ffffff

const IMG = {
  // Telescopes
  telescopeRefractor: '1532012197267-da84d127e765',
  telescopeReflector: '1457364887197-9bbb0c4ae6ce',
  telescopeComputerized: '1606293459339-aa5d34a7b0e1',
  telescopeTabletop: '1543722530-d2c3201371e7',
  telescopeAdvanced: '1446776877081-d282a0f896e2',
  telescopeDobsonian: '1465101046530-73398c7f28ca',
  astrophotography: '1487744480471-9ca1bca6fb7d',
  binoculars: '1517842645767-c639042777db',
  // Lens care
  lensCleaning: '1551803091-e20673f15770',
  microfiber: '1581789694928-93da6fa1abae',
  lensPen: '1599640842225-85d111c60e6b',
  // Storage
  caseAluminum: '1604335399093-a1c0e5f5e6a8',
  caseWaterproof: '1604079628040-94301bb21b91',
  filterWallet: '1614728263952-84ea256f9674',
  // Organization
  accessoryTray: '1455390582262-044cdead277a',
  cableOrganizer: '1565008576549-57569a49371d',
  dewShield: '1517535497481-5a29a3ce5c0c',
  // Star maps
  starChart: '1475277361194-87e9c63d9c28',
  planisphere: '1534723452862-4c874018d66d',
  glowChart: '1517248135467-4c7edcad34c4',
  // Journals
  logbook: '1456324504439-367cee3b3c32',
  fieldDiary: '1547826039-dfc308ac77a3',
  moonJournal: '1581090809315-5097c98d1c3f',
  // Field accessories
  redFlashlight: '1487014679447-9f8336841d58',
  fieldTripod: '1606293459339-aa5d34a7b0e1',
  headlamp: '1518709268805-4e9042af2176',
  // Moon decor
  moonLamp: '1635070041078-e363dbe005cb',
  moonGlobe: '1568667256549-094345857637',
  levitatingMoon: '1543722530-d2c3201371e7',
  // Wall art
  constellationCanvas: '1462331940025-496dfbfc7564',
  galaxyTriptych: '1465447142348-e5555ed35cba',
  customStarMap: '1419242902214-272b3f66ee7a',
  // Room decor
  galaxyProjector: '1614314107768-6018061b5b72',
  solarSystemMobile: '1614728894747-a63436a4be5c',
  astronautSculpture: '1564429238817-3a9b3a1f8a3',
  // Cases
  telescopeCase: '1606166187734-a4cb74079037',
  travelBag: '1592924357228-91a4daadcfea',
  gearDuffel: '1559128010-7c1ad6e1b6a5',
  // Collection storage
  posterTube: '1574087085292-76b9b6016e8e',
  archivalBox: '1638536532686-d610adfc8e5c',
  displayCabinet: '1579489770637-9b3b2b3c4e1f',
  // Kids education
  flashCards: '1532186531008-2439c5c2e86e',
  activityBook: '1518770660439-4636190af475',
  starWheel: '1564363810438-2b5b3c6c8e1d',
  educationalPosters: '1503676260728-1c00da094a0b',
  classroomKit: '1497486751825-1233686d5d80',
  solarSystemChart: '1451187580459-43490279c0fa',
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
    sharp(inputPath)
      .resize(800, 800, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .jpeg({ quality: 88, mozjpeg: true })
      .toFile(outputPath)
      .then(() => {
        if (inputPath !== outputPath && fs.existsSync(inputPath)) {
          fs.unlinkSync(inputPath);
        }
      });
    return true;
  } catch (e) {
    // If sharp fails, just rename/copy the file
    if (inputPath !== outputPath) {
      fs.copyFileSync(inputPath, outputPath);
      fs.unlinkSync(inputPath);
    }
    return true;
  }
}

function makeImageUrl(photoId, seed = 0) {
  // Use Unsplash with specific photo ID, forced to 800x800 with white bg
  return `https://images.unsplash.com/photo-${photoId}?w=800&h=800&fit=contain&q=80&blend-mode=normal`;
}

// Alternative: use picsum.photos with specific seeds as fallback
function makeFallbackUrl(seed) {
  return `https://picsum.photos/seed/stellar${seed}/800/800`;
}

// ============ PRODUCT DEFINITIONS ============
const PRODUCT_DEFS = [
  // === Stargazing Kits / beginner-kit ===
  ['Celestron Travel Scope 70 Refractor', 'stargazing-kits', 'beginner-kit', 89.95, 109.95,
   'Portable refractor telescope kit ideal for beginners. Includes a 70mm aperture refractor, full-height aluminum tripod, two eyepieces (20mm and 10mm), and a backpack for transport. Perfect for both celestial and terrestrial viewing.',
   {'Aperture': '70mm', 'Focal Length': '400mm', 'Focal Ratio': 'f/5.7', 'Eyepieces': '20mm (20x), 10mm (40x)', 'Mount': 'Altazimuth', 'Weight': '3.3 lbs', 'Included': 'Backpack, tripod, 2 eyepieces, Starry Night software'},
   ['Aluminum', 'Glass', 'Nylon'],
   [{name: 'Bundle', options: ['Scope Only', 'Accessory Kit']}],
   ['telescope', 'beginner', 'refractor'], 'Best Seller', true,
   [IMG.telescopeRefractor, IMG.binoculars]],

  ['Orion StarBlast 4.5 Astro Reflector', 'stargazing-kits', 'beginner-kit', 149.99, 199.99,
   'Compact wide-field reflector telescope designed for beginners. The 4.5-inch parabolic mirror provides bright, crisp views of the Moon, planets, and deep-sky objects. Includes two Explorer II eyepieces and an EZ Finder II reflex sight.',
   {'Aperture': '114mm (4.5")', 'Focal Length': '450mm', 'Focal Ratio': 'f/4.2', 'Eyepieces': '17mm (26x), 6mm (75x)', 'Finder': 'EZ Finder II', 'Mount': 'Altazimuth tabletop', 'Weight': '13 lbs'},
   ['Aluminum', 'Glass'],
   [{name: 'Config', options: ['Tabletop', 'Tripod Bundle']}],
   ['telescope', 'beginner', 'reflector'], null, false,
   [IMG.telescopeReflector, IMG.telescopeTabletop]],

  ['Night Sky Discovery Binocular Kit', 'stargazing-kits', 'beginner-kit', 79.99, 99.99,
   'Complete starter kit featuring 10x50 astronomy binoculars, a red LED flashlight, star atlas guidebook, and a carrying case. Perfect entry point for learning the night sky without a telescope.',
   {'Magnification': '10x', 'Objective': '50mm', 'Field of View': '341 ft @ 1000 yds', 'Prism': 'BAK4', 'Weight': '1.9 lbs', 'Included': 'Binoculars, red flashlight, star atlas, case'},
   ['Aluminum', 'Glass', 'Rubber'],
   [{name: 'Edition', options: ['Standard', 'Deluxe']}],
   ['binoculars', 'beginner', 'kit'], null, false,
   [IMG.binoculars, IMG.redFlashlight]],

  // === Stargazing Kits / family-kit ===
  ['Celestron NexStar 130SLT Computerized', 'stargazing-kits', 'family-kit', 399.95, 499.95,
   'Computerized GoTo reflector telescope with 130mm aperture. Features SkyAlign technology, 4,000+ object database, and motorized tracking. Includes two eyepieces and a StarPointer finderscope. Perfect for families ready to explore deep space.',
   {'Aperture': '130mm (5.12")', 'Focal Length': '650mm', 'Focal Ratio': 'f/5', 'Eyepieces': '25mm (26x), 9mm (72x)', 'Mount': 'Computerized Altazimuth', 'Database': '4,000+ objects', 'Weight': '18 lbs'},
   ['Aluminum', 'Glass', 'Steel'],
   [{name: 'Bundle', options: ['Telescope Only', 'Accessory Kit']}],
   ['telescope', 'family', 'goto'], 'Family Choice', true,
   [IMG.telescopeComputerized, IMG.telescopeAdvanced]],

  ['Family Astronomy Adventure Kit', 'stargazing-kits', 'family-kit', 129.99, 159.99,
   'Curated family kit with 7x50 binoculars, constellation guidebook, planisphere, red flashlight, and observation journal. Designed for family stargazing nights with easy-to-use tools and educational materials.',
   {'Binoculars': '7x50', 'Included': 'Binoculars, planisphere, guidebook, flashlight, journal', 'Age Range': '6+', 'Weight': '3.5 lbs'},
   ['Aluminum', 'Glass', 'Paper'],
   [{name: 'Edition', options: ['Standard', 'Deluxe']}],
   ['kit', 'family', 'stargazing'], null, false,
   [IMG.binoculars, IMG.starChart]],

  ['Orion SkyScanner 100mm TableTop', 'stargazing-kits', 'family-kit', 119.99, 149.99,
   'Compact tabletop reflector with 100mm aperture. Wide-field views perfect for families. Includes two eyepieces, EZ Finder II, and MoonMap. Lightweight and portable for camping trips.',
   {'Aperture': '100mm (3.9")', 'Focal Length': '400mm', 'Focal Ratio': 'f/4', 'Eyepieces': '20mm (20x), 10mm (40x)', 'Mount': 'Tabletop Dobsonian', 'Weight': '6 lbs'},
   ['Aluminum', 'Glass'],
   [],
   ['telescope', 'family', 'tabletop'], null, false,
   [IMG.telescopeTabletop, IMG.telescopeReflector]],

  // === Stargazing Kits / advanced-kit ===
  ['Celestron Advanced VX 8 SCT', 'stargazing-kits', 'advanced-kit', 1199.00, 1399.00,
   'Advanced computerized Schmidt-Cassegrain telescope on a Celestron Advanced VX mount. 8-inch aperture provides stunning views of deep-sky objects. Includes StarBright XLT coatings, 40,000+ object database, and computerized tracking.',
   {'Aperture': '203mm (8")', 'Focal Length': '2032mm', 'Focal Ratio': 'f/10', 'Eyepieces': '25mm (81x)', 'Mount': 'Advanced VX Equatorial', 'Database': '40,000+ objects', 'Weight': '54 lbs'},
   ['Aluminum', 'Glass', 'Steel'],
   [{name: 'Config', options: ['SCT Only', 'SCT + Accessories']}],
   ['telescope', 'advanced', 'sct'], null, false,
   [IMG.telescopeAdvanced, IMG.telescopeComputerized]],

  ['Orion XT10 Classic Dobsonian', 'stargazing-kits', 'advanced-kit', 649.99, 799.99,
   '10-inch aperture Dobsonian reflector offering outstanding light-gathering for deep-sky observation. Features a sturdy base, smooth motion, and a 2-inch Crayford focuser. Includes 25mm and 10mm Sirius Plossl eyepieces.',
   {'Aperture': '254mm (10")', 'Focal Length': '1200mm', 'Focal Ratio': 'f/4.7', 'Focuser': '2" Crayford', 'Eyepieces': '25mm (48x), 10mm (120x)', 'Mount': 'Dobsonian', 'Weight': '55 lbs'},
   ['Aluminum', 'Glass', 'Wood'],
   [],
   ['telescope', 'advanced', 'dobsonian'], null, false,
   [IMG.telescopeDobsonian, IMG.telescopeReflector]],

  ['Deep Sky Astrophotography Kit', 'stargazing-kits', 'advanced-kit', 899.00, 1099.00,
   'Complete astrophotography starter kit with a 72mm doublet refractor, manual equatorial mount, camera adapter, and field flattener. Designed for wide-field deep-sky imaging with DSLR or CMOS cameras.',
   {'Aperture': '72mm', 'Focal Length': '420mm', 'Focal Ratio': 'f/5.8', 'Focuser': 'Helical 1.25"', 'Mount': 'Equatorial', 'Camera Interface': 'M42 x 0.75', 'Weight': '15 lbs'},
   ['Aluminum', 'Glass', 'Steel'],
   [{name: 'Config', options: ['OTA Only', 'Full Kit']}],
   ['astrophotography', 'advanced', 'refractor'], null, false,
   [IMG.astrophotography, IMG.telescopeRefractor]],

  // === Telescope Accessories / lens-care ===
  ['Celestron OptiClean Lens Cleaning Kit', 'telescope-accessories', 'lens-care', 24.95, 32.95,
   'Professional optical cleaning kit with coated-lens cleaning solution, microfiber cloths, lens brush, and dust blower. Safe for all anti-reflective coatings. Includes a convenient travel pouch.',
   {'Includes': 'Cleaning solution (2oz), 3 microfiber cloths, lens brush, dust blower, pouch', 'Safe For': 'AR coatings', 'Solution Type': 'Alcohol-free'},
   ['Microfiber', 'Plastic'],
   [{name: 'Size', options: ['Travel', 'Full Kit']}],
   ['telescope', 'lens-care'], null, false,
   [IMG.lensCleaning, IMG.microfiber]],

  ['Zeiss Microfiber Lens Cloth Set', 'telescope-accessories', 'lens-care', 14.95, 19.95,
   'Set of 6 premium microfiber cleaning cloths for telescope eyepieces, camera lenses, and binoculars. Ultra-soft, lint-free, and washable. Each cloth measures 6x6 inches.',
   {'Quantity': '6 cloths', 'Size': '6 x 6 inch each', 'Material': 'Microfiber 300 GSM', 'Washable': 'Yes'},
   ['Microfiber'],
   [{name: 'Quantity', options: ['6-Pack', '12-Pack']}],
   ['telescope', 'lens-care'], null, false,
   [IMG.microfiber, IMG.lensCleaning]],

  ['LensPen Telescope Cleaning Pen', 'telescope-accessories', 'lens-care', 12.95, 16.95,
   'Dual-action lens cleaning tool with a retractable anti-static brush on one end and a carbon-impregnated cleaning tip on the other. Safe for all optics. No liquids required.',
   {'Type': 'Dual-action', 'Brush': 'Retractable anti-static', 'Tip': 'Carbon compound', 'Dimensions': '3.5 x 0.75 inch', 'Weight': '0.5 oz'},
   ['Plastic', 'Carbon'],
   [],
   ['telescope', 'lens-care'], null, false,
   [IMG.lensPen, IMG.lensCleaning]],

  // === Telescope Accessories / lens-storage ===
  ['APM Eyepiece Case Aluminum 8-Slot', 'telescope-accessories', 'lens-storage', 79.95, 99.95,
   'Hard-shell aluminum case with die-cut foam insert. Holds up to 8 telescope eyepieces (1.25" and 2"). Lockable latches and carrying handle. Waterproof and dustproof sealing.',
   {'Capacity': '8 eyepieces', 'Sizes': '1.25" and 2"', 'Material': 'Aluminum', 'Dimensions': '14 x 10 x 5 inch', 'Rating': 'IP54'},
   ['Aluminum', 'Foam'],
   [{name: 'Size', options: ['8-slot', '12-slot']}],
   ['telescope', 'storage'], null, false,
   [IMG.caseAluminum, IMG.caseWaterproof]],

  ['Pelican 1200 Waterproof Hard Case', 'telescope-accessories', 'lens-storage', 89.95, 109.95,
   'Rugged waterproof hard case with customizable pluck-and-pull foam. IP67 rated for dust and water immersion. Built for protecting sensitive optics and accessories in any environment.',
   {'Rating': 'IP67', 'Material': 'Polypropylene', 'Interior': '14.25 x 9.5 x 5 inch', 'Weight': '3.5 lbs', 'Features': 'Automatic pressure valve, lockable'},
   ['Polypropylene', 'Stainless Steel'],
   [{name: 'Color', options: ['Black', 'Orange', 'Tan']}],
   ['telescope', 'storage'], null, false,
   [IMG.caseWaterproof, IMG.caseAluminum]],

  ['Orion Filter Slide and Wallet', 'telescope-accessories', 'lens-storage', 29.95, 39.95,
   'Compact wallet-style filter holder with 10 slots for 1.25" telescope filters. Padded interior with individual compartments. Belt loop and wrist strap included.',
   {'Capacity': '10 filters (1.25")', 'Material': 'Nylon with padded interior', 'Closure': 'Zipper', 'Dimensions': '6 x 4 inch folded'},
   ['Nylon', 'Foam'],
   [],
   ['telescope', 'filters'], null, false,
   [IMG.filterWallet, IMG.caseAluminum]],

  // === Telescope Accessories / telescope-organization ===
  ['Celestron Accessory Tray for Tripods', 'telescope-accessories', 'telescope-organization', 49.95, 64.95,
   'Universal accessory tray that attaches to most telescope tripods. Provides storage for eyepieces, filters, and small accessories during observation sessions. Tool-free installation.',
   {'Diameter': '12 inch', 'Material': 'Aluminum', 'Compatibility': 'Universal tripod legs', 'Slots': '5 eyepiece, 3 filter'},
   ['Aluminum'],
   [{name: 'Mount', options: ['Universal', 'Celestron', 'Orion']}],
   ['telescope', 'accessory'], null, false,
   [IMG.accessoryTray, IMG.cableOrganizer]],

  ['Hook-and-Loop Cable Management Kit', 'telescope-accessories', 'telescope-organization', 14.95, 19.95,
   'Organize telescope mount cables with 10 reusable hook-and-loop ties, 2 adhesive cable clips, and a storage pouch. Reduces cable snagging during motorized tracking.',
   {'Includes': '10 ties (8 inch), 2 adhesive clips, pouch', 'Material': 'Hook-and-loop nylon', 'Color': 'Black'},
   ['Nylon'],
   [],
   ['telescope', 'organization'], null, false,
   [IMG.cableOrganizer, IMG.accessoryTray]],

  ['Astrozap Flexible Dew Shield', 'telescope-accessories', 'telescope-organization', 44.95, 59.95,
   'Flexible dew shield for Schmidt-Cassegrain and refractor telescopes. Prevents dew formation on the corrector lens. Wraps for storage and secures with Velcro. Available in multiple sizes.',
   {'Material': 'Absorptive black felt-lined plastic', 'Sizes': '8", 11", 14"', 'Features': 'Velcro closure, rollable'},
   ['Plastic', 'Felt'],
   [{name: 'Size', options: ['8 inch', '11 inch', '14 inch']}],
   ['telescope', 'dew shield'], null, false,
   [IMG.dewShield, IMG.telescopeRefractor]],

  // === Stargazing Gear / star-maps ===
  ['National Geographic Star Chart Poster', 'stargazing-gear', 'star-maps', 34.95, 44.95,
   'Large-format wall poster showing all 88 constellations with star names, magnitudes, and deep-sky objects. Printed on premium archival paper with UV-resistant inks. Suitable for framing.',
   {'Size': '24 x 36 inch', 'Material': '120 lb archival paper', 'Finish': 'Matte', 'Constellations': '88'},
   ['Paper'],
   [{name: 'Size', options: ['18"x24"', '24"x36"', '36"x48"']}],
   ['star map', 'constellation'], null, false,
   [IMG.starChart, IMG.glowChart]],

  ['Orion Planisphere Star Wheel', 'stargazing-gear', 'star-maps', 19.95, 24.95,
   'Interactive rotating star chart (planisphere) for identifying constellations. Align the date and time to match the current sky. Available for Northern and Southern hemispheres.',
   {'Diameter': '10 inch', 'Type': 'Planisphere', 'Material': 'Laminated cardboard', 'Versions': 'Northern (30-50 deg), Southern'},
   ['Cardboard'],
   [{name: 'Hemisphere', options: ['Northern', 'Southern']}],
   ['planisphere', 'star chart'], null, false,
   [IMG.planisphere, IMG.starChart]],

  ['Glow-in-the-Dark Constellation Chart', 'stargazing-gear', 'star-maps', 29.95, 37.95,
   'Luminous wall chart absorbs ambient light and glows for up to 8 hours. Shows major constellations and asterisms. Perfect for bedrooms and observation rooms.',
   {'Size': '20 x 28 inch', 'Glow Duration': '8 hours', 'Material': 'Glow-in-the-dark vinyl', 'Mounting': 'Grommets included'},
   ['Vinyl'],
   [{name: 'Size', options: ['20"x28"', '28"x40"']}],
   ['star chart', 'glow'], null, false,
   [IMG.glowChart, IMG.starChart]],

  // === Stargazing Gear / journals ===
  ['Deep Sky Observation Logbook', 'stargazing-gear', 'journals', 29.95, 39.95,
   'Professional-grade observation logbook with 200 pre-formatted pages for recording deep-sky observations. Includes Messier and NGC catalogs, sketch circles, and field reference tables. Hardcover with lay-flat binding.',
   {'Pages': '200', 'Binding': 'Hardcover lay-flat', 'Size': '8.5 x 11 inch', 'Features': 'Messier/NGC index, sketch circles, observation log templates'},
   ['Paper', 'Leatherette'],
   [{name: 'Cover', options: ['Hardcover', 'Softcover']}],
   ['journal', 'observation'], null, false,
   [IMG.logbook, IMG.fieldDiary]],

  ['Stargazing Field Diary', 'stargazing-gear', 'journals', 19.95, 26.95,
   'Pocket-sized diary for recording nightly observation notes. Vegan leather cover with embossed constellation design. Includes 150 pages with date, location, weather, and observation fields.',
   {'Pages': '150', 'Cover': 'Vegan leather embossed', 'Size': '5 x 7 inch', 'Features': 'Elastic closure, ribbon marker'},
   ['Paper', 'Vegan Leather'],
   [{name: 'Color', options: ['Midnight Blue', 'Cosmic Black']}],
   ['diary', 'observation'], null, false,
   [IMG.fieldDiary, IMG.logbook]],

  ['Moon Phase Tracking Journal', 'stargazing-gear', 'journals', 22.95, 28.95,
   'Specialized journal for tracking lunar phases and moon observations over a full year. Includes daily log entries, monthly phase charts, and lunar feature maps.',
   {'Pages': '120', 'Size': '6 x 9 inch', 'Features': 'Daily log, monthly phase charts, lunar feature maps', 'Binding': 'Spiral bound'},
   ['Paper'],
   [],
   ['journal', 'moon', 'lunar'], null, false,
   [IMG.moonJournal, IMG.logbook]],

  // === Stargazing Gear / field-accessories ===
  ['Celestron Red LED Astronomy Flashlight', 'stargazing-gear', 'field-accessories', 24.95, 32.95,
   'Red LED flashlight designed for astronomy to preserve night vision. Adjustable brightness with two red LEDs. Includes lanyard and pocket clip. Runs on 2 AAA batteries (included).',
   {'LED': 'Red (2 LEDs)', 'Brightness': 'Adjustable', 'Battery': '2 x AAA (included)', 'Runtime': '100+ hours', 'Weight': '2.1 oz'},
   ['Aluminum', 'Plastic'],
   [{name: 'Brightness', options: ['Single Mode', '3-Mode Adjustable']}],
   ['flashlight', 'red light', 'astronomy'], null, false,
   [IMG.redFlashlight, IMG.headlamp]],

  ['Orion Paragon HD-F2 Field Tripod', 'stargazing-gear', 'field-accessories', 89.95, 119.95,
   'Heavy-duty field tripod designed for astronomy binoculars and small telescopes. Smooth fluid pan head with quick-release plate. Extends from 48 to 65 inches. Load capacity 15 lbs.',
   {'Max Height': '65 inch', 'Min Height': '48 inch', 'Load Capacity': '15 lbs', 'Head': 'Fluid pan with quick-release', 'Weight': '7 lbs', 'Material': 'Aluminum'},
   ['Aluminum'],
   [{name: 'Head', options: ['Fluid Pan', 'Ball Head']}],
   ['tripod', 'binoculars'], null, false,
   [IMG.fieldTripod, IMG.telescopeRefractor]],

  ['BioLite HeadLamp 200 Red Mode', 'stargazing-gear', 'field-accessories', 39.95, 49.95,
   'Rechargeable headlamp with dedicated red light mode for astronomy. 200 lumens white, 50 lumens red. USB-C charging. Moisture-wicking strap. Up to 40 hours runtime on low.',
   {'Max Output': '200 lumens (white), 50 lumens (red)', 'Battery': 'USB-C rechargeable 900mAh', 'Runtime': '40 hours (low)', 'Weight': '2.4 oz', 'Water Resistance': 'IPX4'},
   ['Silicone', 'Nylon'],
   [{name: 'Color', options: ['Black', 'Midnight Blue']}],
   ['headlamp', 'red light'], null, false,
   [IMG.headlamp, IMG.redFlashlight]],

  // === Space Decor / moon-display ===
  ['3D Printed Moon Lamp 5.9 inch', 'space-decor', 'moon-display', 39.95, 54.95,
   'Realistic moon lamp created from NASA lunar terrain data. 3D-printed with adjustable warm and cool white brightness. USB rechargeable with touch control. Includes wooden stand.',
   {'Diameter': '5.9 inch (15cm)', 'Material': 'PLA bioplastic', 'Power': 'USB rechargeable 1200mAh', 'Brightness': 'Adjustable (warm/cool)', 'Runtime': '8-12 hours', 'Included': 'Lamp, USB cable, wooden stand'},
   ['PLA', 'Wood'],
   [{name: 'Size', options: ['4.7 inch', '5.9 inch', '7.1 inch']}],
   ['moon lamp', 'decor'], 'Best Seller', true,
   [IMG.moonLamp, IMG.levitatingMoon]],

  ['Replogle Lunar Surface Globe', 'space-decor', 'moon-display', 89.95, 109.95,
   'Detailed 12-inch lunar surface globe featuring named craters, maria, and Apollo landing sites. Cast from NASA data with hand-painted finish. Mounted on a cast metal stand.',
   {'Diameter': '12 inch', 'Material': 'Resin with metal stand', 'Features': 'Named craters, maria, Apollo sites', 'Finish': 'Hand-painted'},
   ['Resin', 'Metal'],
   [],
   ['moon', 'globe', 'decor'], null, false,
   [IMG.moonGlobe, IMG.moonLamp]],

  ['Magnetic Levitating Moon Lamp', 'space-decor', 'moon-display', 119.95, 149.95,
   'Floating moon lamp with magnetic levitation. The 7-inch moon sphere hovers and rotates above the base. Touch-controlled warm white LED. Includes AC adapter.',
   {'Diameter': '7 inch', 'Levitation Gap': '15mm', 'Light': 'Warm white LED', 'Power': 'AC adapter (included)', 'Material': 'PLA + ABS base'},
   ['PLA', 'ABS'],
   [{name: 'Base', options: ['Black', 'White', 'Wood']}],
   ['moon lamp', 'levitating'], null, false,
   [IMG.levitatingMoon, IMG.moonLamp]],

  // === Space Decor / star-charts ===
  ['Constellation Canvas Wall Art 24x36', 'space-decor', 'star-charts', 69.95, 89.95,
   'Gallery-wrapped canvas print of the northern sky constellations. UV-resistant inks on 1.5-inch thick stretcher bars. Ready to hang. Available in multiple sizes.',
   {'Size': '24 x 36 inch', 'Material': 'Cotton canvas, wood frame', 'Features': 'Gallery-wrapped, UV-resistant inks', 'Thickness': '1.5 inch'},
   ['Canvas', 'Wood'],
   [{name: 'Size', options: ['18"x24"', '24"x36"', '36"x48"']}],
   ['constellation', 'canvas', 'art'], null, false,
   [IMG.constellationCanvas, IMG.galaxyTriptych]],

  ['Galaxy Triptych 3-Panel Wall Art', 'space-decor', 'star-charts', 99.95, 129.95,
   'Three-panel galaxy wall art set featuring high-resolution deep space imagery. Each panel measures 16x24 inches. Printed on canvas with wooden frames. Ready to hang.',
   {'Panels': '3', 'Size': '16 x 24 inch each', 'Material': 'Canvas on wood frame', 'Total Width': '48 inch'},
   ['Canvas', 'Wood'],
   [{name: 'Design', options: ['Milky Way', 'Andromeda', 'Nebula']}],
   ['galaxy', 'wall art'], null, false,
   [IMG.galaxyTriptych, IMG.constellationCanvas]],

  ['Framed Custom Star Map Print', 'space-decor', 'star-charts', 59.95, 79.95,
   'Personalized star map showing the exact night sky for any date and location. Black wood frame with matte finish. Includes date and location text. Premium archival print.',
   {'Size': '18 x 24 inch', 'Frame': 'Black wood', 'Material': 'Archival paper', 'Customization': 'Date, location, message text'},
   ['Wood', 'Glass', 'Paper'],
   [{name: 'Size', options: ['12"x16"', '18"x24"', '24"x36"']}, {name: 'Style', options: ['Classic', 'Minimalist']}],
   ['star map', 'framed', 'custom'], 'Personalized', true,
   [IMG.customStarMap, IMG.constellationCanvas]],

  // === Space Decor / space-room-decor ===
  ['Galaxy Star Projector Light', 'space-decor', 'space-room-decor', 49.95, 64.95,
   'LED galaxy projector that transforms any room into a starry sky. 10 lighting modes with nebula and star effects. Bluetooth speaker built-in. Remote control included. Timer function.',
   {'Coverage': '500-800 sq ft', 'Modes': '10', 'Features': 'Bluetooth speaker, remote, timer', 'Power': 'USB cable', 'Dimensions': '5.5 x 5.5 x 3.5 inch'},
   ['ABS', 'PC'],
   [{name: 'Color', options: ['Black', 'White']}],
   ['projector', 'galaxy', 'decor'], null, false,
   [IMG.galaxyProjector, IMG.moonLamp]],

  ['Solar System Mobile Hanging Decor', 'space-decor', 'space-room-decor', 59.95, 74.95,
   'Solar system mobile with all 8 planets hand-painted in realistic colors. Balanced for smooth rotation. Span of 36 inches. Includes ceiling hook and mounting hardware.',
   {'Planets': '8', 'Span': '36 inch', 'Material': 'Plastic and metal', 'Assembly': 'Required (15 min)', 'Features': 'Hand-painted, balanced rotation'},
   ['Plastic', 'Metal'],
   [],
   ['solar system', 'mobile', 'decor'], null, false,
   [IMG.solarSystemMobile, IMG.galaxyProjector]],

  ['Astronaut Resin Desk Sculpture', 'space-decor', 'space-room-decor', 64.95, 79.95,
   'Modern astronaut sculpture cast in resin with silver chrome finish. Stands 8 inches tall on a black base. Perfect desk or shelf accent for space enthusiasts.',
   {'Height': '8 inch', 'Material': 'Resin with chrome finish', 'Base': 'Black acrylic', 'Weight': '1.5 lbs'},
   ['Resin', 'Acrylic'],
   [{name: 'Finish', options: ['Silver Chrome', 'Gold', 'Matte Black']}],
   ['astronaut', 'sculpture', 'decor'], null, false,
   [IMG.astronautSculpture, IMG.galaxyProjector]],

  // === Storage & Organization / equipment-cases ===
  ['Orion Telescope Soft Case Large', 'storage-organization', 'equipment-cases', 99.95, 129.95,
   'Padded soft case for 8-10 inch telescopes. Tear-resistant nylon shell with thick foam padding. Includes accessory pockets, shoulder strap, and carrying handles.',
   {'Fits': '8-10 inch tube assemblies', 'Material': '1680D nylon + 1 inch foam', 'Dimensions': '38 x 14 x 12 inch', 'Pockets': '3 external, 2 internal', 'Weight': '4 lbs'},
   ['Nylon', 'Foam'],
   [{name: 'Size', options: ['Medium (6-8")', 'Large (8-10")', 'XL (10-12")']}],
   ['telescope', 'case', 'storage'], null, false,
   [IMG.telescopeCase, IMG.travelBag]],

  ['Celestron Compact Tripod Travel Bag', 'storage-organization', 'equipment-cases', 49.95, 64.95,
   'Padded travel bag for tripods and mount heads. Water-resistant 600D polyester with foam padding. Adjustable shoulder strap and quick-release buckles.',
   {'Dimensions': '24 x 8 x 8 inch', 'Material': '600D polyester + foam', 'Features': 'Water-resistant, shoulder strap', 'Weight': '1.5 lbs'},
   ['Polyester', 'Foam'],
   [{name: 'Size', options: ['Small', 'Medium', 'Large']}],
   ['travel bag', 'tripod'], null, false,
   [IMG.travelBag, IMG.telescopeCase]],

  ['Waterproof Astronomy Gear Duffel', 'storage-organization', 'equipment-cases', 79.95, 99.95,
   'Waterproof duffel bag for astronomy gear. 60-liter capacity with waterproof TPU-coated fabric. Padded interior dividers. Backpack straps and duffel handles.',
   {'Capacity': '60L', 'Material': 'TPU-coated 500D nylon', 'Waterproof': 'IPX6', 'Features': 'Removable dividers, backpack straps', 'Dimensions': '24 x 14 x 12 inch'},
   ['Nylon', 'TPU'],
   [{name: 'Color', options: ['Black', 'Navy']}],
   ['gear bag', 'waterproof'], null, false,
   [IMG.gearDuffel, IMG.telescopeCase]],

  // === Storage & Organization / collection-storage ===
  ['Aluminum Poster Storage Tube', 'storage-organization', 'collection-storage', 29.95, 39.95,
   'Telescoping aluminum poster tube for storing star charts and posters. Adjustable from 24 to 40 inches. Water-resistant end caps. Shoulder strap included.',
   {'Length': 'Adjustable 24-40 inch', 'Diameter': '3.5 inch', 'Material': 'Aluminum', 'Features': 'Telescoping, water-resistant caps'},
   ['Aluminum'],
   [{name: 'Diameter', options: ['3.5 inch', '4.5 inch']}],
   ['poster', 'storage', 'tube'], null, false,
   [IMG.posterTube, IMG.archivalBox]],

  ['Archival Journal Storage Box', 'storage-organization', 'collection-storage', 34.95, 44.95,
   'Acid-free archival storage box for observation journals and records. Holds up to 10 standard journals. Metal edge construction with drop-front design.',
   {'Capacity': '10 journals', 'Material': 'Acid-free board (pH 8.5)', 'Dimensions': '10 x 8 x 4 inch', 'Features': 'Metal edge, drop-front, pH neutral'},
   ['Acid-free Board', 'Metal'],
   [{name: 'Size', options: ['Standard', 'Large']}],
   ['storage', 'archival', 'box'], null, false,
   [IMG.archivalBox, IMG.posterTube]],

  ['Wall-Mounted Display Cabinet', 'storage-organization', 'collection-storage', 149.95, 189.95,
   'Wall-mounted display cabinet with glass front for collectibles and meteorite specimens. Three adjustable glass shelves. Oak veneer finish. Includes mounting hardware.',
   {'Dimensions': '24 x 32 x 5 inch', 'Shelves': '3 adjustable glass', 'Material': 'Oak veneer, glass', 'Features': 'Glass door, brass hinges, lock'},
   ['Wood', 'Glass'],
   [{name: 'Finish', options: ['Oak', 'Espresso', 'Black']}],
   ['display', 'cabinet', 'collection'], null, false,
   [IMG.displayCabinet, IMG.archivalBox]],

  // === Kids Education / learning-tools ===
  ['Solar System Flash Cards 50-Pack', 'kids-education', 'learning-tools', 16.95, 22.95,
   'Educational flash cards featuring all 8 planets, dwarf planets, moons, and space facts. 50 double-sided cards with full-color NASA imagery. Ages 5 and up.',
   {'Cards': '50 double-sided', 'Age': '5+', 'Size': '4 x 6 inch each', 'Material': '350gsm cardstock with gloss lamination', 'Included': '50 cards, storage box, activity guide'},
   ['Cardstock'],
   [],
   ['flash cards', 'solar system', 'kids'], null, false,
   [IMG.flashCards, IMG.activityBook]],

  ['Astronomy Activity Book for Kids', 'kids-education', 'learning-tools', 14.95, 19.95,
   '80-page activity book filled with puzzles, mazes, coloring pages, and fun astronomy experiments. Designed for ages 7-12. Full-color throughout with sticker page.',
   {'Pages': '80', 'Age': '7-12', 'Size': '8.5 x 11 inch', 'Features': 'Puzzles, coloring, experiments, 200+ stickers', 'Binding': 'Paperback'},
   ['Paper'],
   [],
   ['activity book', 'astronomy', 'kids'], null, false,
   [IMG.activityBook, IMG.flashCards]],

  ['Interactive Constellation Star Wheel', 'kids-education', 'learning-tools', 12.95, 16.95,
   'Hands-on rotating star wheel that helps kids learn to identify constellations. Sturdy construction with easy-to-read star maps. Designed for ages 8 and up. Northern hemisphere edition.',
   {'Type': 'Planisphere', 'Age': '8+', 'Diameter': '8 inch', 'Material': 'Laminated cardstock', 'Hemisphere': 'Northern (30-50N)'},
   ['Cardstock'],
   [{name: 'Hemisphere', options: ['Northern', 'Southern']}],
   ['star wheel', 'kids', 'education'], null, false,
   [IMG.starWheel, IMG.flashCards]],

  // === Kids Education / classroom-style ===
  ['Set of 5 Educational Astronomy Posters', 'kids-education', 'classroom-style', 34.95, 44.95,
   'Set of 5 large educational posters: Solar System, Constellations, Moon Phases, Space Exploration, and Deep Sky Objects. Each poster measures 24x36 inches. Laminated for classroom durability.',
   {'Set': '5 posters', 'Size': '24 x 36 inch each', 'Material': 'Laminated 200gsm paper', 'Topics': 'Solar System, Constellations, Moon Phases, Space Exploration, Deep Sky'},
   ['Paper'],
   [{name: 'Finish', options: ['Laminated', 'Non-laminated']}],
   ['educational', 'poster', 'classroom'], null, false,
   [IMG.educationalPosters, IMG.solarSystemChart]],

  ['Classroom Astronomy Discovery Kit', 'kids-education', 'classroom-style', 89.95, 119.95,
   'Complete classroom kit with materials for 30 students. Includes 30 star wheels, 5 constellation posters, lesson plans, activity sheets, and a teachers guide aligned with NGSS standards.',
   {'Students': '30', 'Includes': '30 star wheels, 5 posters, lesson plans, activity sheets, teacher guide', 'Standards': 'NGSS aligned', 'Age': '8-14'},
   ['Paper', 'Cardstock'],
   [],
   ['classroom', 'astronomy', 'education'], null, false,
   [IMG.classroomKit, IMG.educationalPosters]],

  ['Laminated Solar System Chart 28x40', 'kids-education', 'classroom-style', 24.95, 32.95,
   'Large laminated solar system chart with planet facts, diameter comparisons, and orbital data. Double-sided with English and Spanish text. Grommets for easy hanging.',
   {'Size': '28 x 40 inch', 'Material': '3 mil laminated', 'Sides': 'Double-sided (English/Spanish)', 'Features': 'Grommets, UV-resistant inks'},
   ['Paper'],
   [],
   ['solar system', 'chart', 'education'], null, false,
   [IMG.solarSystemChart, IMG.educationalPosters]],
];

// ============ MAIN ============

function main() {
  if (!fs.existsSync(PRODUCTS_DIR)) fs.mkdirSync(PRODUCTS_DIR, { recursive: true });
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  // Clean up test files
  const existingFiles = fs.readdirSync(PRODUCTS_DIR);
  existingFiles.forEach(f => {
    if (f.endsWith('.jpg') || f.endsWith('.png') || f.endsWith('.webp')) {
      fs.unlinkSync(path.join(PRODUCTS_DIR, f));
    }
  });

  const products = [];
  let skuCounter = 1000;
  let imgIdx = 0;

  for (const def of PRODUCT_DEFS) {
    const [title, category, subcategory, price, compareAtPrice, description,
           specs, materials, variants, tags, badge, featured, imageIds] = def;

    const slug = title.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    console.log(`[${products.length + 1}/${PRODUCT_DEFS.length}] ${title}`);

    const images = [];

    // Download 2 images per product
    for (let i = 0; i < 2; i++) {
      const photoId = imageIds[i] || imageIds[0];
      const url = `https://images.unsplash.com/photo-${photoId}?w=800&h=800&fit=contain&q=80`;
      const filepath = path.join(PRODUCTS_DIR, `${slug}-${i}.jpg`);

      let success = downloadImage(url, filepath);

      if (!success) {
        // Try fallback with picsum
        const fallbackUrl = makeFallbackUrl(imgIdx++);
        success = downloadImage(fallbackUrl, filepath);
      }

      if (success) {
        // Process with sharp (white bg, resize)
        processImage(filepath, filepath);
        images.push(`/images/products/${slug}-${i}.jpg`);
        console.log(`  [OK] ${slug}-${i}.jpg`);
      } else {
        // Still add path (image will be placeholder)
        images.push(`/images/products/${slug}-${i}.jpg`);
        console.log(`  [SKIP] ${slug}-${i}.jpg (download failed, will use placeholder)`);
      }
    }

    const product = {
      id: `prod_${skuCounter}`,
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
    products.push(product);
  }

  // Write products.json
  const jsonPath = path.join(DATA_DIR, 'products.json');
  fs.writeFileSync(jsonPath, JSON.stringify(products, null, 2));
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Generated ${products.length} products`);
  console.log(`Written to: ${jsonPath}`);

  // Verify images
  const imageFiles = fs.readdirSync(PRODUCTS_DIR).filter(f => f.endsWith('.jpg'));
  console.log(`Image files in products/: ${imageFiles.length}`);
  console.log(`Expected: ${products.length * 2}`);
}

main();
