const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

function copySnapshot(candidate) {
  return {
    platform: candidate.platform,
    sourceId: candidate.sourceId,
    sourceUrl: candidate.sourceUrl,
    capturedAt: candidate.capturedAt,
    currency: candidate.currency,
    price: candidate.price,
    availability: candidate.availability,
    sourceMethod: candidate.sourceMethod,
  };
}

/**
 * Copies marketplace-owned fields to a site product without changing editorial
 * product identity or merchandising fields.
 */
function applyCandidate(product, candidate, images) {
  if (!product || !candidate) throw new TypeError('product and candidate are required');
  return {
    ...product,
    title: candidate.title,
    sku: candidate.sku,
    price: candidate.price,
    specifications: candidate.specifications,
    materials: candidate.materials,
    variants: candidate.variants,
    inventoryStatus: candidate.availability,
    sourceSnapshot: copySnapshot(candidate),
    images: [...(images || [])],
  };
}

function assertSafeRunId(runId) {
  if (typeof runId !== 'string' || !runId || runId.includes('/') || runId.includes('\\') || runId === '.' || runId === '..') {
    throw new RangeError('run ID must not contain path separators');
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(runId)) {
    throw new TypeError('run ID contains unsupported characters');
  }
}

function uniqueRunId() {
  return `run-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(4).toString('hex')}`;
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function safeImageName(value) {
  const candidate = String(value || '').replace(/\\/g, '/');
  const name = candidate.startsWith('/images/products/')
    ? candidate.slice('/images/products/'.length)
    : path.basename(candidate);
  if (!name || name !== path.basename(name) || name === '.' || name === '..') {
    throw new RangeError('image path must name a file in public/images/products');
  }
  return name;
}

async function atomicWriteJson(destination, value) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = path.join(path.dirname(destination), `.${path.basename(destination)}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await fs.rename(temporary, destination);
}

async function fileExists(location) {
  try {
    const stat = await fs.stat(location);
    return stat.isFile();
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function runPaths(config, runId) {
  assertSafeRunId(runId);
  if (!config?.runsDir || !config?.productsPath || !config?.productImagesDir) {
    throw new TypeError('config must include runsDir, productsPath, and productImagesDir');
  }
  const runsDir = path.resolve(config.runsDir);
  const runDir = path.resolve(runsDir, runId);
  if (!isInside(runsDir, runDir)) throw new RangeError('run directory must be inside runsDir');
  return {
    config,
    runId,
    runDir,
    stagingDir: path.join(runDir, 'staging'),
    backupDir: path.join(runDir, 'backup'),
    manifestPath: path.join(runDir, 'manifest.json'),
  };
}

async function writeManifest(run) {
  await atomicWriteJson(run.manifestPath, run.manifest);
}

/** Creates an isolated run directory and its immutable initial manifest. */
async function createRun(config, options = {}) {
  const runId = options.runId || uniqueRunId();
  const run = runPaths(config, runId);
  await fs.mkdir(run.stagingDir, { recursive: true });
  await fs.mkdir(run.backupDir, { recursive: true });
  if (await fileExists(run.manifestPath)) throw new Error(`run already exists: ${runId}`);
  run.manifest = {
    version: 1,
    runId,
    createdAt: options.createdAt || new Date().toISOString(),
    status: 'created',
    entries: [],
    errors: [],
    products: { backup: 'products.json', existed: false, staged: 'products.json' },
    images: [],
  };
  await writeManifest(run);
  return run;
}

async function copyBackup(source, destination) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  if (await fileExists(source)) {
    await fs.copyFile(source, destination);
    return true;
  }
  return false;
}

async function readProducts(productsPath) {
  const contents = await fs.readFile(productsPath, 'utf8');
  const products = JSON.parse(contents);
  if (!Array.isArray(products)) throw new TypeError('products.json must contain an array');
  return products;
}

function replaceProduct(products, product) {
  const index = products.findIndex((item) => item?.id === product.id || item?.slug === product.slug);
  if (index < 0) throw new RangeError(`product is not present in products.json: ${product.id || product.slug}`);
  const next = [...products];
  next[index] = product;
  return { products: next, previous: products[index] };
}

function stagedImageInput(image) {
  if (typeof image === 'string') return { source: image, destination: image };
  if (!image || typeof image !== 'object') throw new TypeError('staged image must be a file path or object');
  return {
    source: image.source || image.stagedPath || image.path,
    destination: image.destination || image.publicPath || image.target,
  };
}

async function stageImages(run, images) {
  const staged = [];
  for (const rawImage of images || []) {
    const { source, destination } = stagedImageInput(rawImage);
    if (!source || !destination) throw new TypeError('staged image requires source and destination');
    const name = safeImageName(destination);
    const sourcePath = path.resolve(source);
    if (!(await fileExists(sourcePath))) throw new Error(`staged image does not exist: ${source}`);
    const stagedRelative = path.join('images', name);
    const stagedPath = path.join(run.stagingDir, stagedRelative);
    await fs.mkdir(path.dirname(stagedPath), { recursive: true });
    if (sourcePath !== stagedPath) await fs.copyFile(sourcePath, stagedPath);
    staged.push({ name, staged: stagedRelative });
  }
  return staged;
}

function productImageNames(product) {
  return (product?.images || []).map(safeImageName);
}

/**
 * Backs up the current public records and writes all replacements into staging.
 * This does not alter products.json or public images.
 */
async function stageProductUpdate(run, update) {
  if (!run?.manifest || !update) throw new TypeError('a created run and update are required');
  if (run.manifest.status !== 'created' && run.manifest.status !== 'staged') {
    throw new Error(`cannot stage a run with status ${run.manifest.status}`);
  }

  const publicProducts = await readProducts(run.config.productsPath);
  const stagedProductsPath = path.join(run.stagingDir, run.manifest.products.staged);
  const currentProducts = run.manifest.status === 'staged' && await fileExists(stagedProductsPath)
    ? await readProducts(stagedProductsPath)
    : publicProducts;
  let products = update.products;
  let previousProducts = publicProducts;
  if (products !== undefined) {
    if (!Array.isArray(products)) throw new TypeError('update.products must be an array');
  } else if (update.product) {
    const replacement = replaceProduct(currentProducts, update.product);
    products = replacement.products;
    const publicProduct = publicProducts.find((item) => item?.id === update.product.id || item?.slug === update.product.slug);
    previousProducts = [publicProduct || replacement.previous];
  } else {
    throw new TypeError('update must include product or products');
  }

  if (!run.manifest.products.existed) {
    run.manifest.products.existed = await copyBackup(
      run.config.productsPath,
      path.join(run.backupDir, run.manifest.products.backup),
    );
  }

  const stagedImages = await stageImages(run, update.stagedImages || update.images);
  const oldImageNames = previousProducts.flatMap(productImageNames);
  const imageNames = new Set([...oldImageNames, ...stagedImages.map(({ name }) => name)]);
  for (const name of imageNames) {
    if (run.manifest.images.some((image) => image.name === name)) continue;
    const existed = await copyBackup(
      path.join(run.config.productImagesDir, name),
      path.join(run.backupDir, 'images', name),
    );
    run.manifest.images.push({ name, backup: path.join('images', name), existed });
  }

  await atomicWriteJson(path.join(run.stagingDir, run.manifest.products.staged), products);
  for (const staged of stagedImages) {
    const existing = run.manifest.images.find((image) => image.name === staged.name);
    existing.staged = staged.staged;
  }
  run.manifest.entries.push({
    id: update.product?.id,
    slug: update.product?.slug,
    stagedImages: stagedImages.map(({ name }) => name),
  });
  run.manifest.status = 'staged';
  await writeManifest(run);
  return run;
}

async function renameIntoPlace(source, destination) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.rename(source, destination);
}

async function validateBackups(run, manifest) {
  if (!manifest.products?.existed || manifest.products.backup !== 'products.json' || manifest.products.staged !== 'products.json') {
    throw new Error('run manifest does not contain a valid products backup');
  }
  if (!(await fileExists(path.join(run.backupDir, 'products.json')))) {
    throw new Error('run products backup does not exist');
  }
  for (const image of manifest.images || []) {
    const name = safeManifestImage(image);
    if (image.existed && !(await fileExists(path.join(run.backupDir, 'images', name)))) {
      throw new Error(`run image backup does not exist: ${name}`);
    }
  }
}

async function removePublicFile(destination) {
  try {
    const stat = await fs.lstat(destination);
    if (stat.isDirectory()) return;
    await fs.rm(destination, { force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function restorePublicBackups(run, manifest) {
  await copyIntoPlace(path.join(run.backupDir, 'products.json'), run.config.productsPath);
  for (const image of manifest.images || []) {
    const name = safeManifestImage(image);
    const destination = path.join(run.config.productImagesDir, name);
    if (image.existed) {
      await copyIntoPlace(path.join(run.backupDir, 'images', name), destination);
    } else {
      await removePublicFile(destination);
    }
  }
}

/** Atomically renames every staged replacement into its public location. */
async function publishRun(run) {
  if (!run?.manifest || run.manifest.status !== 'staged') {
    throw new Error('only staged runs can be published');
  }
  run.manifest.status = 'publishing';
  await writeManifest(run);

  try {
    await renameIntoPlace(
      path.join(run.stagingDir, run.manifest.products.staged),
      run.config.productsPath,
    );
    for (const image of run.manifest.images) {
      if (!image.staged) continue;
      await renameIntoPlace(
        path.join(run.stagingDir, image.staged),
        path.join(run.config.productImagesDir, image.name),
      );
    }
  } catch (error) {
    let rollbackError;
    try {
      await validateBackups(run, run.manifest);
      await restorePublicBackups(run, run.manifest);
      run.manifest.status = 'rolled_back';
      run.manifest.errors.push({ message: `publish failed: ${error.message}` });
    } catch (compensationError) {
      rollbackError = compensationError;
      run.manifest.status = 'rollback_failed';
      run.manifest.errors.push({
        message: `publish failed: ${error.message}`,
        rollbackError: compensationError.message,
      });
    }
    await writeManifest(run);
    if (rollbackError) {
      throw new Error(`publish failed and rollback failed: ${rollbackError.message}`);
    }
    throw new Error(`publish failed and public data was rolled back: ${error.message}`);
  }
  run.manifest.status = 'published';
  run.manifest.publishedAt = new Date().toISOString();
  await writeManifest(run);
  return run;
}

function safeManifestImage(image) {
  const name = safeImageName(image?.name);
  const backup = String(image?.backup || '').replace(/\\/g, '/');
  if (backup !== `images/${name}`) throw new RangeError('manifest contains an invalid image backup path');
  return name;
}

async function copyIntoPlace(source, destination) {
  if (!(await fileExists(source))) throw new Error(`backup does not exist: ${source}`);
  const temporary = path.join(path.dirname(destination), `.${path.basename(destination)}.${crypto.randomBytes(6).toString('hex')}.restore`);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(source, temporary);
  await fs.rename(temporary, destination);
}

/** Restores a published run's backed-up product JSON and product images. */
async function restoreRun(config, runId) {
  const run = runPaths(config, runId);
  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`invalid run manifest: ${error.message}`);
    throw error;
  }
  if (manifest.runId !== runId) throw new Error('run manifest ID does not match requested run');
  if (manifest.status !== 'published' && manifest.status !== 'completed') {
    throw new Error('only published or completed runs can be restored');
  }

  run.manifest = manifest;
  await validateBackups(run, manifest);
  run.manifest.status = 'restoring';
  await writeManifest(run);
  await restorePublicBackups(run, manifest);
  run.manifest.status = 'restored';
  run.manifest.restoredAt = new Date().toISOString();
  await writeManifest(run);
  return run;
}

module.exports = {
  applyCandidate,
  createRun,
  publishRun,
  restoreRun,
  stageProductUpdate,
};
