const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const {
  applyCandidate,
  createRun,
  publishRun,
  restoreRun,
  stageProductUpdate,
} = require('../store');

const candidate = {
  platform: 'ebay',
  sourceId: '123',
  sourceUrl: 'https://www.ebay.com/itm/123',
  capturedAt: '2026-07-31T00:00:00.000Z',
  sourceMethod: 'public-page',
  title: 'New Case',
  sku: 'ABC',
  price: 39.99,
  currency: 'USD',
  availability: 'in_stock',
  specifications: { Capacity: '4 eyepieces' },
  materials: ['Nylon'],
  variants: [{ name: 'Color', options: ['Black'] }],
};

test('applyCandidate preserves site-owned fields and copies the exact source snapshot', () => {
  const product = {
    id: 'prod_1', slug: 'eyepiece-case', category: 'accessories',
    title: 'Old', description: 'Editorial copy', shortDescription: 'Short editorial copy',
    rating: 4.8, tags: ['staff-pick'], badge: 'Popular', featured: true, images: [],
  };

  const updated = applyCandidate(product, candidate, [
    '/images/products/eyepiece-case-0.webp',
    '/images/products/eyepiece-case-1.webp',
  ]);

  assert.equal(updated.id, 'prod_1');
  assert.equal(updated.slug, 'eyepiece-case');
  assert.equal(updated.category, 'accessories');
  assert.equal(updated.description, 'Editorial copy');
  assert.equal(updated.shortDescription, 'Short editorial copy');
  assert.equal(updated.rating, 4.8);
  assert.deepEqual(updated.tags, ['staff-pick']);
  assert.equal(updated.badge, 'Popular');
  assert.equal(updated.featured, true);
  assert.equal(updated.title, 'New Case');
  assert.equal(updated.sku, 'ABC');
  assert.equal(updated.inventoryStatus, 'in_stock');
  assert.deepEqual(updated.sourceSnapshot, {
    platform: 'ebay', sourceId: '123', sourceUrl: 'https://www.ebay.com/itm/123',
    capturedAt: '2026-07-31T00:00:00.000Z', currency: 'USD', price: 39.99,
    availability: 'in_stock', sourceMethod: 'public-page',
  });
  assert.deepEqual(updated.images, [
    '/images/products/eyepiece-case-0.webp',
    '/images/products/eyepiece-case-1.webp',
  ]);
});

async function temporaryProject(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-store-'));
  const config = {
    runsDir: path.join(root, 'output', 'product-sourcing', 'runs'),
    productsPath: path.join(root, 'src', 'data', 'products.json'),
    productImagesDir: path.join(root, 'public', 'images', 'products'),
  };
  await fs.mkdir(path.dirname(config.productsPath), { recursive: true });
  await fs.mkdir(config.productImagesDir, { recursive: true });
  await fs.writeFile(config.productsPath, JSON.stringify([{ id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'] }], null, 2));
  await fs.writeFile(path.join(config.productImagesDir, 'old.jpg'), 'old image');
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return config;
}

test('publishRun records a manifest before publishing staged products and restoreRun restores backups', async (t) => {
  const config = await temporaryProject(t);
  const run = await createRun(config, { runId: 'run-20260731' });
  const stagedImage = path.join(run.stagingDir, 'eyepiece-case-0.webp');
  await fs.writeFile(stagedImage, 'new image');
  const updatedProduct = applyCandidate({
    id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'],
  }, candidate, ['/images/products/eyepiece-case-0.webp']);

  await stageProductUpdate(run, {
    product: updatedProduct,
    stagedImages: [{ source: stagedImage, destination: '/images/products/eyepiece-case-0.webp' }],
  });
  const manifestBeforePublish = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.equal(manifestBeforePublish.status, 'staged');
  assert.equal(manifestBeforePublish.entries.length, 1);

  await publishRun(run);
  const published = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(published[0].title, 'New Case');
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'eyepiece-case-0.webp'), 'utf8'), 'new image');

  await restoreRun(config, run.runId);
  const restored = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(restored[0].title, 'Old');
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.jpg'), 'utf8'), 'old image');
  await assert.rejects(fs.access(path.join(config.productImagesDir, 'eyepiece-case-0.webp')));
});

test('restoreRun rejects a run ID containing path separators', async (t) => {
  const config = await temporaryProject(t);
  await assert.rejects(restoreRun(config, '../other-run'), /path separators/);
  await assert.rejects(restoreRun(config, 'run\\other'), /path separators/);
});
