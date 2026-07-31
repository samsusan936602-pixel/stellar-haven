const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const { loadConfig } = require('../config');

test('loadConfig supplies the product-sourcing defaults', () => {
  const config = loadConfig({ PROJECT_ROOT: process.cwd() });

  assert.equal(config.publishThreshold, 85);
  assert.equal(config.reviewThreshold, 70);
  assert.equal(config.minimumImageEdge, 400);
  assert.equal(config.minimumImageBytes, 30 * 1024);
  assert.ok(
    config.runsDir.endsWith(
      path.join('output', 'product-sourcing', 'runs'),
    ),
  );
});

test('loadConfig rejects a publish threshold below its review threshold', () => {
  assert.throws(
    () => loadConfig({
      PROJECT_ROOT: process.cwd(),
      PRODUCT_SOURCE_PUBLISH_THRESHOLD: '60',
      PRODUCT_SOURCE_REVIEW_THRESHOLD: '70',
    }),
    /must be greater than or equal to review threshold/,
  );
});

test('loadConfig rejects non-integer scores and out-of-range thresholds', () => {
  assert.throws(
    () => loadConfig({ PRODUCT_SOURCE_PUBLISH_THRESHOLD: '85.5' }),
    /PRODUCT_SOURCE_PUBLISH_THRESHOLD must be an integer/,
  );
  assert.throws(
    () => loadConfig({ PRODUCT_SOURCE_REVIEW_THRESHOLD: '101' }),
    /review threshold must be between 0 and 100/,
  );
});

test('loadConfig rejects negative platform timing without creating directories', () => {
  assert.throws(
    () => loadConfig({ PROJECT_ROOT: process.cwd(), PRODUCT_SOURCE_PLATFORM_REQUEST_SPACING_MS: '-1' }),
    /platform request spacing must not be negative/,
  );
});

test('loadConfig rejects unsafe integer configuration values', () => {
  assert.throws(
    () => loadConfig({ PRODUCT_SOURCE_PUBLISH_THRESHOLD: '9007199254740992' }),
    /PRODUCT_SOURCE_PUBLISH_THRESHOLD must be a safe integer/,
  );
});

test('loadConfig caps platform request spacing at the timer limit', () => {
  assert.throws(
    () => loadConfig({ PRODUCT_SOURCE_PLATFORM_REQUEST_SPACING_MS: '2147483648' }),
    /platform request spacing must be between 0 and 2147483647/,
  );
});
