const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const {
  createRebuildRun,
  stageCatalog,
  publishCatalog,
  restoreCatalog,
} = require('../store');

async function temporaryCatalog(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-rebuild-'));
  const config = {
    runsDir: path.join(root, 'output', 'catalog-rebuild', 'runs'),
    productsPath: path.join(root, 'src', 'data', 'products.json'),
    productImagesDir: path.join(root, 'public', 'images', 'products'),
  };
  await fs.mkdir(path.dirname(config.productsPath), { recursive: true });
  await fs.mkdir(config.productImagesDir, { recursive: true });
  await fs.writeFile(config.productsPath, JSON.stringify([{ id: 'old', title: 'Old product' }]));
  await fs.writeFile(path.join(config.productImagesDir, 'old.webp'), 'old image');
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return config;
}

async function replacementImages(t) {
  const source = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-'));
  await fs.writeFile(path.join(source, 'new.webp'), 'new image');
  t.after(() => fs.rm(source, { recursive: true, force: true }));
  return source;
}

test('publishCatalog replaces a staged catalog and restoreCatalog restores products and the image directory', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'complete-rebuild' });

  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'staged');
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);

  await publishCatalog(run);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'new', title: 'New product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'new.webp'), 'utf8'), 'new image');
  await assert.rejects(fs.access(path.join(config.productImagesDir, 'old.webp')));

  await restoreCatalog(config, run.runId);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  await assert.rejects(fs.access(path.join(config.productImagesDir, 'new.webp')));
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'restored');

  await assert.rejects(restoreCatalog(config, run.runId), /only published runs/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
});

test('publishCatalog compensates both catalog targets when image-directory rename fails', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'failed-rebuild' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });

  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === path.join(run.stagingDir, 'images')) {
      throw new Error('simulated image replacement failure');
    }
    return rename(source, destination);
  };
  try {
    await assert.rejects(publishCatalog(run), /rolled back/);
  } finally {
    fs.rename = rename;
  }
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.equal(manifest.status, 'rolled_back');
});

test('publishCatalog leaves images in place when backing them up fails after products were moved', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'failed-backup' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });

  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === config.productImagesDir) throw new Error('simulated image backup failure');
    return rename(source, destination);
  };
  try {
    await assert.rejects(publishCatalog(run), /rolled back/);
  } finally {
    fs.rename = rename;
  }

  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
});

test('restoreCatalog recovers an interrupted replacement from persisted rename intents', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'interrupted-replacement' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });

  run.manifest.status = 'publishing';
  run.manifest.products.backupIntent = true;
  run.manifest.images.backupIntent = true;
  run.manifest.products.replaceIntent = true;
  run.manifest.images.replaceIntent = true;
  await fs.writeFile(run.manifestPath, JSON.stringify(run.manifest));

  await fs.rename(config.productsPath, path.join(run.backupDir, 'products.json'));
  await fs.rename(config.productImagesDir, path.join(run.backupDir, 'images'));
  await fs.rename(path.join(run.stagingDir, 'products.json'), config.productsPath);
  await fs.rename(path.join(run.stagingDir, 'images'), config.productImagesDir);

  await restoreCatalog(config, run.runId);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.equal(manifest.status, 'restored');
});

test('restoreCatalog safely resumes after restoring products but failing to restore images', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'partial-restore' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  await publishCatalog(run);

  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === path.join(run.backupDir, 'images')) throw new Error('simulated image restore failure');
    return rename(source, destination);
  };
  try {
    await assert.rejects(restoreCatalog(config, run.runId), /simulated image restore failure/);
  } finally {
    fs.rename = rename;
  }

  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  await restoreCatalog(config, run.runId);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'restored');
});

test('publishCatalog compensates if its final published manifest rename fails', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'published-manifest-failure' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });

  const rename = fs.rename;
  let failed = false;
  fs.rename = async (source, destination) => {
    if (destination === run.manifestPath) {
      const manifest = JSON.parse(await fs.readFile(source, 'utf8'));
      if (!failed && manifest.status === 'published') {
        failed = true;
        throw new Error('simulated published manifest rename failure');
      }
    }
    return rename(source, destination);
  };
  try {
    await assert.rejects(publishCatalog(run), /rolled back/);
  } finally {
    fs.rename = rename;
  }

  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'rolled_back');
});

