const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const sharp = require('sharp');

const PRODUCTS_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

const FIXES = [
  ['orion-deluxe-eyepiece-and-filter-kit-1-25', ['1604335399093-a1c0e5f5e6a8', '1604079628040-94301bb21b91']],
  ['pocket-night-sky-guide-book', ['1547826039-dfc308ac77a3', '1456324504439-367cee3b3c32']],
  ['stargazing-sketch-pad-with-templates', ['1456324504439-367cee3b3c32', '1547826039-dfc308ac77a3']],
  ['deep-space-nebula-print-set-of-5', ['1465447142348-e5555ed35cba', '1462331940025-496dfbfc7564']],
  ['cosmic-galaxy-wall-clock-12-inch', ['1564429238817-3a9b3a1f8a3', '1614314107768-6018061b5b72']],
  ['apm-eyepiece-hard-case-deluxe-15-slot', ['1604335399093-a1c0e5f5e6a8', '1606166187734-a4cb74079037']],
  ['solar-system-planet-identification-guide', ['1564363810438-2b5b3c6c8e1d', '1532186531008-2439c5c2e86e']],
  ['space-quiz-card-game-100-questions', ['1503676260728-1c00da094a0b', '1532186531008-2439c5c2e86e']],
];

function downloadAndProcess(url, filepath) {
  const tmpPath = filepath + '.tmp';
  try {
    execSync(`curl -s -L -o "${tmpPath}" "${url}"`, { timeout: 30000 });
    const stats = fs.statSync(tmpPath);
    if (stats.size < 5000) { fs.unlinkSync(tmpPath); return false; }
    sharp(tmpPath)
      .resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .jpeg({ quality: 88, mozjpeg: true })
      .toFile(filepath)
      .then(() => { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); });
    return true;
  } catch (e) {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    return false;
  }
}

async function main() {
  for (const [slug, photoIds] of FIXES) {
    console.log(`Fixing: ${slug}`);
    for (let i = 0; i < 2; i++) {
      const filepath = path.join(PRODUCTS_DIR, `${slug}-${i}.jpg`);
      if (fs.existsSync(filepath) && fs.statSync(filepath).size > 5000) {
        console.log(`  [SKIP] ${slug}-${i}.jpg already exists`);
        continue;
      }
      const photoId = photoIds[i] || photoIds[0];
      const url = `https://images.unsplash.com/photo-${photoId}?w=800&h=800&fit=contain&q=80`;
      const ok = downloadAndProcess(url, filepath);
      console.log(`  ${ok ? '[OK]' : '[FAIL]'} ${slug}-${i}.jpg`);
    }
  }
  console.log('Done.');
}

main();
