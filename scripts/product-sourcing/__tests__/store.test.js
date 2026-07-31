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
const { runDiscover } = require('../index');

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

test('runDiscover dry run keeps the products JSON byte-identical and records a review decision', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-discover-dry-run-'));
  const productsPath = path.join(root, 'src', 'data', 'products.json');
  const outputDir = path.join(root, 'output', 'product-sourcing');
  const productsJson = '[\n  {\n    "id": "product-1",\n    "slug": "eyepiece-case",\n    "title": "Eyepiece Case",\n    "category": "Telescope Accessories",\n    "specifications": {},\n    "variants": [],\n    "tags": [],\n    "images": []\n  }\n]\n';
  await fs.mkdir(path.dirname(productsPath), { recursive: true });
  await fs.writeFile(productsPath, productsJson);
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const before = await fs.readFile(productsPath);
  const fixtureAdapter = {
    platform: 'fixture',
    async search() {
      return [{
        platform: 'fixture',
        sourceId: 'candidate-1',
        sourceUrl: 'https://example.test/candidate-1',
        title: 'Eyepiece Case',
        category: 'Telescope Accessories',
        specifications: {},
        variants: [],
        images: [],
      }];
    },
  };

  const result = await runDiscover({
    productsPath,
    outputDir,
    adapters: [fixtureAdapter],
    config: { publishThreshold: 85, reviewThreshold: 0, minimumDistinctImages: 2 },
    runId: 'fixture-dry-run',
  });

  assert.equal(Buffer.compare(await fs.readFile(productsPath), before), 0);
  assert.ok(result.entries.length > 0);
  assert.ok(result.entries.every((entry) => entry.decision === 'review'));
});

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

test('restoreRun refuses a fresh run and leaves public products untouched', async (t) => {
  const config = await temporaryProject(t);
  const run = await createRun(config, { runId: 'fresh-run' });

  await assert.rejects(restoreRun(config, run.runId), /published or completed/);
  const products = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(products[0].title, 'Old');
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.jpg'), 'utf8'), 'old image');
});

test('publishRun compensates after an image rename failure and keeps the run rollback-safe', async (t) => {
  const config = await temporaryProject(t);
  const run = await createRun(config, { runId: 'failed-publish' });
  const stagedImage = path.join(run.stagingDir, 'will-fail.webp');
  const blockedDestination = path.join(config.productImagesDir, 'will-fail.webp');
  await fs.writeFile(stagedImage, 'new image');
  await fs.mkdir(blockedDestination);
  const updatedProduct = applyCandidate({
    id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'],
  }, candidate, ['/images/products/will-fail.webp']);
  await stageProductUpdate(run, {
    product: updatedProduct,
    stagedImages: [{ source: stagedImage, destination: '/images/products/will-fail.webp' }],
  });

  await assert.rejects(publishRun(run), /publish failed/);
  const products = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(products[0].title, 'Old');
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.jpg'), 'utf8'), 'old image');
  assert.equal((await fs.stat(blockedDestination)).isDirectory(), true);
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.equal(manifest.status, 'rolled_back');
});

test('stageProductUpdate accumulates multiple product changes in one staged products file', async (t) => {
  const config = await temporaryProject(t);
  const products = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  products.push({ id: 'prod_2', slug: 'filter-case', title: 'Filter Case', images: [] });
  await fs.writeFile(config.productsPath, JSON.stringify(products, null, 2));
  const run = await createRun(config, { runId: 'cumulative-stage' });

  await stageProductUpdate(run, {
    product: applyCandidate(products[0], candidate, ['/images/products/first.webp']),
  });
  await stageProductUpdate(run, {
    product: applyCandidate(products[1], { ...candidate, title: 'New Filter Case', sourceId: '456' }, ['/images/products/second.webp']),
  });

  const stagedProducts = JSON.parse(await fs.readFile(path.join(run.stagingDir, 'products.json'), 'utf8'));
  assert.equal(stagedProducts[0].title, 'New Case');
  assert.equal(stagedProducts[1].title, 'New Filter Case');
  assert.equal(run.manifest.entries.length, 2);
});

test('restoreRun resumes an interrupted publishing run without making a failed restore irrevocable', async (t) => {
  const config = await temporaryProject(t);
  const run = await createRun(config, { runId: 'interrupted-publish' });
  const updatedProduct = applyCandidate({
    id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'],
  }, candidate, []);
  await stageProductUpdate(run, { product: updatedProduct });
  run.manifest.status = 'publishing';
  await fs.writeFile(run.manifestPath, JSON.stringify(run.manifest));

  await fs.rm(config.productsPath);
  await fs.mkdir(config.productsPath);
  await assert.rejects(restoreRun(config, run.runId));
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'publishing');
  await assert.rejects(fs.access(path.join(config.runsDir, 'catalog.lock')));

  await fs.rm(config.productsPath, { recursive: true });
  await fs.writeFile(config.productsPath, JSON.stringify([{ id: 'prod_1', title: 'Partial state' }]));
  await restoreRun(config, run.runId);
  await restoreRun(config, run.runId);
  const restored = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(restored[0].title, 'Old');
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'restored');
});

test('catalog lock and fingerprint prevent run B from clobbering run A', async (t) => {
  const config = await temporaryProject(t);
  const runA = await createRun(config, { runId: 'run-a' });
  const runB = await createRun(config, { runId: 'run-b' });
  const oldProduct = { id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'] };
  await stageProductUpdate(runA, { product: applyCandidate(oldProduct, candidate, []) });
  await stageProductUpdate(runB, { product: applyCandidate(oldProduct, { ...candidate, title: 'Run B' }, []) });
  await publishRun(runA);
  await assert.rejects(publishRun(runB), /catalog changed since staging/);
  const products = JSON.parse(await fs.readFile(config.productsPath, 'utf8'));
  assert.equal(products[0].title, 'New Case');
});

test('concurrent publish calls for the same run cannot re-enter its catalog lock', async (t) => {
  const config = await temporaryProject(t);
  const run = await createRun(config, { runId: 'same-run-lock' });
  const oldProduct = { id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: ['/images/products/old.jpg'] };
  await stageProductUpdate(run, { product: applyCandidate(oldProduct, candidate, []) });

  const results = await Promise.allSettled([publishRun(run), publishRun(run)]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter((result) => result.status === 'rejected').length, 1);
  assert.match(results.find((result) => result.status === 'rejected').reason.message, /catalog is locked/);
});

test('createRun rejects a symlinked runs directory that escapes the configured project', async (t) => {
  const config = await temporaryProject(t);
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'product-store-outside-'));
  await fs.rm(config.runsDir, { recursive: true, force: true });
  await fs.mkdir(path.dirname(config.runsDir), { recursive: true });
  await fs.symlink(outside, config.runsDir, 'junction');
  t.after(() => fs.rm(outside, { recursive: true, force: true }));

  await assert.rejects(createRun(config, { runId: 'escaped-run' }), /symbolic link|junction/);
  await assert.rejects(fs.access(path.join(outside, 'escaped-run')));
});