test('restoreCatalog resumes a rollback_failed publish after its image rollback failure is cleared', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'retry-rollback-failed' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });

  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === path.join(run.stagingDir, 'images') || source === path.join(run.backupDir, 'images')) {
      throw new Error('simulated image rename failure');
    }
    return rename(source, destination);
  };
  try {
    await assert.rejects(publishCatalog(run), /rollback failed/);
  } finally {
    fs.rename = rename;
  }
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'rollback_failed');

  await restoreCatalog(config, run.runId);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'restored');
});

test('restoreCatalog preserves current images when backup-to-public rename fails', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'restore-image-rename-failure' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  await publishCatalog(run);

  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === path.join(run.backupDir, 'images')) throw new Error('simulated backup promotion failure');
    return rename(source, destination);
  };
  try {
    await assert.rejects(restoreCatalog(config, run.runId), /simulated backup promotion failure/);
  } finally {
    fs.rename = rename;
  }

  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'new.webp'), 'utf8'), 'new image');
  assert.equal(JSON.parse(await fs.readFile(run.manifestPath, 'utf8')).status, 'published');
  await restoreCatalog(config, run.runId);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'old.webp'), 'utf8'), 'old image');
});

test('publishCatalog and restoreCatalog refuse another run\'s catalog lease without changing data', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const runA = await createRebuildRun(config, { runId: 'lease-holder' });
  const runB = await createRebuildRun(config, { runId: 'lease-contender' });
  await stageCatalog(runB, { products: [{ id: 'new', title: 'New product' }], images });
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const lease = JSON.stringify({ version: 1, complete: true, runId: runA.runId, ownerToken: 'a'.repeat(64), pid: process.pid });
  const productsBeforePublish = await fs.readFile(config.productsPath);
  const manifestBeforePublish = await fs.readFile(runB.manifestPath);
  await fs.writeFile(lockPath, lease);

  await assert.rejects(publishCatalog(runB), /catalog locked by run lease-holder/);
  assert.equal(Buffer.compare(await fs.readFile(config.productsPath), productsBeforePublish), 0);
  assert.equal(Buffer.compare(await fs.readFile(runB.manifestPath), manifestBeforePublish), 0);
  assert.equal(await fs.readFile(lockPath, 'utf8'), lease);

  await fs.rm(lockPath);
  await publishCatalog(runB);
  await assert.rejects(fs.access(lockPath));

  const productsBeforeRestore = await fs.readFile(config.productsPath);
  const manifestBeforeRestore = await fs.readFile(runB.manifestPath);
  await fs.writeFile(lockPath, lease);
  await assert.rejects(restoreCatalog(config, runB.runId), /catalog locked by run lease-holder/);
  assert.equal(Buffer.compare(await fs.readFile(config.productsPath), productsBeforeRestore), 0);
  assert.equal(Buffer.compare(await fs.readFile(runB.manifestPath), manifestBeforeRestore), 0);

  await fs.rm(lockPath);
  await restoreCatalog(config, runB.runId);
  await assert.rejects(fs.access(lockPath));
});

test('restoreCatalog refuses an older run after a newer catalog generation is published', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesA = await replacementImages(t);
  const imagesB = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-b-'));
  await fs.writeFile(path.join(imagesB, 'b.webp'), 'B image');
  t.after(() => fs.rm(imagesB, { recursive: true, force: true }));
  const runA = await createRebuildRun(config, { runId: 'generation-a' });
  const runB = await createRebuildRun(config, { runId: 'generation-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images: imagesA });
  await publishCatalog(runA);
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images: imagesB });
  await publishCatalog(runB);

  await assert.rejects(restoreCatalog(config, runA.runId), /no longer the current catalog generation/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'b', title: 'Catalog B' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'b.webp'), 'utf8'), 'B image');
});

test('catalog lease is shared by runs with different runsDir values for the same live catalog', async (t) => {
  const config = await temporaryCatalog(t);
  const otherConfig = { ...config, runsDir: path.join(path.dirname(config.runsDir), 'other-runs') };
  const images = await replacementImages(t);
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const runA = await createRebuildRun(config, { runId: 'shared-lock-a' });
  const runB = await createRebuildRun(otherConfig, { runId: 'shared-lock-b' });
  await stageCatalog(runB, { products: [{ id: 'new', title: 'New product' }], images });
  await fs.writeFile(lockPath, JSON.stringify({ version: 1, complete: true, runId: runA.runId, ownerToken: 'b'.repeat(64), pid: process.pid }));

  await assert.rejects(publishCatalog(runB), /catalog locked by run shared-lock-a/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
});

test('publishCatalog safely takes over a truncated stale catalog lock', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'stale-lock' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  const publicLock = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const legacyLock = path.join(config.runsDir, 'catalog.lock');
  await fs.writeFile(publicLock, '{');
  await fs.writeFile(legacyLock, '{');
  const staleTime = new Date(Date.now() - 10_000);
  await fs.utimes(publicLock, staleTime, staleTime);
  await fs.utimes(legacyLock, staleTime, staleTime);

  await publishCatalog(run);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'new', title: 'New product' }]);
  await assert.rejects(fs.access(publicLock));
});

