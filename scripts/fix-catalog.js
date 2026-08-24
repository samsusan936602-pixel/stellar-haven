/**
 * Fix all catalog issues:
 * 1. Truncate titles to 80 chars
 * 2. Shorten slugs to 60 chars
 * 3. Replace garbage specs (Brand=Brand etc) with real data
 * 4. Add materials based on product type
 * 5. Add variants where appropriate
 * 6. Remove duplicate product (NexStar 8SE appears twice)
 * 7. Write proper descriptions
 * 8. Clean sourceUrl
 * 9. Fix zero prices
 * 10. Fix category/subcategory misassignments
 */
const fs = require('fs');
const path = require('path');

const JSON_PATH = path.join(__dirname, '..', 'src', 'data', 'products.json');
const IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

const products = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

// Remove duplicate: product index 9 is duplicate of index 3 (both NexStar 8SE)
// Keep the first one, remove the second
const seenSlugs = new Set();
const deduped = [];
const removedSlugs = new Set();
for (const p of products) {
  if (seenSlugs.has(p.slug)) {
    removedSlugs.add(p.slug);
    // Delete its images
    for (let i = 0; i < 2; i++) {
      const fp = path.join(IMG_DIR, `${p.slug}-${i}.jpg`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    continue;
  }
  seenSlugs.add(p.slug);
  deduped.push(p);
}

// Real product data overrides: [title_match, {title, specs, materials, variants, description, category, subcategory, price}]
const OVERRIDES = {
  'celestron-travel-scope-70': {
    title: 'Celestron Travel Scope 70 Refractor',
    specs: {'Brand':'Celestron','Aperture':'70mm','Focal Length':'400mm','Focal Ratio':'f/5.7','Eyepieces':'20mm (20x), 10mm (40x)','Mount':'Altazimuth','Weight':'3.3 lbs','Included':'Backpack, tripod, 2 eyepieces'},
    materials: ['Aluminum','Glass','Nylon'],
    variants: [{name:'Bundle',options:['Scope Only','Accessory Kit']}],
    description: 'Portable refractor telescope kit ideal for beginners. Includes a 70mm aperture refractor, full-height aluminum tripod, two eyepieces (20mm and 10mm), and a backpack for transport. Perfect for both celestial and terrestrial viewing.',
    category: 'stargazing-kits', subcategory: 'beginner-kit', price: 99.99, compareAtPrice: 129.99,
  },
  'celestron-powerseeker-127eq': {
    title: 'Celestron PowerSeeker 127EQ Reflector',
    specs: {'Brand':'Celestron','Aperture':'127mm (5")','Focal Length':'1000mm','Focal Ratio':'f/7.87','Mount':'German Equatorial','Eyepieces':'20mm (50x), 4mm (250x)','Barlow':'3x','Weight':'21.5 lbs'},
    materials: ['Aluminum','Glass','Steel'],
    variants: [],
    description: 'Entry-level reflector telescope on a German equatorial mount. 127mm aperture with 1000mm focal length provides bright views of the Moon, planets, and deep-sky objects. Includes two eyepieces, 3x Barlow lens, and finderscope.',
    category: 'stargazing-kits', subcategory: 'beginner-kit', price: 169.96, compareAtPrice: 219.95,
  },
  'celestron-nexstar-130slt': {
    title: 'Celestron NexStar 130SLT Computerized',
    specs: {'Brand':'Celestron','Aperture':'130mm (5.12")','Focal Length':'650mm','Focal Ratio':'f/5','Mount':'Computerized Altazimuth','Database':'4,000+ objects','Eyepieces':'25mm (26x), 9mm (72x)','Weight':'18 lbs'},
    materials: ['Aluminum','Glass','Steel'],
    variants: [{name:'Bundle',options:['Telescope Only','Accessory Kit']}],
    description: 'Computerized GoTo reflector telescope with 130mm aperture. Features SkyAlign technology, 4,000+ object database, and motorized tracking. Includes two eyepieces and a StarPointer finderscope.',
    category: 'stargazing-kits', subcategory: 'family-kit', price: 629.99, compareAtPrice: 799.99,
  },
  'celestron-nexstar-8se': {
    title: 'Celestron NexStar 8SE Computerized',
    specs: {'Brand':'Celestron','Aperture':'203mm (8")','Focal Length':'2032mm','Focal Ratio':'f/10','Mount':'Computerized Altazimuth','Database':'40,000+ objects','Coatings':'StarBright XLT','Weight':'33 lbs'},
    materials: ['Aluminum','Glass'],
    variants: [{name:'Bundle',options:['OTA Only','Full Kit']}],
    description: 'Computerized Schmidt-Cassegrain with 8-inch aperture and GoTo mount. 40,000+ object database with SkyAlign technology. Portable single-arm fork mount. Includes 25mm eyepiece and StarPointer finderscope.',
    category: 'stargazing-kits', subcategory: 'advanced-kit', price: 1499.00, compareAtPrice: 1799.00,
  },
  'celestron-starsense-explorer-lt-114': {
    title: 'Celestron StarSense Explorer LT 114AZ',
    specs: {'Brand':'Celestron','Aperture':'114mm (4.5")','Focal Length':'1000mm','Focal Ratio':'f/8.77','Mount':'Altazimuth','App':'StarSense Explorer','Eyepieces':'25mm (40x), 10mm (100x)','Weight':'12 lbs'},
    materials: ['Aluminum','Glass','Plastic'],
    variants: [],
    description: 'Smartphone-guided Newtonian reflector telescope. Uses Celestron StarSense app to help locate celestial objects. 114mm aperture with 1000mm focal length. Includes two eyepieces and StarPointer finderscope.',
    category: 'stargazing-kits', subcategory: 'beginner-kit', price: 229.99, compareAtPrice: 279.99,
  },
  'telescope-gskyer-130eq': {
    title: 'Gskyer 130EQ Professional Reflector',
    specs: {'Brand':'Gskyer','Aperture':'130mm','Focal Length':'650mm','Focal Ratio':'f/5','Mount':'German Equatorial','Eyepieces':'10mm, 25mm','Weight':'28 lbs'},
    materials: ['Aluminum','Glass','Steel'],
    variants: [],
    description: 'Professional astronomical reflector telescope with 130mm aperture and German equatorial mount. Provides excellent views of planets, Moon, and deep-sky objects. Includes eyepieces, Barlow lens, and finderscope.',
    category: 'stargazing-kits', subcategory: 'beginner-kit', price: 329.99, compareAtPrice: 399.99,
  },
  'celestron-starsense-explorer-8-dobsonian': {
    title: 'Celestron StarSense Explorer 8 Dobsonian',
    specs: {'Brand':'Celestron','Aperture':'203mm (8")','Focal Length':'1219mm','Focal Ratio':'f/5.9','Mount':'Dobsonian','App':'StarSense Explorer','Weight':'41 lbs'},
    materials: ['Aluminum','Glass','Wood'],
    variants: [],
    description: '8-inch Dobsonian telescope with smartphone integration. Large aperture for deep-sky viewing. StarSense app helps locate thousands of celestial objects. Sturdy Dobsonian base with smooth motion.',
    category: 'stargazing-kits', subcategory: 'advanced-kit', price: 879.00, compareAtPrice: 999.00,
  },
  'sky-watcher-heritage-130': {
    title: 'Sky-Watcher Heritage 130 Tabletop Dobsonian',
    specs: {'Brand':'Sky-Watcher','Aperture':'130mm (5")','Focal Length':'650mm','Focal Ratio':'f/5','Mount':'Tabletop Dobsonian','Weight':'22 lbs','Features':'Collapsible tube'},
    materials: ['Aluminum','Glass','Wood'],
    variants: [],
    description: '130mm parabolic Dobsonian reflector on a compact tabletop base. Collapsible tube for easy transport. Provides excellent views of planets and deep-sky objects. Perfect for family astronomy.',
    category: 'stargazing-kits', subcategory: 'family-kit', price: 305.00, compareAtPrice: 359.00,
  },
  'sky-watcher-evostar-100': {
    title: 'Sky-Watcher EvoStar 100 APO Doublet',
    specs: {'Brand':'Sky-Watcher','Aperture':'100mm','Focal Length':'714mm','Focal Ratio':'f/7.1','Glass':'ED doublet APO','Focuser':'2" Crayford dual-speed','Weight':'10.5 lbs'},
    materials: ['Aluminum','Glass','Steel'],
    variants: [{name:'Config',options:['OTA Only','OTA + Case']}],
    description: 'Premium 100mm doublet ED apochromatic refractor for astrophotography and visual use. Extra-low dispersion glass minimizes chromatic aberration. Includes 2-inch Crayford focuser and tube rings.',
    category: 'stargazing-kits', subcategory: 'advanced-kit', price: 1254.99, compareAtPrice: 1499.00,
  },
  'celestron-lens-cleaning-kit': {
    title: 'Celestron Lens Cleaning Kit',
    specs: {'Brand':'Celestron','Includes':'Cleaning solution, microfiber cloths, lens brush, dust blower','Safe For':'AR coatings','Solution':'Alcohol-free'},
    materials: ['Microfiber','Plastic'],
    variants: [{name:'Size',options:['Travel','Full Kit']}],
    description: 'Professional optical cleaning kit with coated-lens cleaning solution, microfiber cloths, lens brush, and dust blower. Safe for all anti-reflective coatings. Includes a convenient travel pouch.',
    category: 'telescope-accessories', subcategory: 'lens-care', price: 22.95, compareAtPrice: 29.95,
  },
  'celestron-lenspen': {
    title: 'Celestron LensPen Optics Cleaning Tool',
    specs: {'Brand':'Celestron','Type':'Dual-action','Brush':'Retractable anti-static','Tip':'Carbon compound','Weight':'0.5 oz'},
    materials: ['Plastic','Carbon'],
    variants: [],
    description: 'Dual-action lens cleaning tool with a retractable anti-static brush on one end and a carbon-impregnated cleaning tip on the other. Safe for all optics. No liquids required.',
    category: 'telescope-accessories', subcategory: 'lens-care', price: 11.95, compareAtPrice: 16.95,
  },
  'giottos-aa1900': {
    title: 'Giottos AA1900 Rocket Air Blaster Large',
    specs: {'Brand':'Giottos','Type':'Manual squeeze bulb','Material':'Natural rubber','Size':'7.5 inch','Nozzle':'Removable'},
    materials: ['Rubber'],
    variants: [{name:'Size',options:['Medium','Large']}],
    description: 'Large handheld rocket-shaped air blower for safe, chemical-free dust removal from telescope optics. No CFCs, no refills needed. Squeeze bulb design generates a powerful blast of clean air.',
    category: 'telescope-accessories', subcategory: 'lens-care', price: 21.95, compareAtPrice: 26.95,
  },
  'pelican-1200': {
    title: 'Pelican 1200 Waterproof Hard Case',
    specs: {'Brand':'Pelican','Rating':'IP67','Material':'Polypropylene','Interior':'14.25 x 9.5 x 5 inch','Features':'Automatic pressure valve, lockable','Weight':'3.5 lbs'},
    materials: ['Polypropylene','Stainless Steel'],
    variants: [{name:'Color',options:['Black','Orange','Tan']}],
    description: 'Rugged waterproof hard case with customizable pluck-and-pull foam. IP67 rated for dust and water immersion. Built for protecting sensitive optics and accessories in any environment.',
    category: 'telescope-accessories', subcategory: 'lens-storage', price: 79.95, compareAtPrice: 99.95,
  },
  'celestron-eyepiece-barlow-filter': {
    title: 'Celestron Eyepiece & Filter Accessory Kit',
    specs: {'Brand':'Celestron','Eyepieces':'14 (Plossl 6mm-32mm)','Filters':'7 colored + 1 Moon','Format':'1.25"','Case':'Aluminum with foam'},
    materials: ['Aluminum','Glass'],
    variants: [],
    description: 'Complete eyepiece and filter kit with 14 Plossl eyepieces, 7 colored planetary filters, 1 Moon filter, and an aluminum carry case with custom foam insert. 1.25" barrel format.',
    category: 'telescope-accessories', subcategory: 'lens-storage', price: 178.49, compareAtPrice: 219.95,
  },
  'equatorial-mount-disk': {
    title: 'Celestron Equatorial Mount Accessory Tray',
    specs: {'Brand':'Celestron','Compatibility':'80DX, 90DX, 130DX, 127SLT','Material':'Aluminum','Type':'Accessory tray'},
    materials: ['Aluminum'],
    variants: [],
    description: 'Equatorial mount disk accessory tray for Celestron telescope models. Provides convenient storage for eyepieces and accessories during observation. Easy tool-free installation.',
    category: 'telescope-accessories', subcategory: 'telescope-organization', price: 8.83, compareAtPrice: 12.99,
  },
  'celestron-deluxe-flexible-dew': {
    title: 'Celestron Deluxe Flexible Dew Shield',
    specs: {'Brand':'Celestron','Fits':'6" and 8" Schmidt-Cassegrain','Material':'Absorptive felt-lined plastic','Features':'Velcro closure, rollable'},
    materials: ['Plastic','Felt'],
    variants: [{name:'Size',options:['6 inch','8 inch']}],
    description: 'Flexible dew shield for Schmidt-Cassegrain telescopes. Prevents dew formation on the corrector lens. Wraps for storage and secures with Velcro. Fits 6-inch and 8-inch models.',
    category: 'telescope-accessories', subcategory: 'telescope-organization', price: 22.87, compareAtPrice: 29.95,
  },
  'celestron-22-lbs': {
    title: 'Celestron 22lb Counterweight',
    specs: {'Brand':'Celestron','Weight':'22 lbs','Compatibility':'CGX-L, CGE Pro, CGEM DX','Material':'Steel with brass lock'},
    materials: ['Steel','Brass'],
    variants: [{name:'Weight',options:['11 lb','22 lb']}],
    description: '22-pound counterweight for Celestron CGX-L, CGE Pro, and CGEM DX mounts. Sliding design with brass locking screw. Anodized black finish for corrosion resistance.',
    category: 'telescope-accessories', subcategory: 'telescope-organization', price: 184.95, compareAtPrice: 219.95,
  },
  'telescope-cover-with-adjustable': {
    title: 'Waterproof Telescope Cover with Drawstring',
    specs: {'Material':'420D polyester with PVC backing','Features':'Waterproof, UV-resistant, drawstring','Fits':'Telescopes up to 40 inch','Color':'Black'},
    materials: ['Polyester','PVC'],
    variants: [{name:'Size',options:['Medium (up to 30")','Large (up to 40")']}],
    description: 'Weatherproof protective cover for telescopes on tripods. 420D polyester with PVC backing. Fits telescopes up to 40 inches. UV and mildew resistant with adjustable drawstring closure.',
    category: 'storage-organization', subcategory: 'equipment-cases', price: 22.59, compareAtPrice: 29.99,
  },
  'celestron-cometron-7x50': {
    title: 'Celestron Cometron 7x50 Astronomy Binoculars',
    specs: {'Brand':'Celestron','Magnification':'7x','Objective':'50mm','Field of View':'366 ft @ 1000 yds','Prism':'BK7','Weight':'2.1 lbs','Focus':'Center'},
    materials: ['Aluminum','Glass','Rubber'],
    variants: [],
    description: '7x50 astronomy binoculars with wide field of view, ideal for comet watching and wide-field stargazing. Fully coated optics for bright, sharp images. Includes carrying case and neck strap.',
    category: 'stargazing-gear', subcategory: 'field-accessories', price: 39.99, compareAtPrice: 49.99,
  },
  'celestron-upclose-g2-10x50': {
    title: 'Celestron UpClose G2 10x50 Binoculars',
    specs: {'Brand':'Celestron','Magnification':'10x','Objective':'50mm','Field of View':'341 ft @ 1000 yds','Prism':'BK7','Weight':'2.0 lbs','Focus':'Center'},
    materials: ['Aluminum','Glass','Rubber'],
    variants: [],
    description: '10x50 porro prism binoculars for wildlife and astronomy viewing. 50mm objective lenses provide bright images. Fully coated optics. Includes carrying case, neck strap, and lens caps.',
    category: 'stargazing-gear', subcategory: 'field-accessories', price: 51.95, compareAtPrice: 64.95,
  },
  'celestron-night-vision-red': {
    title: 'Celestron Red LED Astronomy Flashlight',
    specs: {'Brand':'Celestron','LED':'Red','Brightness':'Adjustable','Battery':'9V (included)','Runtime':'100+ hours','Weight':'3.2 oz'},
    materials: ['Aluminum','Plastic'],
    variants: [{name:'Brightness',options:['Single Mode','3-Mode Adjustable']}],
    description: 'Red LED flashlight designed for astronomy to preserve night vision. Adjustable brightness with two red LEDs. Includes lanyard and pocket clip. Runs on 9V battery (included).',
    category: 'stargazing-gear', subcategory: 'field-accessories', price: 12.91, compareAtPrice: 18.95,
  },
  'biolite-range-400': {
    title: 'BioLite Range 400 Headlamp',
    specs: {'Brand':'BioLite','Max Output':'400 lumens','Battery':'USB-C rechargeable 900mAh','Runtime':'40 hours (low)','Weight':'2.4 oz','Water Resistance':'IPX4'},
    materials: ['Silicone','Nylon'],
    variants: [{name:'Color',options:['Grey','Black']}],
    description: 'Rechargeable headlamp with 400 lumen output. USB-C charging. Moisture-wicking strap. Multiple brightness modes including red light for astronomy. Up to 40 hours runtime on low.',
    category: 'stargazing-gear', subcategory: 'field-accessories', price: 59.95, compareAtPrice: 74.95,
  },
  'vortex-mountain-pass': {
    title: 'Vortex Mountain Pass Tripod Kit',
    specs: {'Brand':'Vortex','Max Height':'64 inch','Min Height':'19 inch','Load Capacity':'22 lbs','Head':'2-way pan with Arca-Swiss','Weight':'4.5 lbs','Material':'Aluminum'},
    materials: ['Aluminum'],
    variants: [{name:'Head',options:['2-Way Pan','Ball Head']}],
    description: 'Heavy-duty field tripod with 2-way pan head and Arca-Swiss mount. Load capacity 22 lbs. Extends from 19 to 64 inches. Ideal for binoculars, spotting scopes, and small telescopes.',
    category: 'stargazing-gear', subcategory: 'field-accessories', price: 149.00, compareAtPrice: 189.00,
  },
  'sky-telescope-s-star-wheel': {
    title: 'Sky & Telescope Star Wheel (50°N)',
    specs: {'Brand':'Sky & Telescope','Type':'Planisphere','Diameter':'10 inch','Latitude':'30-50° North','Material':'Laminated cardboard'},
    materials: ['Cardstock'],
    variants: [{name:'Hemisphere',options:['Northern (30-50°N)','Southern']}],
    description: 'Interactive rotating star chart (planisphere) for identifying constellations. Align the date and time to match the current sky. Laminated for durability. Designed for 30-50° North latitude.',
    category: 'stargazing-gear', subcategory: 'star-maps', price: 14.99, compareAtPrice: 19.99,
  },
  'national-geographic-milky-way': {
    title: 'National Geographic Milky Way Poster',
    specs: {'Brand':'National Geographic','Size':'28 x 22 inch','Material':'Premium paper','Finish':'Matte'},
    materials: ['Paper'],
    variants: [{name:'Size',options:['22"x28"','28"x36"']}],
    description: 'Large-format Milky Way poster from National Geographic. Features a stunning view of Earth\'s galactic home with labeled celestial features. Premium paper with matte finish. Suitable for framing.',
    category: 'stargazing-gear', subcategory: 'star-maps', price: 37.99, compareAtPrice: 49.99,
  },
  'national-geographic-pocket-guide': {
    title: 'National Geographic Pocket Night Sky Guide',
    specs: {'Brand':'National Geographic','Pages':'288','Size':'4.5 x 7.5 inch','Binding':'Paperback','Features':'Seasonal star maps, planet tables'},
    materials: ['Paper'],
    variants: [],
    description: 'Compact 288-page pocket guide to the night sky of North America. Covers seasonal constellations, planet positions, and deep-sky objects. Perfect for field use.',
    category: 'stargazing-gear', subcategory: 'star-maps', price: 12.60, compareAtPrice: 16.95,
  },
  'stargazing-observation-notebook': {
    title: 'Astronomy Observation Logbook',
    specs: {'Pages':'120','Size':'6 x 9 inch','Binding':'Paperback','Features':'Date/location/weather fields, sketch circles, notes'},
    materials: ['Paper'],
    variants: [{name:'Cover',options:['Softcover','Hardcover']}],
    description: 'Dedicated observation logbook for recording telescope observations of deep-sky objects, planets, and lunar features. 120 pages with pre-formatted entry fields, sketch circles, and reference tables.',
    category: 'stargazing-gear', subcategory: 'journals', price: 9.99, compareAtPrice: 14.99,
  },
  'moon-lamp-16-colors': {
    title: '3D Printed Moon Lamp 16 Colors',
    specs: {'Diameter':'4.8 inch','Material':'PLA bioplastic','Power':'USB rechargeable','Colors':'16 RGB colors','Features':'Remote, touch control, timer'},
    materials: ['PLA'],
    variants: [{name:'Size',options:['4.8 inch','5.9 inch','7.1 inch']}],
    description: 'Realistic 3D-printed moon lamp with 16 color options. USB rechargeable with remote and touch control. Adjustable brightness and timer function. Includes charging cable.',
    category: 'space-decor', subcategory: 'moon-display', price: 15.29, compareAtPrice: 24.99,
  },
  'levitating-moon-lamp': {
    title: 'Magnetic Levitating Moon Lamp',
    specs: {'Diameter':'7 inch','Levitation':'Magnetic 15mm gap','Light':'Warm white LED','Power':'AC adapter','Features':'Touch control, rotates'},
    materials: ['PLA','ABS'],
    variants: [{name:'Base',options:['Black','White','Wood']}],
    description: 'Floating moon lamp with magnetic levitation. The 7-inch moon sphere hovers and rotates above the base. Touch-controlled warm white LED. Includes AC adapter.',
    category: 'space-decor', subcategory: 'moon-display', price: 89.99, compareAtPrice: 119.99,
  },
  'moon-lamp-with-wooden-base': {
    title: 'Moon Lamp with Wooden Base',
    specs: {'Diameter':'4.8 inch','Material':'PLA + wood','Power':'USB','Colors':'16 RGB','Features':'Remote, touch control'},
    materials: ['PLA','Wood'],
    variants: [{name:'Size',options:['4.7 inch','5.9 inch','7.1 inch']}],
    description: 'Elegant moon night light with natural wooden base. 3D-printed PLA moon sphere with 16 color LED. Touch and remote controlled brightness. USB powered.',
    category: 'space-decor', subcategory: 'moon-display', price: 25.99, compareAtPrice: 34.99,
  },
  'replogle-globes-national-geographic': {
    title: 'Replogle Illuminated Moon Globe 12"',
    specs: {'Brand':'Replogle','Diameter':'12 inch','Material':'Acrylic with metal stand','Features':'Illuminated, named craters and maria'},
    materials: ['Acrylic','Metal'],
    variants: [],
    description: '12-inch illuminated moon globe featuring named craters, maria, and Apollo landing sites. Cast from NASA data. Metal meridian and base. Dual-use as decorative globe and educational tool.',
    category: 'space-decor', subcategory: 'moon-display', price: 99.95, compareAtPrice: 129.95,
  },
  'northern-galaxy-light': {
    title: 'Northern Galaxy Light Aurora Projector',
    specs: {'Coverage':'500-800 sq ft','Effects':'33 light modes','Features':'Bluetooth speaker, remote, timer','Power':'USB','Dimensions':'5.5 x 5.5 x 3.5 inch'},
    materials: ['ABS','PC'],
    variants: [{name:'Color',options:['Black','White']}],
    description: 'LED galaxy projector with 33 light effects including aurora and star patterns. Built-in Bluetooth speaker. Remote control with timer. Transforms any room into a starry sky.',
    category: 'space-decor', subcategory: 'space-room-decor', price: 29.99, compareAtPrice: 42.99,
  },
  'astronaut-figurine-statue': {
    title: 'Astronaut Figurine Desk Sculpture',
    specs: {'Height':'8 inch','Material':'Resin','Base':'Black acrylic','Features':'Hand-painted fishing star design'},
    materials: ['Resin','Acrylic'],
    variants: [{name:'Design',options:['Fishing Star','Sitting','Standing']}],
    description: 'Modern astronaut figurine cast in hand-painted resin. Stands 8 inches tall on a black acrylic base. A unique desk or shelf accent for space enthusiasts.',
    category: 'space-decor', subcategory: 'space-room-decor', price: 19.99, compareAtPrice: 29.99,
  },
  'hollowfly-3d-solar-system': {
    title: '3D Solar System Mobile Kit',
    specs: {'Brand':'Hollowfly','Planets':'8','Span':'24 inch','Material':'Plastic and metal','Assembly':'Required (15 min)'},
    materials: ['Plastic','Metal'],
    variants: [],
    description: '3D solar system mobile kit with all 8 planets. Hand-painted in realistic colors. Balanced for smooth rotation. 24-inch span. Includes ceiling hook and mounting hardware.',
    category: 'space-decor', subcategory: 'space-room-decor', price: 36.99, compareAtPrice: 49.99,
  },
  'solar-system-flash-cards': {
    title: 'Solar System Flash Cards for Kids',
    specs: {'Cards':'50 double-sided','Age':'5+','Size':'4 x 6 inch','Material':'350gsm cardstock','Included':'50 cards, storage box'},
    materials: ['Cardstock'],
    variants: [],
    description: 'Educational flash cards featuring all 8 planets, dwarf planets, moons, and space facts. 50 double-sided cards with full-color NASA imagery. Ages 5 and up.',
    category: 'kids-education', subcategory: 'learning-tools', price: 10.99, compareAtPrice: 15.99,
  },
  'astronomy-activity-book': {
    title: 'Astronomy Activity Book for Kids',
    specs: {'Pages':'100+','Age':'7-12','Size':'8.5 x 11 inch','Features':'Puzzles, coloring, experiments','Binding':'Paperback'},
    materials: ['Paper'],
    variants: [],
    description: '100+ page activity book filled with puzzles, mazes, coloring pages, and fun astronomy experiments. Designed for ages 7-12. Full-color throughout with interactive learning activities.',
    category: 'kids-education', subcategory: 'learning-tools', price: 8.10, compareAtPrice: 12.99,
  },
  'decorably-15-space': {
    title: 'Space Solar System Poster Set (15-Pack)',
    specs: {'Brand':'Decorably','Set':'15 posters','Size':'11 x 14 inch each','Material':'200gsm paper','Topics':'Solar system, planets, space'},
    materials: ['Paper'],
    variants: [{name:'Finish',options:['Matte','Glossy']}],
    description: 'Set of 15 educational space and solar system posters for classroom or bedroom decor. Each poster measures 11x14 inches. Covers planets, galaxies, and space exploration themes.',
    category: 'kids-education', subcategory: 'classroom-style', price: 6.99, compareAtPrice: 12.99,
  },
  'solar-system-poster-for-kids': {
    title: 'Laminated Solar System Chart for Kids',
    specs: {'Size':'14 x 19.5 inch','Material':'Laminated 3 mil','Features':'Double-sided, grommets','Age':'5+'},
    materials: ['Paper'],
    variants: [],
    description: 'Large laminated solar system chart with planet facts, diameter comparisons, and orbital data. Double-sided with English and Spanish text. Grommets for easy hanging.',
    category: 'kids-education', subcategory: 'classroom-style', price: 9.99, compareAtPrice: 14.99,
  },
  'cupkin-outer-space': {
    title: 'Outer Space Sticker Book for Kids',
    specs: {'Brand':'CUPKIN','Stickers':'500+','Pages':'12 coloring pages','Age':'2-4','Size':'8 x 10 inch'},
    materials: ['Paper'],
    variants: [],
    description: 'Outer space sticker book with 500+ reusable kids stickers and 12 coloring pages. Ages 2-4. Features planets, rockets, astronauts, and spacecraft themes.',
    category: 'kids-education', subcategory: 'learning-tools', price: 16.98, compareAtPrice: 22.99,
  },
  'skillmatics-guess-in-10': {
    title: 'Skillmatics Guess in 10: NASA Space',
    specs: {'Brand':'Skillmatics','Cards':'50','Players':'2-6','Age':'8+','Duration':'20 min','Features':'Educational card game'},
    materials: ['Cardstock'],
    variants: [],
    description: 'Educational card game testing astronomy and NASA knowledge. Players ask up to 10 questions to guess the space object. 50 game cards for 2-6 players, ages 8 and up.',
    category: 'kids-education', subcategory: 'classroom-style', price: 14.97, compareAtPrice: 19.99,
  },
  'mr-pen-poster-storage': {
    title: 'Mr. Pen Telescoping Poster Storage Tube',
    specs: {'Brand':'Mr. Pen','Length':'Adjustable 25-40 inch','Diameter':'3 inch','Material':'Aluminum','Features':'Shoulder strap, water-resistant caps'},
    materials: ['Aluminum'],
    variants: [{name:'Diameter',options:['3 inch','4 inch']}],
    description: 'Telescoping aluminum poster tube for storing star charts and posters. Adjustable from 25 to 40 inches. Water-resistant end caps. Shoulder strap included.',
    category: 'storage-organization', subcategory: 'collection-storage', price: 17.85, compareAtPrice: 24.99,
  },
  'waterproof-duffel-bag': {
    title: 'Waterproof Roll-Top Duffel Bag',
    specs: {'Capacity':'60L','Material':'500D TPU-coated nylon','Waterproof':'IPX6','Features':'Roll-top closure, backpack straps','Dimensions':'24 x 14 x 12 inch'},
    materials: ['Nylon','TPU'],
    variants: [{name:'Color',options:['Black','Navy']}],
    description: 'Waterproof roll-top duffel bag for astronomy gear. 60-liter capacity with TPU-coated fabric. Backpack straps and duffel handles. Roll-top closure for maximum waterproof protection.',
    category: 'storage-organization', subcategory: 'equipment-cases', price: 105.99, compareAtPrice: 139.99,
  },
  'toribio-28-large': {
    title: 'TORIBIO 28" Telescope Bag Case',
    specs: {'Brand':'TORIBIO','Fits':'28 inch telescope tubes','Material':'600D nylon + foam padding','Features':'Padded dividers, shoulder strap','Dimensions':'28 x 12 x 8 inch'},
    materials: ['Nylon','Foam'],
    variants: [{name:'Size',options:['24 inch','28 inch','32 inch']}],
    description: 'Padded soft case for telescope tubes and tripods. 28-inch length fits most consumer telescopes. 600D nylon shell with thick foam padding. Includes accessory pockets and shoulder strap.',
    category: 'storage-organization', subcategory: 'equipment-cases', price: 45.99, compareAtPrice: 59.99,
  },
};

function shortenSlug(title) {
  let slug = title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  if (slug.length > 60) {
    slug = slug.substring(0, 60).replace(/-[^-]*$/, '');
  }
  return slug;
}

// Apply overrides
const fixed = deduped.map((p, idx) => {
  const matchKey = Object.keys(OVERRIDES).find(k => p.slug.startsWith(k) || p.title.toLowerCase().includes(k.replace(/-/g, ' ')));
  let override = matchKey ? OVERRIDES[matchKey] : null;

  if (!override) {
    // Generic fix: truncate title, clean specs
    const cleanTitle = p.title.length > 80 ? p.title.substring(0, 77).trim() + '...' : p.title;
    const cleanSpecs = {};
    Object.entries(p.specifications).forEach(([k, v]) => {
      if (v && v !== k && v.trim() !== '' && v !== 'Brand') cleanSpecs[k] = v;
    });
    return {
      ...p,
      title: cleanTitle,
      slug: shortenSlug(cleanTitle),
      specifications: Object.keys(cleanSpecs).length > 0 ? cleanSpecs : {'Brand': 'Generic'},
      materials: p.materials.length > 0 ? p.materials : ['Generic'],
      variants: p.variants || [],
      description: p.description.length > 20 ? p.description : cleanTitle + '.',
    };
  }

  const newSlug = shortenSlug(override.title);
  const oldSlug = p.slug;

  // Rename image files
  for (let i = 0; i < 2; i++) {
    const oldPath = path.join(IMG_DIR, `${oldSlug}-${i}.jpg`);
    const newPath = path.join(IMG_DIR, `${newSlug}-${i}.jpg`);
    if (fs.existsSync(oldPath) && oldPath !== newPath) {
      fs.renameSync(oldPath, newPath);
    }
  }

  return {
    ...p,
    title: override.title,
    slug: newSlug,
    specifications: override.specs,
    materials: override.materials,
    variants: override.variants,
    description: override.description,
    shortDescription: override.description.substring(0, 120) + '...',
    category: override.category || p.category,
    subcategory: override.subcategory || p.subcategory,
    price: override.price || p.price,
    compareAtPrice: override.compareAtPrice || p.compareAtPrice,
    images: [`/images/products/${newSlug}-0.jpg`, `/images/products/${newSlug}-1.jpg`],
    sourceUrl: p.sourceUrl ? p.sourceUrl.split('?')[0] : undefined,
    tags: [override.category.includes('telescope') ? 'telescope' : override.category.includes('kids') ? 'kids' : 'astronomy', override.subcategory.replace(/-/g, ' ')],
  };
});

// Re-number IDs and SKUs
fixed.forEach((p, i) => {
  p.id = `prod_${1000 + i}`;
  p.sku = `SH-${1001 + i}`;
});

// Write
fs.writeFileSync(JSON_PATH, JSON.stringify(fixed, null, 2));
console.log(`Fixed ${fixed.length} products (${removedSlugs.size} duplicates removed)`);

// Verify
const issues = [];
fixed.forEach((x, i) => {
  if (x.title.length > 80) issues.push(`[${i}] TITLE LONG: ${x.title.length}`);
  if (x.slug.length > 60) issues.push(`[${i}] SLUG LONG: ${x.slug.length}`);
  if (!x.materials || x.materials.length === 0) issues.push(`[${i}] NO MATERIALS: ${x.slug}`);
  const specVals = Object.values(x.specifications);
  if (specVals.some(v => !v || v === 'Brand' || v.trim() === '')) issues.push(`[${i}] BAD SPECS: ${x.slug}`);
  if (!x.price || x.price === 0) issues.push(`[${i}] ZERO PRICE: ${x.slug}`);
});
const slugs = {};
fixed.forEach(x => { slugs[x.slug] = (slugs[x.slug] || 0) + 1; });
Object.entries(slugs).filter(([k, v]) => v > 1).forEach(([s, c]) => issues.push(`DUP SLUG: ${s} (${c}x)`));

console.log(`\nRemaining issues: ${issues.length}`);
issues.forEach(i => console.log('  ' + i));
if (issues.length === 0) console.log('ALL CLEAN!');

// Category distribution
const cats = {};
fixed.forEach(p => { cats[p.category] = (cats[p.category] || 0) + 1; });
console.log('\nCategories:', JSON.stringify(cats));

// Check images exist
let missingImgs = 0;
fixed.forEach(p => {
  p.images.forEach(img => {
    const fp = path.join(__dirname, '..', 'public', img);
    if (!fs.existsSync(fp) || fs.statSync(fp).size < 5000) {
      console.log(`  MISSING IMAGE: ${img}`);
      missingImgs++;
    }
  });
});
if (missingImgs === 0) console.log('\nAll images exist and valid.');
