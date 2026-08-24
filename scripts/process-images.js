const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const PRODUCTS_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

async function main() {
  const files = fs.readdirSync(PRODUCTS_DIR).filter(f => f.endsWith('.jpg'));
  console.log(`Processing ${files.length} images...`);

  for (const file of files) {
    const filepath = path.join(PRODUCTS_DIR, file);
    const tmpPath = path.join(PRODUCTS_DIR, 'tmp_' + file);

    try {
      const stats = fs.statSync(filepath);
      if (stats.size < 5000) {
        console.log(`[SKIP] ${file} too small (${stats.size} bytes)`);
        continue;
      }

      await sharp(filepath)
        .resize(800, 800, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        })
        .jpeg({ quality: 88, mozjpeg: true })
        .toFile(tmpPath);

      fs.unlinkSync(filepath);
      fs.renameSync(tmpPath, filepath);
      console.log(`[OK] ${file}`);
    } catch (e) {
      console.error(`[ERR] ${file}: ${e.message}`);
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
  }

  console.log('Done.');
}

main();
