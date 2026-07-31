const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { inspectImage, selectGallery } = require('../images');

test('inspectImage rejects an undersized image', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-small.png'),
    { minimumImageEdge: 400, minimumImageBytes: 1 },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /minimum edge/);
});

test('selectGallery requires two distinct validated image fingerprints', () => {
  const selected = selectGallery([
    { valid: true, fingerprint: 'same' },
    { valid: true, fingerprint: 'same' },
  ], 2);

  assert.equal(selected.length, 0);
});