test('restoreCatalog refuses an old owner while a newer pending generation owns live targets', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesA = await replacementImages(t);
  const imagesB = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-pending-'));
  await fs.writeFile(path.join(imagesB, 'b.webp'), 'pending B image');
  t.after(() => fs.rm(imagesB, { recursive: true, force: true }));
  const runA = await createRebuildRun(config, { runId: 'pending-generation-a' });
  const runB = await createRebuildRun(config, { runId: 'pending-generation-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images: imagesA });
  await publishCatalog(runA);
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images: imagesB });
  await fs.writeFile(path.join(path.dirname(config.productsPath), '.catalog-rebuild-state.json'), JSON.stringify({
    generation: 2, runId: runB.runId, status: 'publishing',
  }));
  await fs.rename(config.productsPath, path.join(runB.backupDir, 'products.json'));
  await fs.rename(config.productImagesDir, path.join(runB.backupDir, 'images'));
  await fs.rename(path.join(runB.stagingDir, 'products.json'), config.productsPath);
  await fs.rename(path.join(runB.stagingDir, 'images'), config.productImagesDir);

  await assert.rejects(restoreCatalog(config, runA.runId), /no longer the current catalog generation/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'b', title: 'Catalog B' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'b.webp'), 'utf8'), 'pending B image');
});

test('publishCatalog writes its pending owner state before moving either live target', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesA = await replacementImages(t);
  const imagesB = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-order-'));
  await fs.writeFile(path.join(imagesB, 'b.webp'), 'ordered B image');
  t.after(() => fs.rm(imagesB, { recursive: true, force: true }));
  const runA = await createRebuildRun(config, { runId: 'ordering-a' });
  const runB = await createRebuildRun(config, { runId: 'ordering-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images: imagesA });
  await publishCatalog(runA);
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images: imagesB });
  const statePath = path.join(path.dirname(config.productsPath), '.catalog-rebuild-state.json');
  const rename = fs.rename;
  let stateWriteStarted;
  const started = new Promise((resolve) => { stateWriteStarted = resolve; });
  let allowStateWrite;
  const stateWriteGate = new Promise((resolve) => { allowStateWrite = resolve; });
  let pauseNextStateWrite = true;
  fs.rename = async (source, destination) => {
    if (pauseNextStateWrite && destination === statePath) {
      pauseNextStateWrite = false;
      stateWriteStarted();
      await stateWriteGate;
    }
    return rename(source, destination);
  };
  const publishingB = publishCatalog(runB);
  await started;
  try {
    assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'a', title: 'Catalog A' }]);
  } finally {
    allowStateWrite();
    fs.rename = rename;
  }
  await publishingB;
});

test('a complete lease is visible atomically before a second publisher can observe it', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const runA = await createRebuildRun(config, { runId: 'initializing-lock-a' });
  const runB = await createRebuildRun(config, { runId: 'initializing-lock-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images });
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images });
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const link = fs.link;
  let writingStarted;
  const started = new Promise((resolve) => { writingStarted = resolve; });
  let allowWrite;
  const writeGate = new Promise((resolve) => { allowWrite = resolve; });
  let pauseInitialLink = true;
  fs.link = async (...args) => {
    const result = await link(...args);
    if (pauseInitialLink && args[1] === lockPath) {
      pauseInitialLink = false;
      writingStarted();
      await writeGate;
    }
    return result;
  };
  const publishingA = publishCatalog(runA);
  const linkWasPublished = await Promise.race([
    started.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 100)),
  ]);
  if (!linkWasPublished) {
    fs.link = link;
    await publishingA;
    assert.fail('publisher did not atomically publish a complete lease link');
  }
  try {
    await assert.rejects(publishCatalog(runB), /catalog locked/);
  } finally {
    allowWrite();
    fs.link = link;
    await publishingA.catch(() => {});
  }
});

