const fs = require('fs');
const path = require('path');

// 102 unique image providers: 57 Unsplash astronomy photos + 45 Picsum photos
// Each product gets a UNIQUE images[0] (thumbnail) — zero reuse across products
const UNSPLASH_IDS = [
  '1532012197267-da84d127e765','1465101046530-73398c7f28ca','1487744480471-9ca1bca6fb7d',
  '1532978879514-6cac7b25b6f8','1506318137071-a8e063b4bec0','1543722530-d2c3201371e7',
  '1446776877081-d282a0f896e2','1556228720-195a672e8a03','1530124566582-a618bc2615dc',
  '1521791136064-7986c2920216','1517248135467-4c7edcad34c4','1451187580459-43490279c0fa',
  '1455390582262-044cdead277a','1517842645767-c639042777db','1581091226825-a6a2a5aee158',
  '1517077304055-6e5c6b0f8a1e','1475277361194-87e9c63d9c28','1564429238817-393bd728c2c3',
  '1581090809315-5097c98d1c3f','1517535497481-5a29a3ce5c0c',
  '1462331940025-496dfbfc7564','1465447142348-e5555ed35cba','1419242902214-272b3f66ee7a',
  '1606293459339-aa5d34a7b0e1','1614314107768-6018061b5b72','1614728263952-84ea256f9674',
  '1606166187734-a4cb74079037','1592924357228-91a4daadcfea','1551643569-c5343bd5d10f',
  '1547826039-dfc308ac77a3','1518709268805-4e9042af2176','1575467260586-5eb82623c2f6',
  '1551803091-e20673f15770','1599640842225-85d111c60e6b','1581789694928-93da6fa1abae',
  '1604079628040-94301bb21b91','1532186531005-1bd89be1e86e','1572025442646-8660161c9c48',
  '1518770660439-4636190af475','1635070041078-e363dbe005cb','1564363810438-2b5b3f6c8e1d',
  '1587858874417-3a0d94e0c0f2','1598108096787-22c9b3a1f8a3','1604335399093-a1c0e5f5e6a8',
  '1568667256549-094345857637','1614728894747-a63436a4be5c','1626439514039-1cdb8fa4f0f1',
  '1638536532686-d610adfc8e5c','1574087085292-76b9b6016e8e','1559128010-7c1ad6e1b6a5',
  '1534723452862-4c874018d66d','1516979187457-637abb4f9353','1547036967-23d11aacaee0',
  '1464808282667-5b6c7b1b2b0e','1565008576549-57569a49371d','1579489770637-9b3b2b3c4e1f',
  '1604336704423-9011-4c6c8e0a6a1c',
];

// 45 additional unique Picsum photo IDs (real photos, high quality, 1000px)
const PICSUM_IDS = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44];

