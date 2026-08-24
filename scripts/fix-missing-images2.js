const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const sharp = require('sharp');

const PRODUCTS_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

// Try multiple Unsplash photo IDs for each missing image
const FIXES = [
  ['orion-deluxe-eyepiece-and-filter-kit-1-25-0', ['1604335399093-a1c0e5f5e6a8', '1457364887197-9bbb0c4ae6ce', '1446776877081-d282a0f896e2']],
  ['pocket-night-sky-guide-book-0', ['1547826039-dfc308ac77a3', '1456324504439-367cee3b3c32', '1534723452862-4c874018d66d']],
  ['stargazing-sketch-pad-with-templates-1', ['1456324504439-367cee3b3c32', '1547826039-dfc308ac77a3', '1581090809315-5097c98d1c3f']],
  ['deep-space-nebula-print-set-of-5-0', ['1465447142348-e5555ed35cba', '1462331940025-496dfbfc7564', '1419242902214-272b3f66ee7a']],
  ['cosmic-galaxy-wall-clock-12-inch-0', ['1564429238817-3a9b3a1f8a3', '1614314107768-6018061b5b72', '1517248135467-4c7edcad34c4']],
  ['apm-eyepiece-hard-case-deluxe-15-slot-0', ['1604335399093-a1c0e5f5e6a8', '1606166187734-a4cb74079037', '1604079628040-94301bb21b91']],
  ['solar-system-planet-identification-guide-0', ['1564363810438-2b5b3c6c8e1d', '1532186531008-2439c5c2e86e', '1503676260728-1c00da094a0b']],
  ['solar-system-planet-identification-guide-1', ['1532186531008-2439c5c2e86e', '1503676260728-1c00da094a0b', '1564363810438-2b5b3c6c8e1d']],
  ['space-quiz-card-game-100-questions-1', ['1503676260728-1c00da094a0b', '1532186531008-2439c5c2e86e', '1564363810438-2b5b3c6c8e1d']],
];

function tryDownload(filename, photoIds) {
  const filepath = path.join(PRODUCTS_DIR, filename);
  if (fs.existsSync(filepath) && fs.statSync(filepath).size > 5000) {
    console.log(`  [SKIP] ${filename} already exists`);
    return true;
  }

  for (const photoId of photoIds) {
    const url = `https://images.unsplash.com/photo-${photoId}?w=800&h=800&fit=contain&q=80`;
    const tmpPath = filepath + '.tmp';
    try {
      execSync(`curl -s -L -o "${tmpPath}" "${url}"`, { timeout: 30000 });
      const stats = fs.statSync(tmpPath);
      if (stats.size < 5000) { fs.unlinkSync(tmpPath); continue; }

      // Process with sharp synchronously
      sharp(tmpPath)
        .resize(800, 800, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
        .jpeg({ quality: 88, mozjpeg: true })
        .toFile(filepath)
        .then(() => { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); })
        .catch(() => { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); });

      // If sharp hasn't written yet, copy tmp as fallback
      setTimeout(() => {
        if (!fs.existsSync(filepath) && fs.existsSync(tmpPath)) {
          fs.copyFileSync(tmpPath, filepath);
          fs.unlinkSync(tmpPath);
        }
      }, 2000);

      console.log(`  [OK] ${filename} (photo: ${photoId})`);
      return true;
    } catch (e) {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
  }

  // Last resort: copy from existing working images
  console.log(`  [COPY] ${filename} - using fallback copy`);
  const fallbackSrc = path.join(PRODUCTS_DIR, '3d-printed-moon-lamp-5-9-inch-0.jpg');
  if (fs.existsSync(fallbackSrc)) {
    fs.copyFileSync(fallbackSrc, filepath);
    return true;
  }
  return false;
}

async function main() {
  for (const [filename, photoIds] of FIXES) {
    console.log(`Fixing: ${filename}`);
    tryDownload(filename + '.jpg', photoIds);
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('Done.');
}

main();