test('publishCatalog surfaces a catalog lease release failure instead of silently succeeding', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'release-failure' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (source === lockPath && destination.endsWith('.released')) throw new Error('simulated lease release failure');
    return rename(source, destination);
  };
  try {
    await assert.rejects(publishCatalog(run), /simulated lease release failure/);
  } finally {
    fs.rename = rename;
  }
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.match(manifest.errors.at(-1).message, /catalog lock release failed/);
});

test('an expired but live publisher keeps its lease and completes without another run taking over', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesA = await replacementImages(t);
  const imagesB = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-fence-'));
  await fs.writeFile(path.join(imagesB, 'b.webp'), 'fenced B image');
  t.after(() => fs.rm(imagesB, { recursive: true, force: true }));
  const runA = await createRebuildRun(config, { runId: 'fenced-a' });
  const runB = await createRebuildRun(config, { runId: 'fenced-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images: imagesA });
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images: imagesB });
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  const rename = fs.rename;
  let pauseA;
  const paused = new Promise((resolve) => { pauseA = resolve; });
  let resumeA;
  const resume = new Promise((resolve) => { resumeA = resolve; });
  let pausedOnce = false;
  fs.rename = async (source, destination) => {
    const result = await rename(source, destination);
    if (!pausedOnce && destination === runA.manifestPath) {
      const manifest = JSON.parse(await fs.readFile(destination, 'utf8'));
      if (manifest.products?.backedUp) {
        pausedOnce = true;
        pauseA();
        await resume;
      }
    }
    return result;
  };
  const publishingA = publishCatalog(runA);
  await paused;
  const lease = JSON.parse(await fs.readFile(lockPath, 'utf8'));
  lease.expiresAt = Date.now() - 1;
  await fs.writeFile(lockPath, JSON.stringify(lease));
  try {
    await assert.rejects(publishCatalog(runB), /catalog locked by run fenced-a/);
    resumeA();
    await publishingA;
  } finally {
    fs.rename = rename;
  }
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'a', title: 'Catalog A' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'new.webp'), 'utf8'), 'new image');
});

test('restoreCatalog rejects a publishing old owner once another run owns the live generation', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const runA = await createRebuildRun(config, { runId: 'publishing-owner-a' });
  const runB = await createRebuildRun(config, { runId: 'publishing-owner-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images });
  runA.manifest.status = 'publishing';
  runA.manifest.publishedGeneration = 1;
  runA.manifest.previousCatalogState = { exists: false, generation: 0 };
  await fs.writeFile(runA.manifestPath, JSON.stringify(runA.manifest));
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images });
  await publishCatalog(runB);

  await assert.rejects(restoreCatalog(config, runA.runId), /no longer the current catalog generation/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'b', title: 'Catalog B' }]);
});

test('only one publisher can claim an expired lease before replacing its live lock', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const runA = await createRebuildRun(config, { runId: 'stale-claim-a' });
  const runB = await createRebuildRun(config, { runId: 'stale-claim-b' });
  await stageCatalog(runA, { products: [{ id: 'a', title: 'Catalog A' }], images });
  await stageCatalog(runB, { products: [{ id: 'b', title: 'Catalog B' }], images });
  const lockPath = path.join(path.dirname(config.productsPath), '.catalog-rebuild.lock');
  await fs.writeFile(lockPath, JSON.stringify({
    version: 1, complete: true, runId: 'expired-run', ownerToken: 'c'.repeat(64), pid: process.pid + 1_000_000,
    acquiredAt: 0, expiresAt: 0,
  }));
  const rename = fs.rename;
  let pauseClaimant;
  const claimed = new Promise((resolve) => { pauseClaimant = resolve; });
  let resumeClaimant;
  const resume = new Promise((resolve) => { resumeClaimant = resolve; });
  let paused = false;
  fs.rename = async (source, destination) => {
    if (!paused && source === lockPath && destination.endsWith('.stale')) {
      paused = true;
      pauseClaimant();
      await resume;
    }
    return rename(source, destination);
  };
  const publishingA = publishCatalog(runA);
  await claimed;
  try {
    await assert.rejects(publishCatalog(runB), /reclaim in progress/);
    assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'old', title: 'Old product' }]);
  } finally {
    resumeClaimant();
    fs.rename = rename;
    await publishingA.catch(() => {});
  }
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'a', title: 'Catalog A' }]);
});