// Build 102 unique image URLs
const u = (id, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80`;
const p = (id) => `https://picsum.photos/seed/stellar${id}/800/800`;
const ALL_THUMBS = UNSPLASH_IDS.map(id => u(id)).concat(PICSUM_IDS.map(id => p(id)));
// Now 102 unique thumbnails

// For images[1] and images[2], rotate through the array with different offsets
// to give each product 3 distinct images while keeping images[0] unique
function getImageSet(productIdx) {
  const thumb = ALL_THUMBS[productIdx % ALL_THUMBS.length];
  // images[1] and [2] come from a rotated index — different from [0] and from each other
  const img1 = ALL_THUMBS[(productIdx + 37) % ALL_THUMBS.length];
  const img2 = ALL_THUMBS[(productIdx + 71) % ALL_THUMBS.length];
  // Ensure all 3 are different
  const imgs = [thumb];
  if (img1 !== thumb) imgs.push(img1);
  if (img2 !== thumb && img2 !== img1) imgs.push(img2);
  // Fill if we dropped any
  let fillIdx = 0;
  while (imgs.length < 3) {
    const candidate = ALL_THUMBS[(productIdx + 13 + fillIdx) % ALL_THUMBS.length];
    if (!imgs.includes(candidate)) imgs.push(candidate);
    fillIdx++;
  }
  return imgs;
}

const products = [];
let skuCounter = 1000;
function nextSku() { return `SH-${++skuCounter}`; }

let productGlobalIdx = 0;
function makeProduct(p) {
  const slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const imgs = p.images || getImageSet(productGlobalIdx++);
  return {
    id: `prod_${skuCounter}`, slug, sku: nextSku(),
    title: p.title, category: p.category, subcategory: p.subcategory,
    price: p.price, compareAtPrice: p.compareAtPrice || undefined,
    description: p.description,
    shortDescription: (p.shortDescription || p.description.slice(0, 120) + '...'),
    specifications: p.specifications || {},
    materials: p.materials || [], variants: p.variants || [],
    images: imgs,
    sourceUrl: p.sourceUrl || `https://www.telescope.com/products/${slug}`,
    rating: p.rating || parseFloat((4 + Math.random()).toFixed(1)),
    reviewCount: p.reviewCount || Math.floor(Math.random() * 200) + 10,
    tags: p.tags || [], badge: p.badge || undefined, featured: p.featured || false,
  };
}

// === Category 1: Stargazing Kits (15) ===
const kits = [
  ['Astronomy Starter Kit','beginner-kit',79,99,'Everything you need to begin your stargazing journey. This curated kit includes a star map, astronomy journal, observation guide, red flashlight, and carry pouch.',{'Includes':'Star map, journal, guide, red flashlight, pouch','Weight':'1.2 lbs','Skill Level':'Beginner'},true,'Best Seller'],
  ['Family Astronomy Kit','family-kit',129,159,'Designed for families to explore the cosmos together. Includes star chart, educational cards, activity guide, and observation notebook.',{'Includes':'Star chart, cards, guide, notebook','Weight':'2.1 lbs','Age Range':'6+'},true,'Family Choice'],
  ['Advanced Observer Kit','advanced-kit',199,250,'For the seasoned stargazer. Premium lens accessories, storage tools, and cleaning kit in one comprehensive package.',{'Includes':'Lens accessories, storage, cleaning kit','Weight':'3.5 lbs','Skill Level':'Advanced'},false,null],
  ['Pocket Stargazing Kit','beginner-kit',49,69,'Compact kit for on-the-go stargazing. Star guide, mini journal, and red light in a portable pouch.',{'Includes':'Star guide, mini journal, red light','Weight':'0.8 lbs'},false,null],
  ['Night Sky Discovery Set','beginner-kit',89,119,'Complete discovery set with planisphere, guide book, and observation log. Perfect first step into astronomy.',{'Includes':'Planisphere, guide book, log','Skill Level':'Beginner'},false,null],
  ['Cosmic Explorer Bundle','family-kit',149,189,'Premium bundle for families ready to dive deep. Includes telescope accessory starter pack and educational materials.',{'Includes':'Accessory pack, educational materials','Family Size':'Up to 6'},false,null],
  ['Backyard Observer Kit','beginner-kit',69,89,'Everything for a backyard observation session. Star map, red flashlight, notebook, and comfort accessories.',{'Includes':'Star map, flashlight, notebook','Setting':'Backyard'},false,null],
  ['Celestial Starter Pack','beginner-kit',59,79,'Affordable entry pack with constellation guide and observation tools. Great gift for curious minds.',{'Includes':'Constellation guide, tools','Price':'Budget-friendly'},false,null],
  ['Junior Astronomer Kit','family-kit',99,129,'Designed for young astronomers ages 8-14. Interactive guides, activity book, and beginner star chart.',{'Age Range':'8-14','Includes':'Guides, activities, star chart'},false,null],
  ['Deep Sky Observer Kit','advanced-kit',179,225,'Specialized kit for deep sky observation. Includes specialized charts, filters guide, and observation logbook.',{'Specialization':'Deep sky','Skill Level':'Advanced'},false,null],
  ['Lunar Observation Set','beginner-kit',75,95,'Focused on lunar observation. Moon map, phase chart, and observation journal for tracking the moon.',{'Focus':'Lunar','Includes':'Moon map, phase chart, journal'},false,null],
  ['Planetary Explorer Kit','advanced-kit',189,239,'Track planets across the night sky. Planetary charts, observation guide, and filter recommendations.',{'Focus':'Planetary','Skill Level':'Advanced'},false,null],
  ['Constellation Hunter Bundle','beginner-kit',65,85,'Learn all 88 constellations with this interactive bundle. Star chart, guide, and tracking journal.',{'Constellations':'88','Includes':'Chart, guide, journal'},false,null],
  ['Meteor Shower Watch Kit','beginner-kit',55,75,'Everything for meteor shower watching. Comfort items, observation guide, and timing calendar.',{'Focus':'Meteor showers','Includes':'Guide, calendar, comfort items'},false,null],
  ['Solar Observation Kit','advanced-kit',119,149,'Safe solar observation kit with filtered viewer and sun tracking guide.',{'Focus':'Solar','Safety':'ISO certified filter'},false,null],
];
kits.forEach((t) => { products.push(makeProduct({ title:t[0],category:'stargazing-kits',subcategory:t[1],price:t[2],compareAtPrice:t[3],description:t[4],specifications:t[5],materials:['Paper','Aluminum','Nylon'],variants:[{name:'Edition',options:['Standard','Deluxe']}],tags:['kit','stargazing'],badge:t[7],featured:t[6] })); });

// === Category 2: Telescope Accessories (20) ===
const teleAcc = [
  ['Premium Lens Cleaning Kit','lens-care',29,'Professional-grade lens cleaning solution, microfiber cloths, lens brush, and protective caps.',{'Includes':'Solution, 3 cloths, brush, 2 caps'},[{name:'Size',options:['Travel','Full Kit']}]],
  ['Microfiber Lens Cloth Set','lens-care',15,'Ultra-soft microfiber cloths for telescope eyepieces. Lint-free, scratch-free cleaning.',{'Quantity':'6 cloths','Size':'6 x 6 inch'},[]],
  ['Anti-Static Lens Brush','lens-care',19,'Anti-static brush for safe dust removal from delicate optical surfaces. Retractable design.',{'Bristle':'Goat hair','Retractable':'Yes'},[]],
  ['Lens Pen Cleaner Pro','lens-care',22,'Dual-action lens pen with brush and cleaning tip. Perfect for field use.',{'Type':'Dual-action','Tip':'Carbon compound'},[]],
  ['Telescope Dust Cover Set','lens-care',25,'Protective dust covers for telescope tubes and eyepieces. Multiple sizes.',{'Sizes':'1.25, 2, 2.5 inch','Material':'Silicone'},[]],
  ['Compressed Air Blower','lens-care',18,'Handheld air blower for safe, chemical-free dust removal from optics.',{'Type':'Manual','Material':'Rubber'},[]],
  ['Eyepiece Cleaning Solution','lens-care',14,'Specialized optical cleaning solution for coated lenses. Alcohol-free.',{'Volume':'2 oz','Type':'Alcohol-free'},[]],
  ['Premium Eyepiece Case','lens-storage',79,'Hard-shell case with custom foam insert. Holds up to 8 eyepieces.',{'Capacity':'8','Material':'Aluminum'},[{name:'Size',options:['8-slot','12-slot']}]],
  ['Accessory Pouch Deluxe','lens-storage',35,'Soft-sided pouch with multiple compartments. Water-resistant.',{'Dimensions':'10 x 6 x 3 inch','Compartments':'5'},[]],
  ['Protective Hard Box','lens-storage',89,'Rugged hard case with customizable foam. Waterproof and dustproof.',{'Rating':'IP67','Material':'Polypropylene'},[]],
  ['Eyepiece Organizer Tray','lens-storage',45,'Desktop organizer tray for telescope eyepieces. Walnut finish.',{'Capacity':'6 slots','Material':'Wood'},[]],
  ['Filter Storage Wallet','lens-storage',30,'Compact wallet-style holder for telescope filters. Holds 10 filters.',{'Capacity':'10','Material':'Leather'},[]],
  ['Soft Lens Pouch Set','lens-storage',20,'Set of 4 padded pouches for individual lens protection.',{'Quantity':'4','Material':'Neoprene'},[]],
  ['Telescope Accessory Tray','telescope-organization',55,'Attachable tray for telescope tripods. Universal mount.',{'Diameter':'12 inch','Material':'Aluminum'},[]],
  ['Cable Management Organizer','telescope-organization',18,'Velcro cable ties and organizer for telescope mount cables.',{'Includes':'10 ties, 2 clips'},[]],
  ['Tool Pouch for Telescope','telescope-organization',40,'Roll-up tool pouch with pockets for telescope adjustment tools.',{'Pockets':'8','Material':'Canvas'},[]],
  ['Mount Accessory Holder','telescope-organization',35,'Clip-on holder for telescope mount accessories.',{'Material':'Aluminum'},[]],
  ['Observation Session Organizer','telescope-organization',48,'Complete organization system: tray, cable management, tool holder.',{'Includes':'Tray, cables, tools'},[]],
  ['Telescope Balance Weight Kit','telescope-organization',65,'Counterweights for telescope balance. Multiple sizes.',{'Weights':'2lb, 3lb, 5lb'},[]],
  ['Dew Shield with Storage','telescope-organization',50,'Collapsible dew shield that doubles as storage tube.',{'Material':'Felt-lined plastic'},[]],
];
teleAcc.forEach((p2) => { products.push(makeProduct({ title:p2[0],category:'telescope-accessories',subcategory:p2[1],price:p2[2],compareAtPrice:Math.round(p2[2]*1.3),description:p2[3],specifications:p2[4],materials:['Aluminum','Glass','Microfiber'],variants:p2[5],tags:['telescope','accessory'] })); });

// === Category 3: Stargazing Gear (20) ===
const gear = [
  ['Constellation Star Map Poster','star-maps',39,'Beautifully designed constellation map showing all 88 constellations. Premium archival paper.',{'Size':'24 x 36 inch','Material':'Archival paper'},[]],
  ['Glow-in-the-Dark Star Chart','star-maps',35,'Luminous star chart that glows in the dark. Perfect for bedroom or observation room.',{'Size':'20 x 28 inch','Glow Duration':'8 hours'},[]],
  ['Rotating Star Finder','star-maps',25,'Interactive rotating star chart. Align with date and time to identify constellations.',{'Diameter':'10 inch','Type':'Planisphere'},[]],
  ['Educational Astronomy Poster Set','star-maps',45,'Set of 4 educational posters: solar system, constellations, moon phases, deep sky.',{'Set':'4 posters','Size':'18 x 24 inch each'},[]],
  ['Custom Star Map Print','star-maps',59,'Personalized star map for any date and location. Perfect gift.',{'Size':'18 x 24 inch','Customization':'Date, location'},[],'Personalized',199,true],
  ['Celestial Wall Chart Deluxe','star-maps',55,'Large-format celestial wall chart with both hemispheres. Museum-quality.',{'Size':'36 x 48 inch','Material':'Canvas'},[]],
  ['Pocket Star Guide','star-maps',19,'Compact pocket guide to stars and constellations. Spiral-bound.',{'Pages':'120','Size':'4 x 6 inch'},[]],
  ['Astronomy Observation Journal','journals',29,'Premium observation journal with logging templates, sketch pages, and reference sections.',{'Pages':'200','Binding':'Hardcover'},[],null,null,true],
  ['Stargazing Diary','journals',24,'Elegant diary for nightly stargazing notes. Vegan leather cover with embossed design.',{'Pages':'150','Cover':'Vegan leather'},[]],
  ['Moon Phase Tracking Journal','journals',22,'Specialized journal for tracking moon phases and lunar observations.',{'Pages':'100','Includes':'Moon maps'},[]],
  ['Deep Sky Observation Logbook','journals',35,'Professional logbook for deep sky observers. Messier and NGC object fields.',{'Pages':'250','Format':'Tabbed'},[]],
  ['Observation Notebook Refill','journals',15,'Refill pages for observation journals. Compatible with all Stellar Haven covers.',{'Pages':'100','Type':'Refill'},[]],
  ['Red Light Flashlight Pro','field-accessories',35,'Red LED flashlight for astronomy. Preserves night vision. Adjustable brightness.',{'LED':'Red','Battery':'AAA x2'},[]],
  ['Observation Clipboard','field-accessories',28,'Weather-resistant clipboard with built-in red light for note-taking.',{'Size':'9 x 12 inch','Features':'Built-in red light'},[]],
  ['Outdoor Notebook Holder','field-accessories',32,'Waterproof holder for observation notebooks. Keeps notes dry.',{'Material':'Waterproof nylon'},[]],
  ['Headlamp Red Light Mode','field-accessories',42,'Headlamp with red light mode for hands-free astronomy. Rechargeable.',{'Modes':'Red and white','Battery':'Rechargeable'},[]],
  ['Observation Chair','field-accessories',89,'Portable observation chair with adjustable height for long sessions.',{'Weight':'5 lbs','Material':'Aluminum'},[]],
  ['Field Tripod for Binoculars','field-accessories',65,'Lightweight tripod for astronomy binoculars. Smooth pan and tilt.',{'Height':'48-65 inch','Weight':'3 lbs'},[]],
  ['Warm Observation Gloves','field-accessories',38,'Touchscreen-compatible thermal gloves for cold observation nights.',{'Material':'Thermal fleece','Touchscreen':'Yes'},[]],
  ['Thermal Observation Blanket','field-accessories',45,'Compact thermal blanket for cold stargazing. Reflective insulation.',{'Size':'60 x 80 inch','Material':'Mylar/fleece'},[]],
];
gear.forEach((p3) => { products.push(makeProduct({ title:p3[0],category:'stargazing-gear',subcategory:p3[1],price:p3[2],compareAtPrice:p3[8]||Math.round(p3[2]*1.25),description:p3[3],specifications:p3[4],materials:['Paper','Aluminum','Nylon'],variants:p3[5],tags:['stargazing','gear'],badge:p3[6],featured:p3[9]||false })); });

// === Category 4: Space Decor (20) ===
const decor = [
  ['Moon Lamp 3D Printed','moon-display',49,'Realistic 3D-printed moon lamp with adjustable brightness. USB rechargeable.',{'Diameter':'5.9 inch','Power':'USB rechargeable'},[],null,null,true],
  ['Lunar Surface Model','moon-display',89,'Detailed lunar surface model cast from NASA data. Hand-painted finish.',{'Diameter':'8 inch','Material':'Resin'},[]],
  ['Moon Phase Wall Art','moon-display',65,'Set of 8 moon phase prints with gold foil accents. Archival paper.',{'Set':'8 prints','Size':'8 x 10 inch each'},[]],
  ['Glowing Moon Sphere','moon-display',79,'Ambient moon sphere with warm glow. Remote-controlled brightness.',{'Diameter':'7 inch','Features':'Remote control'},[]],
  ['Levitating Moon Lamp','moon-display',129,'Magnetic levitating moon lamp. Floats and rotates above base.',{'Feature':'Magnetic levitation'},[]],
  ['Moon Night Light with Stand','moon-display',39,'Elegant moon night light with wooden stand. For bedroom or nursery.',{'Diameter':'4.7 inch','Material':'PLA/Wood'},[]],
  ['Constellation Canvas Print','star-charts',79,'Large-format constellation canvas print. Gallery-wrapped.',{'Size':'24 x 36 inch','Material':'Canvas'},[]],
  ['Personalized Star Map Framed','star-charts',89,'Custom star map for your special date and location. Framed.',{'Size':'18 x 24 inch','Frame':'Black wood'},[],'Custom',199],
  ['Solar System Poster Art','star-charts',45,'Solar system poster with detailed planet illustrations.',{'Size':'24 x 36 inch'},[]],
  ['Galaxy Triptych Wall Art','star-charts',119,'Three-panel galaxy wall art set. Stunning cosmic display.',{'Panels':'3','Size':'16 x 24 inch each'},[]],
  ['Nebula Print Collection','star-charts',69,'Set of 5 nebula prints featuring deep space imagery.',{'Set':'5 prints','Size':'12 x 16 inch each'},[]],
  ['Vintage Astronomy Chart','star-charts',55,'Reproduction of vintage 19th century astronomy chart.',{'Size':'18 x 24 inch','Style':'Vintage'},[]],
  ['Solar System Model Set','space-room-decor',99,'Educational solar system model with all planets. Motorized orbits.',{'Planets':'8','Feature':'Motorized'},[]],
  ['Crystal Planet Display','space-room-decor',75,'Set of crystal planet representations from natural stones.',{'Planets':'8','Material':'Natural crystals'},[]],
  ['Space Themed Throw Pillow Set','space-room-decor',45,'Set of 2 cosmic-themed throw pillows. Galaxy and constellation designs.',{'Set':'2','Size':'18 x 18 inch'},[]],
  ['Nebula Area Rug','space-room-decor',89,'Nebula-pattern area rug. Soft and durable.',{'Size':'5 x 7 ft','Material':'Polyester'},[]],
  ['Astronaut Desk Sculpture','space-room-decor',69,'Modern astronaut sculpture for desk or shelf. Silver finish.',{'Height':'8 inch','Material':'Resin'},[]],
  ['Galaxy Projector Light','space-room-decor',59,'LED galaxy projector transforms any room into a starry sky.',{'Coverage':'500 sq ft','Modes':'10'},[]],
  ['Planet Mobile Hanging Decor','space-room-decor',65,'Solar system mobile for ceiling display. Balanced and ready to hang.',{'Planets':'8','Span':'36 inch'},[]],
  ['Cosmic Wall Clock','space-room-decor',48,'Unique wall clock featuring cosmic design. Silent quartz movement.',{'Diameter':'12 inch','Movement':'Silent quartz'},[]],
];
decor.forEach((p4) => { products.push(makeProduct({ title:p4[0],category:'space-decor',subcategory:p4[1],price:p4[2],compareAtPrice:p4[7]||Math.round(p4[2]*1.2),description:p4[3],specifications:p4[4],materials:['Resin','Canvas','Metal'],variants:p4[5],tags:['decor','space'],badge:p4[6],featured:p4[8]||false })); });

// === Category 5: Storage & Organization (15) ===
const storage = [
  ['Telescope Hard Case','equipment-cases',149,'Professional hard case for telescope tubes. Customizable foam. Waterproof.',{'Material':'Aluminum','Rating':'IP67'},[]],
  ['Compact Travel Bag','equipment-cases',79,'Padded travel bag for telescope accessories. Backpack straps.',{'Dimensions':'16 x 12 x 8 inch','Straps':'Backpack'},[]],
  ['Eyepiece Hard Case Deluxe','equipment-cases',95,'Premium hard case with pull-out foam drawers. Holds 15 eyepieces.',{'Capacity':'15','Drawers':'3'},[]],
  ['Waterproof Gear Bag','equipment-cases',69,'Waterproof duffel bag for astronomy gear. Heavy-duty.',{'Capacity':'60L','Waterproof':'Yes'},[]],
  ['Telescope Tube Case','equipment-cases',120,'Padded case for telescope tubes. Adjustable dividers.',{'Length':'Up to 36 inch','Adjustable':'Yes'},[]],
  ['Accessory Backpack Pro','equipment-cases',85,'Professional backpack for astronomy accessories. 8 compartments.',{'Capacity':'35L','Compartments':'8'},[]],
  ['Astronomy Book Organizer','collection-storage',55,'Stylish organizer for astronomy books and field guides.',{'Capacity':'20 books','Finish':'Espresso'},[]],
  ['Poster Storage Tube','collection-storage',35,'Archival poster storage tube. Telescoping design.',{'Length':'Adjustable 24-40 inch','Material':'Aluminum'},[]],
  ['Journal Storage Box','collection-storage',42,'Acid-free storage box for observation journals.',{'Capacity':'10 journals','Acid-free':'Yes'},[]],
  ['Collection Display Cabinet','collection-storage',189,'Wall-mounted display cabinet for collectibles. Glass front.',{'Dimensions':'24 x 32 x 5 inch','Shelves':'3 adjustable'},[]],
  ['Photo Archive Box Set','collection-storage',38,'Set of 3 archival boxes for astrophotography prints.',{'Set':'3 boxes','Acid-free':'Yes'},[]],
  ['Document Storage Folder','collection-storage',25,'Acid-free folders for observation records and charts.',{'Quantity':'5','Material':'Archival board'},[]],
  ['Telescope Cover Large','equipment-cases',65,'Protective cover for large telescopes. Weather-resistant.',{'Material':'Polyester','Weather-resistant':'Yes'},[]],
  ['Multi-Purpose Gear Box','equipment-cases',55,'Versatile storage box with adjustable dividers for any gear.',{'Dimensions':'14 x 10 x 6 inch','Adjustable':'Yes'},[]],
  ['Collection Index Cards Set','collection-storage',20,'Index card set for cataloging observations and collections.',{'Quantity':'100 cards','Format':'Tabbed'},[]],
];
storage.forEach((p5) => { products.push(makeProduct({ title:p5[0],category:'storage-organization',subcategory:p5[1],price:p5[2],compareAtPrice:Math.round(p5[2]*1.25),description:p5[3],specifications:p5[4],materials:['Aluminum','Nylon','Wood'],variants:[],tags:['storage','organization'] })); });

// === Category 6: Kids Astronomy Education (12) ===
const kids = [
  ['Solar System Flash Cards','learning-tools',20,'Educational flash cards featuring all planets with fun facts. Ages 5+.',{'Cards':'50','Age':'5+'},[]],
  ['Constellation Learning Cards','learning-tools',22,'Interactive cards teaching constellation identification. With star maps.',{'Cards':'40','Age':'6+'},[]],
  ['Astronomy Activity Book','learning-tools',18,'Fun-filled activity book with puzzles, coloring, and experiments. Ages 7+.',{'Pages':'80','Age':'7+'},[]],
  ['Planet Identification Guide','learning-tools',25,'Kid-friendly guide to identifying planets in the night sky.',{'Pages':'60','Age':'8+'},[]],
  ['Space Quiz Card Game','learning-tools',28,'Educational card game testing astronomy knowledge. Family fun.',{'Cards':'100','Players':'2-6'},[]],
  ['Interactive Star Wheel','learning-tools',19,'Hands-on star wheel for kids to learn constellations. Adjustable.',{'Type':'Planisphere','Age':'8+'},[]],
  ['Educational Wall Poster Set','classroom-style',35,'Set of 5 large educational posters for classroom or bedroom.',{'Set':'5 posters','Size':'24 x 36 inch each'},[]],
  ['Classroom Astronomy Kit','classroom-style',89,'Complete kit for teachers. Includes materials for 30 students.',{'Students':'30','Includes':'Materials, guides'},[]],
  ['Solar System Chart Laminated','classroom-style',30,'Large laminated solar system chart. Durable for classroom use.',{'Size':'28 x 40 inch','Laminated':'Yes'},[]],
  ['Moon Phase Learning Chart','classroom-style',25,'Educational chart showing all moon phases with explanations.',{'Size':'24 x 36 inch','Material':'Laminated'},[]],
  ['Kids Observation Journal','learning-tools',16,'Simplified observation journal for young astronomers. Illustrated.',{'Pages':'60','Age':'6-12'},[]],
  ['Astronomy Sticker Book','learning-tools',14,'Educational sticker book with planets, stars, and spacecraft.',{'Stickers':'200+','Age':'5+'},[]],
];
kids.forEach((p6) => { products.push(makeProduct({ title:p6[0],category:'kids-education',subcategory:p6[1],price:p6[2],compareAtPrice:Math.round(p6[2]*1.3),description:p6[3],specifications:p6[4],materials:['Paper','Cardstock'],variants:[],tags:['kids','education'] })); });

// Write
const outDir = path.join(__dirname, '..', 'src', 'data');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'products.json'), JSON.stringify(products, null, 2));
console.log(`Generated ${products.length} products`);

// === VERIFICATION ===
const thumbMap = {};
products.forEach(x => { thumbMap[x.images[0]] = (thumbMap[x.images[0]]||0)+1; });
const uniqueThumbs = Object.keys(thumbMap).length;
const sharing = Object.entries(thumbMap).filter(([k,v]) => v > 1);
console.log('=== VERIFICATION ===');
console.log('Products:', products.length);
console.log('Unique thumbnails (images[0]):', uniqueThumbs);
console.log('Thumbnail reuse groups:', sharing.length);
console.log('Max reuse:', Math.max(...Object.values(thumbMap)) + 'x');
if (sharing.length > 0) {
  console.log('SHARING:');
  sharing.forEach(([img, slugs]) => console.log('  ' + slugs.length + 'x'));
}

// Check: every product has 3 unique images internally
let dupInternal = 0;
products.forEach(p => {
  if (new Set(p.images).size !== p.images.length) {
    console.log('DUP INTERNAL:', p.slug);
    dupInternal++;
  }
});
console.log('Internal duplicate images:', dupInternal);

const cats = {};
products.forEach(p => { cats[p.category] = (cats[p.category]||0)+1; });
console.log('Categories:', JSON.stringify(cats));
