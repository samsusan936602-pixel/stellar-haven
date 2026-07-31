const childProcess = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const { loadConfig } = require('./config');
const { createMarketplaceAdapters, createAmazonAdapter, createEbayAdapter, createEtsyAdapter } = require('./adapters');
const { downloadAndStage, inspectImage, selectGallery, writeGallery } = require('./images');
const { scoreCandidate } = require('./match');
const { buildQueries } = require('./queries');
const { renderHtmlReport, writeReport } = require('./report');
const { applyCandidate, createRun, publishRun, restoreRun, stageProductUpdate } = require('./store');

const USAGE = 'Usage: node scripts/product-sourcing/index.js discover | sync --auto | review | rollback <run-id>';

function redact(value, env = process.env) {
  let message = String(value || 'Unknown error')
    .replace(/((?:["']?authorization["']?)\s*[:=]\s*)"(?:\\.|[^"\\])*"/ig, '$1"[redacted]"')
    .replace(/((?:["']?authorization["']?)\s*[:=]\s*)'(?:\\.|[^'\\])*'/ig, "$1'[redacted]'")
    // Authorization values can contain a scheme plus space-separated or
    // comma-separated credentials (for example Basic and AWS SigV4). Treat
    // the complete header line as sensitive rather than masking one token.
    .replace(/((?<!["'])\bauthorization\s*[:=]\s*)[^\r\n]*/ig, '$1[redacted]')
    .replace(/(bearer\s+)[^\s,;]+/ig, '$1[redacted]');
  for (const [name, secret] of Object.entries(env)) {
    if (/(?:secret|token|key|authorization|password)/i.test(name) && typeof secret === 'string' && secret.length >= 4) {
      message = message.split(secret).join('[redacted]');
    }
  }
  return message;
}

function errorRecord(slug, platform, error, env) {
  return {
    slug,
    platform,
    error: { name: error?.name || 'Error', message: redact(error?.message, env) },
  };
}

async function writeManifest(run) {
  await fs.writeFile(run.manifestPath, `${JSON.stringify(run.manifest, null, 2)}\n`);
}

function completeConfig(overrides = {}) {
  const base = loadConfig(overrides.env || process.env);
  const config = { ...base, ...overrides.config };
  if (overrides.productsPath) config.productsPath = path.resolve(overrides.productsPath);
  if (overrides.outputDir) {
    config.outputDir = path.resolve(overrides.outputDir);
    config.runsDir = path.join(config.outputDir, 'runs');
  }
  if (overrides.productImagesDir) config.productImagesDir = path.resolve(overrides.productImagesDir);
  return config;
}

function candidateEntry(product, candidate, match) {
  return {
    id: product.id,
    slug: product.slug,
    title: candidate.title,
    platform: candidate.platform,
    sourceId: candidate.sourceId,
    sourceUrl: candidate.sourceUrl,
    score: match.score,
    decision: match.decision,
    reasons: match.reasons,
    candidate,
  };
}

async function readProducts(productsPath) {
  const products = JSON.parse(await fs.readFile(productsPath, 'utf8'));
  if (!Array.isArray(products)) throw new TypeError('products.json must contain an array');
  return products;
}

/**
 * Discovers marketplace candidates and writes only an isolated run directory.
 * Overrides are intentionally dependency-injection seams for local tests.
 */
async function runDiscover(overrides = {}) {
  const config = completeConfig(overrides);
  const run = await createRun(config, { runId: overrides.runId });
  const products = await readProducts(config.productsPath);
  const adapters = overrides.adapters || createMarketplaceAdapters({ env: overrides.env || process.env });

  for (const product of products) {
    for (const adapter of adapters) {
      const platform = adapter?.platform || adapter?.name || 'unknown';
      try {
        const candidates = [];
        for (const query of buildQueries(product)) {
          const found = await adapter.search(query, { config, cacheDir: path.join(run.runDir, 'cache') });
          if (!Array.isArray(found)) throw new TypeError('adapter search must return an array');
          candidates.push(...found);
        }
        for (const candidate of candidates) {
          const match = scoreCandidate(product, candidate, config);
          run.manifest.entries.push(candidateEntry(product, candidate, match));
        }
      } catch (error) {
        run.manifest.errors.push(errorRecord(product.slug, platform, error, overrides.env));
      }
    }
  }
  run.manifest.status = 'discovered';
  await writeManifest(run);
  await writeReport(run.runDir, run.manifest);
  return { ...run, entries: run.manifest.entries };
}

function imageUrl(image) {
  return typeof image === 'string' ? image : image?.url || image?.imageUrl || image?.src;
}

function imageServices(overrides = {}) {
  return {
    downloadAndStage: overrides.downloadAndStage || downloadAndStage,
    inspectImage: overrides.inspectImage || inspectImage,
    selectGallery: overrides.selectGallery || selectGallery,
    writeGallery: overrides.writeGallery || writeGallery,
  };
}

function recordMatch(entry, match) {
  entry.score = match.score;
  entry.decision = match.decision;
  entry.reasons = match.reasons;
}

function minimumDistinctImages(config) {
  return Math.max(2, Number(config.minimumDistinctImages) || 2);
}

function hasRawImages(entry, config) {
  return (entry?.candidate?.images || []).filter((image) => imageUrl(image)).length >= minimumDistinctImages(config);
}

function selectSyncEntries(entries = [], config = {}) {
  const maxImageScore = 15;
  return entries.filter((entry) => hasRawImages(entry, config)
    && candidateScore(entry) + maxImageScore >= config.publishThreshold);
}

async function prepareCandidate(run, product, entry, config, services) {
  const downloaded = [];
  for (const [index, rawImage] of (entry.candidate.images || []).entries()) {
    const source = imageUrl(rawImage);
    if (!source) continue;
    const destination = path.join(run.stagingDir, 'downloads', `${product.slug}-${index}`);
    const stagedPath = await services.downloadAndStage(source, destination, { ...config, stagingDir: run.stagingDir });
    downloaded.push({ ...(await services.inspectImage(stagedPath, { ...config, subcategory: product.subcategory })), path: stagedPath });
  }

  const accepted = services.selectGallery(downloaded, minimumDistinctImages(config));
  const match = scoreCandidate(product, { ...entry.candidate, images: accepted }, config);
  recordMatch(entry, match);
  if (match.decision !== 'publish') return { match, entry };

  const gallery = await services.writeGallery(accepted, product.slug, { ...config, stagingDir: run.stagingDir });
  return { match, entry, gallery };
}

async function stagePreparedCandidate(run, product, entry, gallery) {
  const images = gallery.map((file) => `/images/products/${path.basename(file)}`);
  await stageProductUpdate(run, {
    product: applyCandidate(product, entry.candidate, images),
    stagedImages: gallery.map((source, index) => ({ source, destination: images[index] })),
  });
}

function runBuild(config, spawnSync = childProcess.spawnSync) {
  return spawnSync('npx', ['next', 'build'], { cwd: config.projectRoot, stdio: 'inherit', shell: process.platform === 'win32' });
}

function candidateScore(entry) {
  return Number.isFinite(entry?.score) ? entry.score : Number.NEGATIVE_INFINITY;
}

function comparePublishEntries(left, right) {
  const scoreDifference = candidateScore(right) - candidateScore(left);
  if (scoreDifference) return scoreDifference;
  for (const field of ['sourceId', 'platform', 'sourceUrl', 'title', 'id']) {
    const difference = String(left?.[field] ?? '').localeCompare(String(right?.[field] ?? ''));
    if (difference) return difference;
  }
  return 0;
}

function selectPublishEntries(entries = []) {
  const bestBySlug = new Map();
  for (const entry of entries) {
    if (entry?.decision !== 'publish' || typeof entry.slug !== 'string' || !entry.slug) continue;
    const existing = bestBySlug.get(entry.slug);
    if (!existing || comparePublishEntries(entry, existing) < 0) bestBySlug.set(entry.slug, entry);
  }
  return [...bestBySlug.values()].sort((left, right) => left.slug.localeCompare(right.slug));
}

async function runSync(overrides = {}) {
  const result = await runDiscover(overrides);
  const { config, runDir } = result;
  const stage = overrides.stageCandidate;
  const services = imageServices(overrides.imageService);
  try {
    const products = await readProducts(config.productsPath);
    const prepared = [];
    const candidates = stage
      ? selectPublishEntries(result.manifest.entries)
      : selectSyncEntries(result.manifest.entries, config);
    for (const entry of candidates) {
      const product = products.find((item) => item.id === entry.id || item.slug === entry.slug);
      try {
        if (!product) throw new Error('product no longer exists');
        prepared.push(stage
          ? { entry, product }
          : await prepareCandidate(result, product, entry, config, services));
      } catch (error) {
        // Never leave a candidate in an automatic publish state when its
        // source images could not be downloaded, inspected, or selected.
        if (!stage && entry.decision === 'publish') entry.decision = 'review';
        result.manifest.errors.push(errorRecord(entry.slug, entry.platform, error, overrides.env));
      }
    }
    const publishEntries = selectPublishEntries(prepared
      .filter((candidate) => candidate.match?.decision === 'publish' || stage)
      .map((candidate) => candidate.entry));
    // Discovery is deliberately read-only. Once at least one automatic
    // decision is eligible, transition the isolated run into the store's
    // staging lifecycle without touching public catalog files.
    if (publishEntries.length) result.manifest.status = 'created';
    for (const entry of publishEntries) {
      const product = products.find((item) => item.id === entry.id || item.slug === entry.slug);
      try {
        if (!product) throw new Error('product no longer exists');
        const candidate = prepared.find((item) => item.entry === entry);
        if (stage) await stage(result, product, entry, config, services);
        else await stagePreparedCandidate(result, product, entry, candidate.gallery);
      } catch (error) {
        result.manifest.errors.push(errorRecord(entry.slug, entry.platform, error, overrides.env));
      }
    }
    if (result.manifest.status === 'created') result.manifest.status = 'discovered';
    if (result.manifest.status === 'staged') {
      await publishRun(result);
      const build = (overrides.runBuild || runBuild)(config);
      if (build?.status !== 0) {
        const restored = await restoreRun(config, result.runId);
        result.manifest = restored.manifest;
        result.manifest.errors.push({ message: 'build failed after publish; restored the previous catalog' });
        throw new Error('build failed after publish; restored the previous catalog');
      }
      result.manifest.status = 'completed';
    }
    return result;
  } finally {
    await writeManifest(result);
    await writeReport(runDir, result.manifest);
  }
}

async function latestRun(config) {
  const names = await fs.readdir(config.runsDir, { withFileTypes: true });
  const runs = await Promise.all(names.filter((item) => item.isDirectory()).map(async (item) => {
    const manifestPath = path.join(config.runsDir, item.name, 'manifest.json');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    return { runDir: path.join(config.runsDir, item.name), manifest };
  }));
  if (!runs.length) throw new Error('no product-sourcing runs found');
  return runs.sort((left, right) => String(right.manifest.createdAt).localeCompare(String(left.manifest.createdAt)))[0];
}

async function runReview(overrides = {}) {
  const config = completeConfig(overrides);
  const run = await latestRun(config);
  await writeReport(run.runDir, run.manifest);
  return run;
}

async function runRollback(runId, overrides = {}) {
  const config = completeConfig(overrides);
  const run = await restoreRun(config, runId);
  const build = (overrides.runBuild || runBuild)(config);
  if (build?.status !== 0) throw new Error('build failed after rollback');
  return run;
}

function parseCommand(args) {
  if (args.length === 1 && args[0] === 'discover') return { command: 'discover' };
  if (args.length === 2 && args[0] === 'sync' && args[1] === '--auto') return { command: 'sync' };
  if (args.length === 1 && args[0] === 'review') return { command: 'review' };
  if (args.length === 2 && args[0] === 'rollback' && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(args[1])) return { command: 'rollback', runId: args[1] };
  return undefined;
}

async function main(args = process.argv.slice(2), overrides = {}) {
  const command = parseCommand(args);
  if (!command) {
    process.stderr.write(`${USAGE}\n`);
    process.exitCode = 2;
    return;
  }
  try {
    if (command.command === 'discover') await (overrides.runDiscover || runDiscover)(overrides);
    if (command.command === 'sync') await (overrides.runSync || runSync)(overrides);
    if (command.command === 'review') await (overrides.runReview || runReview)(overrides);
    if (command.command === 'rollback') await (overrides.runRollback || runRollback)(command.runId, overrides);
  } catch (error) {
    process.stderr.write(`${redact(error?.message)}\n`);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {
  USAGE,
  createAmazonAdapter,
  createEbayAdapter,
  createEtsyAdapter,
  createMarketplaceAdapters,
  main,
  parseCommand,
  redact,
  renderHtmlReport,
  runDiscover,
  runReview,
  runRollback,
  runSync,
  selectPublishEntries,
};