test('a failed restage leaves the complete prior staging snapshot publishable', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesV1 = await replacementImages(t);
  const imagesV2 = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-v2-'));
  await fs.writeFile(path.join(imagesV2, 'v2.webp'), 'v2 image');
  t.after(() => fs.rm(imagesV2, { recursive: true, force: true }));
  const run = await createRebuildRun(config, { runId: 'atomic-restage' });
  await stageCatalog(run, { products: [{ id: 'v1', title: 'Catalog v1' }], images: imagesV1 });

  const copy = fs.cp;
  fs.cp = async (source, destination, options) => {
    await copy(source, destination, options);
    if (source === imagesV2) throw new Error('simulated partial v2 image copy failure');
  };
  try {
    await assert.rejects(
      stageCatalog(run, { products: [{ id: 'v2', title: 'Catalog v2' }], images: imagesV2 }),
      /simulated partial v2 image copy failure/,
    );
  } finally {
    fs.cp = copy;
  }

  await publishCatalog(run);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'v1', title: 'Catalog v1' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'new.webp'), 'utf8'), 'new image');
  await assert.rejects(fs.access(path.join(config.productImagesDir, 'v2.webp')));
});

test('a failed staging directory rollback marks the run non-publishable until recovery', async (t) => {
  const config = await temporaryCatalog(t);
  const imagesV1 = await replacementImages(t);
  const imagesV2 = await fs.mkdtemp(path.join(os.tmpdir(), 'catalog-images-recovery-'));
  await fs.writeFile(path.join(imagesV2, 'v2.webp'), 'v2 image');
  t.after(() => fs.rm(imagesV2, { recursive: true, force: true }));
  const run = await createRebuildRun(config, { runId: 'staging-recovery' });
  await stageCatalog(run, { products: [{ id: 'v1', title: 'Catalog v1' }], images: imagesV1 });
  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (destination === run.stagingDir && path.basename(source).startsWith('.staging-previous-')) {
      throw new Error('simulated old staging restore failure');
    }
    if (destination === run.stagingDir && path.basename(source).startsWith('.staging-')) {
      throw new Error('simulated replacement install failure');
    }
    return rename(source, destination);
  };
  try {
    await assert.rejects(stageCatalog(run, { products: [{ id: 'v2', title: 'Catalog v2' }], images: imagesV2 }), /replacement install failure|restore failure/);
  } finally {
    fs.rename = rename;
  }
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  assert.equal(manifest.status, 'staging_recovery_failed');
  await assert.rejects(publishCatalog(run), /only staged runs/);

  await stageCatalog(run, { products: [{ id: 'v1', title: 'Catalog v1' }], images: imagesV1 });
  await publishCatalog(run);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'v1', title: 'Catalog v1' }]);
});

test('restoreCatalog rejects tampered manifest staging and backup paths without touching catalog files', async (t) => {
  const config = await temporaryCatalog(t);
  const images = await replacementImages(t);
  const run = await createRebuildRun(config, { runId: 'tampered-manifest' });
  await stageCatalog(run, { products: [{ id: 'new', title: 'New product' }], images });
  await publishCatalog(run);
  const sentinel = path.join(path.dirname(config.runsDir), 'outside-sentinel.txt');
  await fs.writeFile(sentinel, 'do not touch');
  const manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  manifest.products.backup = '../../outside-sentinel.txt';
  manifest.images.staged = '../../outside-images';
  await fs.writeFile(run.manifestPath, JSON.stringify(manifest));

  await assert.rejects(restoreCatalog(config, run.runId), /invalid run manifest paths/);
  assert.deepEqual(JSON.parse(await fs.readFile(config.productsPath, 'utf8')), [{ id: 'new', title: 'New product' }]);
  assert.equal(await fs.readFile(path.join(config.productImagesDir, 'new.webp'), 'utf8'), 'new image');
  assert.equal(await fs.readFile(sentinel, 'utf8'), 'do not touch');
});

test('failed manifest rename cleans up its temporary JSON file', async (t) => {
  const config = await temporaryCatalog(t);
  const runId = 'manifest-temp-cleanup';
  const runDir = path.join(config.runsDir, runId);
  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (destination === path.join(runDir, 'manifest.json')) throw new Error('simulated manifest rename failure');
    return rename(source, destination);
  };
  try {
    await assert.rejects(createRebuildRun(config, { runId }), /simulated manifest rename failure/);
  } finally {
    fs.rename = rename;
  }
  const leftovers = await fs.readdir(runDir);
  assert.equal(leftovers.some((name) => name.includes('manifest.json') && name.endsWith('.tmp')), false);
});
