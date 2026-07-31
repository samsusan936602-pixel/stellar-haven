const path = require('node:path');

const defaults = Object.freeze({
  publishThreshold: 85,
  reviewThreshold: 70,
  minimumImageEdge: 400,
  minimumImageBytes: 30 * 1024,
  minimumDistinctImages: 2,
  platformRequestSpacingMs: 1250,
  candidateLimitPerQuery: 10,
});

const repositoryRoot = path.resolve(__dirname, '..', '..');

function readInteger(env, name, defaultValue) {
  const value = env[name];
  if (value === undefined || value === '') return defaultValue;

  const numericValue = Number(value);
  if (!Number.isInteger(numericValue)) {
    throw new TypeError(`${name} must be an integer`);
  }
  if (!Number.isSafeInteger(numericValue)) {
    throw new TypeError(`${name} must be a safe integer`);
  }

  return numericValue;
}

function assertRange(value, name, minimum, maximum) {
  if (value < minimum || value > maximum) {
    throw new RangeError(`${name} must be between ${minimum} and ${maximum}`);
  }
}

/**
 * Loads product-sourcing configuration without changing the filesystem.
 *
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env=process.env]
 * @returns {typeof defaults & {
 *   projectRoot: string,
 *   outputDir: string,
 *   runsDir: string,
 *   tmpDir: string,
 *   productsPath: string,
 *   productImagesDir: string
 * }}
 */
function loadConfig(env = process.env) {
  const projectRoot = path.resolve(env.PROJECT_ROOT || repositoryRoot);
  const publishThreshold = readInteger(
    env,
    'PRODUCT_SOURCE_PUBLISH_THRESHOLD',
    defaults.publishThreshold,
  );
  const reviewThreshold = readInteger(
    env,
    'PRODUCT_SOURCE_REVIEW_THRESHOLD',
    defaults.reviewThreshold,
  );
  const minimumImageEdge = readInteger(
    env,
    'PRODUCT_SOURCE_MINIMUM_IMAGE_EDGE',
    defaults.minimumImageEdge,
  );
  const minimumImageBytes = readInteger(
    env,
    'PRODUCT_SOURCE_MINIMUM_IMAGE_BYTES',
    defaults.minimumImageBytes,
  );
  const minimumDistinctImages = readInteger(
    env,
    'PRODUCT_SOURCE_MINIMUM_DISTINCT_IMAGES',
    defaults.minimumDistinctImages,
  );
  const platformRequestSpacingMs = readInteger(
    env,
    'PRODUCT_SOURCE_PLATFORM_REQUEST_SPACING_MS',
    defaults.platformRequestSpacingMs,
  );
  const candidateLimitPerQuery = readInteger(
    env,
    'PRODUCT_SOURCE_CANDIDATE_LIMIT_PER_QUERY',
    defaults.candidateLimitPerQuery,
  );

  assertRange(publishThreshold, 'publish threshold', 0, 100);
  assertRange(reviewThreshold, 'review threshold', 0, 100);
  if (publishThreshold < reviewThreshold) {
    throw new RangeError('publish threshold must be greater than or equal to review threshold');
  }
  if (minimumImageEdge < 0 || minimumImageBytes < 0 || minimumDistinctImages < 0) {
    throw new RangeError('image limits must not be negative');
  }
  if (platformRequestSpacingMs < 0) {
    throw new RangeError('platform request spacing must not be negative');
  }
  if (platformRequestSpacingMs > 2_147_483_647) {
    throw new RangeError('platform request spacing must be between 0 and 2147483647');
  }
  if (candidateLimitPerQuery < 0) {
    throw new RangeError('candidate limit per query must not be negative');
  }

  const outputDir = path.join(projectRoot, 'output', 'product-sourcing');
  return {
    ...defaults,
    publishThreshold,
    reviewThreshold,
    minimumImageEdge,
    minimumImageBytes,
    minimumDistinctImages,
    platformRequestSpacingMs,
    candidateLimitPerQuery,
    projectRoot,
    outputDir,
    runsDir: path.join(outputDir, 'runs'),
    tmpDir: path.join(projectRoot, 'tmp', 'product-sourcing'),
    productsPath: path.join(projectRoot, 'src', 'data', 'products.json'),
    productImagesDir: path.join(projectRoot, 'public', 'images', 'products'),
  };
}

module.exports = { defaults, loadConfig };
