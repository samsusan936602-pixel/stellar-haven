const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const LOCK_INITIALIZATION_GRACE_MS = 1_000;

function assertSafeRunId(runId) {
  if (typeof runId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(runId)) {
    throw new TypeError('run ID contains unsupported characters');
  }
}

function createRunId() {
  return `rebuild-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(4).toString('hex')}`;
}

function assertConfig(config) {
  if (!config?.runsDir || !config?.productsPath || !config?.productImagesDir) {
    throw new TypeError('config must include runsDir, productsPath, and productImagesDir');
  }
}

async function exists(location) {
  try {
    await fs.lstat(location);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function writeJson(destination, value) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = path.join(path.dirname(destination), `.${path.basename(destination)}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
    await fs.rename(temporary, destination);
  } finally {
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

function runLocations(config, runId) {
  assertConfig(config);
  assertSafeRunId(runId);
  const runsDir = path.resolve(config.runsDir);
  const runDir = path.resolve(runsDir, runId);
  if (path.dirname(runDir) !== runsDir) throw new RangeError('run ID must stay inside runsDir');
  return {
    config,
    runId,
    runDir,
    stagingDir: path.join(runDir, 'staging'),
    backupDir: path.join(runDir, 'backup'),
    restoreDir: path.join(runDir, 'restore'),
    manifestPath: path.join(runDir, 'manifest.json'),
  };
}

async function saveManifest(run) {
  await writeJson(run.manifestPath, run.manifest);
}

function catalogLockPath(run) {
  return path.join(path.dirname(path.resolve(run.config.productsPath)), '.catalog-rebuild.lock');
}

function catalogClaimPath(run) {
  return `${catalogLockPath(run)}.claim`;
}

function parseCatalogLock(contents) {
  let lock;
  try {
    lock = JSON.parse(contents);
  } catch {
    throw new Error('catalog lock is invalid');
  }
  if (lock?.version !== 1 || lock.complete !== true || !lock.runId || typeof lock.runId !== 'string' || !/^[a-f\d]{64}$/i.test(lock.ownerToken || '') || !Number.isInteger(lock.pid) || lock.pid <= 0) {
    throw new Error('catalog lock is invalid');
  }
  return lock;
}

async function readCatalogLockAt(location) {
  try {
    return parseCatalogLock(await fs.readFile(location, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function readCatalogLock(run) {
  return readCatalogLockAt(catalogLockPath(run));
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

async function reclaimStaleCatalogLock(run, location) {
  const claimPath = catalogClaimPath(run);
  try {
    await fs.link(location, claimPath);
  } catch (error) {
    if (error.code !== 'EEXIST') {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
    const claimStat = await fs.stat(claimPath).catch((statError) => statError.code === 'ENOENT' ? undefined : Promise.reject(statError));
    if (!claimStat || Date.now() - claimStat.ctimeMs < LOCK_INITIALIZATION_GRACE_MS) {
      throw new Error('catalog lock reclaim in progress');
    }
    await fs.rm(claimPath, { force: true });
    return false;
  }

  try {
    const [claimed, live] = await Promise.all([
      fs.readFile(claimPath, 'utf8'),
      fs.readFile(location, 'utf8'),
    ]);
    if (claimed !== live) return false;
    const stalePath = `${location}.${crypto.randomBytes(8).toString('hex')}.stale`;
    await fs.rename(location, stalePath);
    await fs.rm(stalePath, { force: true });
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  } finally {
    await fs.rm(claimPath, { force: true }).catch(() => {});
  }
}

async function acquireCatalogLock(run) {
  const location = catalogLockPath(run);
  const lease = {
    version: 1,
    complete: true,
    runId: run.runId,
    ownerToken: crypto.randomBytes(32).toString('hex'),
    pid: process.pid,
  };
  while (true) {
    const temporary = path.join(path.dirname(location), `.${path.basename(location)}.${crypto.randomBytes(8).toString('hex')}.tmp`);
    try {
      const handle = await fs.open(temporary, 'wx', 0o600);
      try {
        await handle.writeFile(JSON.stringify(lease));
        await handle.close();
      } catch (error) {
        await handle.close().catch(() => {});
        await fs.rm(temporary, { force: true }).catch(() => {});
        throw error;
      }
      await fs.link(temporary, location);
      await fs.rm(temporary, { force: true });
      return lease;
    } catch (error) {
      await fs.rm(temporary, { force: true }).catch(() => {});
      if (error.code !== 'EEXIST') throw error;
      let lock;
      try {
        lock = await readCatalogLock(run);
      } catch {
        const stat = await fs.stat(location).catch((statError) => statError.code === 'ENOENT' ? undefined : Promise.reject(statError));
        if (stat && Date.now() - stat.mtimeMs < LOCK_INITIALIZATION_GRACE_MS) {
          throw new Error('catalog locked while lease initializes');
        }
        lock = undefined;
      }
      if (lock && isProcessAlive(lock.pid)) {
        throw new Error(`catalog locked by run ${lock.runId}`);
      }
      await reclaimStaleCatalogLock(run, location);
      continue;
    }
  }
}

async function releaseCatalogLock(run, lease) {
  const location = catalogLockPath(run);
  const releasedPath = `${location}.${crypto.randomBytes(8).toString('hex')}.released`;
  try {
    await fs.rename(location, releasedPath);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  const lock = await readCatalogLockAt(releasedPath);
  if (lock?.runId !== lease?.runId || lock.ownerToken !== lease?.ownerToken) {
    if (!(await exists(location))) await fs.rename(releasedPath, location);
    throw new Error(`catalog lock is owned by run ${lock.runId}`);
  }
  await fs.rm(releasedPath, { force: true });
}

async function assertCatalogLease(run, lease = run?.catalogLease) {
  const lock = await readCatalogLock(run);
  if (!lock || lock.runId !== lease?.runId || lock.ownerToken !== lease?.ownerToken) {
    throw new Error('catalog lock lease lost');
  }
}

function catalogStatePath(run) {
  return path.join(path.dirname(path.resolve(run.config.productsPath)), '.catalog-rebuild-state.json');
}

async function readCatalogState(run) {
  const location = catalogStatePath(run);
  try {
    const state = JSON.parse(await fs.readFile(location, 'utf8'));
    if (!Number.isSafeInteger(state?.generation) || state.generation < 1 || typeof state.runId !== 'string' || !['publishing', 'published'].includes(state.status)) {
      throw new Error('catalog state is invalid');
    }
    return { exists: true, generation: state.generation, runId: state.runId, status: state.status };
  } catch (error) {
    if (error.code === 'ENOENT') return { exists: false, generation: 0 };
    if (error instanceof SyntaxError) throw new Error('catalog state is invalid');
    throw error;
  }
}

function sameCatalogState(left, right) {
  return Boolean(left?.exists) === Boolean(right?.exists)
    && left?.generation === right?.generation
    && left?.runId === right?.runId
    && left?.status === right?.status;
}

async function writeCatalogState(run, state) {
  if (run?.catalogLease) await assertCatalogLease(run);
  await writeJson(catalogStatePath(run), {
    generation: state.generation,
    runId: state.runId,
    status: state.status,
  });
  if (run?.catalogLease) await assertCatalogLease(run);
}

async function recordCatalogLockReleaseFailure(run, error) {
  if (!run?.manifest) return;
  run.manifest.errors.push({ message: `catalog lock release failed: ${error.message}` });
  await saveManifest(run).catch(() => {});
}

async function restoreCatalogState(run) {
  const previous = run.manifest.previousCatalogState;
  if (!previous) return;
  if (run?.catalogLease) await assertCatalogLease(run);
  if (previous.exists) {
    await writeCatalogState(run, previous);
  } else {
    await fs.rm(catalogStatePath(run), { force: true });
    if (run?.catalogLease) await assertCatalogLease(run);
  }
}

async function createRebuildRun(config, options = {}) {
  const runId = options.runId || createRunId();
  const run = runLocations(config, runId);
  await fs.mkdir(path.dirname(run.runDir), { recursive: true });
  await fs.mkdir(run.runDir, { recursive: false });
  await fs.mkdir(run.stagingDir);
  await fs.mkdir(run.backupDir);
  run.manifest = {
    version: 1,
    runId,
    createdAt: options.createdAt || new Date().toISOString(),
    status: 'created',
    errors: [],
    products: {
      staged: 'products.json', backup: 'products.json', existed: false,
      backupIntent: false, backedUp: false, replaceIntent: false, replaced: false,
      restoreIntent: undefined, restoreCurrentMoved: false, restored: false,
    },
    images: {
      staged: 'images', backup: 'images', existed: false,
      backupIntent: false, backedUp: false, replaceIntent: false, replaced: false,
      restoreIntent: undefined, restoreCurrentMoved: false, restored: false,
    },
  };
  await saveManifest(run);
  return run;
}

function catalogInput(productsOrCatalog, images) {
  if (Array.isArray(productsOrCatalog)) return { products: productsOrCatalog, images };
  if (!productsOrCatalog || typeof productsOrCatalog !== 'object') {
    throw new TypeError('catalog must include products and images');
  }
  return productsOrCatalog;
}

async function stageCatalog(run, productsOrCatalog, imagesArgument) {
  if (!run?.manifest) {
    throw new Error('only created or staged runs can be staged');
  }
  if (run.manifest.status === 'staging_recovery_failed') {
    const previous = path.join(run.runDir, run.manifest.stagingRecovery?.previous || '');
    if (!run.manifest.stagingRecovery?.previous || await exists(run.stagingDir) || !(await exists(previous))) {
      throw new Error('staging recovery snapshot is unavailable');
    }
    await fs.rename(previous, run.stagingDir);
    run.manifest.status = 'staged';
    delete run.manifest.stagingRecovery;
    await saveManifest(run);
  }
  if (!['created', 'staged'].includes(run.manifest.status)) {
    throw new Error('only created or staged runs can be staged');
  }
  const catalog = catalogInput(productsOrCatalog, imagesArgument);
  const images = catalog.images || catalog.imagesDir;
  if (!Array.isArray(catalog.products)) throw new TypeError('catalog products must be an array');
  if (typeof images !== 'string') throw new TypeError('catalog images must be a directory path');
  const imageStat = await fs.stat(images);
  if (!imageStat.isDirectory()) throw new TypeError('catalog images must be a directory path');

  const replacementStaging = path.join(run.runDir, `.staging-${crypto.randomBytes(8).toString('hex')}`);
  const previousStaging = path.join(run.runDir, `.staging-previous-${crypto.randomBytes(8).toString('hex')}`);
  try {
    await fs.mkdir(replacementStaging);
    await writeJson(path.join(replacementStaging, run.manifest.products.staged), catalog.products);
    await fs.cp(images, path.join(replacementStaging, run.manifest.images.staged), { recursive: true });
  } catch (error) {
    await fs.rm(replacementStaging, { recursive: true, force: true }).catch(() => {});
    throw error;
  }

  try {
    await fs.rename(run.stagingDir, previousStaging);
    try {
      await fs.rename(replacementStaging, run.stagingDir);
    } catch (error) {
      try {
        await fs.rename(previousStaging, run.stagingDir);
      } catch (recoveryError) {
        run.manifest.status = 'staging_recovery_failed';
        run.manifest.stagingRecovery = {
          previous: path.basename(previousStaging),
          error: recoveryError.message,
        };
        await saveManifest(run);
        throw new Error(`staging replacement failed and recovery failed: ${recoveryError.message}`);
      }
      throw error;
    }
  } catch (error) {
    await fs.rm(replacementStaging, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  await fs.rm(previousStaging, { recursive: true, force: true }).catch(() => {});
  run.manifest.status = 'staged';
  run.manifest.stagedAt = new Date().toISOString();
  await saveManifest(run);
  return run;
}

async function rename(source, destination, run) {
  if (run?.catalogLease) await assertCatalogLease(run);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.rename(source, destination);
  if (run?.catalogLease) await assertCatalogLease(run);
}

async function remove(location, run) {
  if (run?.catalogLease) await assertCatalogLease(run);
  await fs.rm(location, { recursive: true, force: true });
  if (run?.catalogLease) await assertCatalogLease(run);
}

function publicTargets(run) {
  return {
    products: run.config.productsPath,
    images: run.config.productImagesDir,
  };
}

function stagedTargets(run) {
  return {
    products: path.join(run.stagingDir, run.manifest.products.staged),
    images: path.join(run.stagingDir, run.manifest.images.staged),
  };
}

function backupTargets(run) {
  return {
    products: path.join(run.backupDir, run.manifest.products.backup),
    images: path.join(run.backupDir, run.manifest.images.backup),
  };
}

function restoreTargets(run) {
  return {
    products: path.join(run.restoreDir, 'products.json'),
    images: path.join(run.restoreDir, 'images'),
  };
}

async function restoreMovedTargets(run) {
  const targets = publicTargets(run);
  const backups = backupTargets(run);
  const staged = stagedTargets(run);
  const recovery = restoreTargets(run);
  for (const name of ['products', 'images']) {
    const target = run.manifest[name];
    const backupExists = await exists(backups[name]);
    const publicExists = await exists(targets[name]);
    const recoveryExists = await exists(recovery[name]);
    if (target.restored) continue;

    if (target.restoreIntent === 'backup' && !backupExists && publicExists) {
      target.restored = true;
      target.restoreIntent = undefined;
      target.backedUp = false;
      target.restoreCurrentMoved = false;
      await saveManifest(run);
      continue;
    }

    if (target.backupIntent && !backupExists && publicExists) {
      target.restored = true;
      target.backupIntent = false;
      await saveManifest(run);
      continue;
    }

    if (backupExists && (target.backedUp || target.backupIntent || target.restoreIntent === 'backup')) {
      target.restoreIntent = 'backup';
      await saveManifest(run);
      if (recoveryExists && !target.restoreCurrentMoved) {
        target.restoreCurrentMoved = true;
        await saveManifest(run);
      } else if (publicExists && !recoveryExists) {
        await rename(targets[name], recovery[name], run);
        target.restoreCurrentMoved = true;
        await saveManifest(run);
      }
      try {
        await rename(backups[name], targets[name], run);
      } catch (error) {
        if (await exists(recovery[name]) && !(await exists(targets[name]))) {
          await rename(recovery[name], targets[name], run);
          target.restoreCurrentMoved = false;
          await saveManifest(run);
        }
        throw error;
      }
      if (run?.catalogLease) await assertCatalogLease(run);
      await remove(recovery[name], run);
      target.restored = true;
      target.restoreIntent = undefined;
      target.backedUp = false;
      target.restoreCurrentMoved = false;
      await saveManifest(run);
    } else if (target.backedUp || target.backupIntent || target.restoreIntent === 'backup') {
      throw new Error(`backup is missing before ${name} can be restored`);
    } else if (target.restoreIntent === 'remove' && !publicExists) {
      target.restored = true;
      target.restoreIntent = undefined;
      await saveManifest(run);
    } else if (target.replaced || (target.replaceIntent && !(await exists(staged[name])) && publicExists)) {
      target.restoreIntent = 'remove';
      await saveManifest(run);
      if (run?.catalogLease) await assertCatalogLease(run);
      await remove(targets[name], run);
      target.restored = true;
      target.restoreIntent = undefined;
      await saveManifest(run);
    }
  }
}

async function compensatePublish(run, publishError) {
  try {
    await restoreMovedTargets(run);
    await restoreCatalogState(run);
    run.manifest.status = 'rolled_back';
    run.manifest.errors.push({ message: `publish failed: ${publishError.message}` });
    await saveManifest(run);
  } catch (rollbackError) {
    run.manifest.status = 'rollback_failed';
    run.manifest.errors.push({
      message: `publish failed: ${publishError.message}`,
      rollbackError: rollbackError.message,
    });
    await saveManifest(run);
    throw new Error(`publish failed and rollback failed: ${rollbackError.message}`);
  }
  throw new Error(`publish failed and public data was rolled back: ${publishError.message}`);
}

async function publishCatalog(run) {
  if (!run?.manifest || run.manifest.status !== 'staged') {
    throw new Error('only staged runs can be published');
  }
  const staged = stagedTargets(run);
  if (!(await exists(staged.products)) || !(await exists(staged.images))) {
    throw new Error('staged catalog is incomplete');
  }

  const targets = publicTargets(run);
  const backups = backupTargets(run);
  const lease = await acquireCatalogLock(run);
  run.catalogLease = lease;
  let primaryError;
  try {
    run.manifest.status = 'publishing';
    await saveManifest(run);
    const previousCatalogState = await readCatalogState(run);
    const nextCatalogState = {
      exists: true,
      generation: previousCatalogState.generation + 1,
      runId: run.runId,
      status: 'published',
    };
    const pendingCatalogState = { ...nextCatalogState, status: 'publishing' };
    run.manifest.previousCatalogState = previousCatalogState;
    run.manifest.pendingCatalogState = pendingCatalogState;
    run.manifest.publishedGeneration = nextCatalogState.generation;
    run.manifest.publishedCatalogOwner = run.runId;
    await saveManifest(run);
    await writeCatalogState(run, pendingCatalogState);
    for (const name of ['products', 'images']) {
      run.manifest[name].existed = await exists(targets[name]);
      if (run.manifest[name].existed) {
        run.manifest[name].backupIntent = true;
        await saveManifest(run);
        await rename(targets[name], backups[name], run);
        run.manifest[name].backedUp = true;
        run.manifest[name].backupIntent = false;
        await saveManifest(run);
      }
    }
    for (const name of ['products', 'images']) {
      run.manifest[name].replaceIntent = true;
      await saveManifest(run);
      await rename(staged[name], targets[name], run);
      run.manifest[name].replaced = true;
      run.manifest[name].replaceIntent = false;
      await saveManifest(run);
    }
    await writeCatalogState(run, nextCatalogState);
    run.manifest.status = 'published';
    run.manifest.publishedAt = new Date().toISOString();
    await saveManifest(run);
  } catch (error) {
    primaryError = error;
    return await compensatePublish(run, error);
  } finally {
    try {
      await releaseCatalogLock(run, lease);
    } catch (releaseError) {
      await recordCatalogLockReleaseFailure(run, releaseError);
      if (!primaryError) throw releaseError;
    } finally {
      delete run.catalogLease;
    }
  }
  return run;
}

async function readRun(config, runId) {
  const run = runLocations(config, runId);
  run.manifest = JSON.parse(await fs.readFile(run.manifestPath, 'utf8'));
  if (run.manifest.runId !== runId) throw new Error('run manifest ID does not match requested run');
  if (run.manifest.products?.staged !== 'products.json'
    || run.manifest.products?.backup !== 'products.json'
    || run.manifest.images?.staged !== 'images'
    || run.manifest.images?.backup !== 'images') {
    throw new Error('invalid run manifest paths');
  }
  return run;
}

async function restoreCatalog(config, runId) {
  const run = await readRun(config, runId);
  if (!['publishing', 'published', 'rollback_failed', 'rolled_back'].includes(run.manifest.status)) {
    throw new Error('only published runs can be restored');
  }
  const lease = await acquireCatalogLock(run);
  run.catalogLease = lease;
  let primaryError;
  try {
    if (Number.isSafeInteger(run.manifest.publishedGeneration)) {
      const currentCatalogState = await readCatalogState(run);
      const ownsCurrentCatalog = currentCatalogState.exists
        && currentCatalogState.generation === run.manifest.publishedGeneration
        && currentCatalogState.runId === run.runId;
      const stateWasAlreadyRestored = run.manifest.restoreStateIntent
        && sameCatalogState(currentCatalogState, run.manifest.previousCatalogState);
      if (currentCatalogState.exists && !ownsCurrentCatalog && !stateWasAlreadyRestored) {
        throw new Error('run is no longer the current catalog generation');
      }
    }
    await restoreMovedTargets(run);
    if (run.manifest.previousCatalogState) {
      run.manifest.restoreStateIntent = true;
      await saveManifest(run);
      await restoreCatalogState(run);
      run.manifest.restoreStateIntent = false;
      await saveManifest(run);
    }
    run.manifest.status = 'restored';
    run.manifest.restoredAt = new Date().toISOString();
    await saveManifest(run);
    return run;
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await releaseCatalogLock(run, lease);
    } catch (releaseError) {
      await recordCatalogLockReleaseFailure(run, releaseError);
      if (!primaryError) throw releaseError;
    } finally {
      delete run.catalogLease;
    }
  }
}

module.exports = {
  createRebuildRun,
  stageCatalog,
  publishCatalog,
  restoreCatalog,
};
