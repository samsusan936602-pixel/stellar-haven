const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeSourceItem } = require('../normalize');

function sourceItem(overrides = {}) {
  return {
    source: 'Smithsonian Open Access',
    sourceId: 'smithsonian-123',
    sourceUrl: 'https://www.si.edu/object/smithsonian-123',
    license: 'CC0 1.0',
    author: 'Jane Doe',
    attribution: 'Jane Doe / Smithsonian Open Access',
    sku: 'SMITH-123',
    title: 'Cosmic Case: Travel Edition!',
    description: 'A protective case for stargazing essentials.',
    specifications: { Capacity: '6 eyepieces' },
    materials: ['Aluminum', 'Foam'],
    variants: [{ name: 'Color', options: ['Black', 'Silver'] }],
    images: [
      { url: 'https://images.example.test/case-1.jpg' },
      { url: 'https://images.example.test/case-2.jpg' },
    ],
    ...overrides,
  };
}

test('normalizes a licensed source item into a staged catalog product', () => {
  const source = sourceItem();

  const product = normalizeSourceItem(source, 'accessories', 7);

  assert.deepEqual(product, {
    id: 'SRC-0007',
    slug: 'cosmic-case-travel-edition-0007',
    sku: 'SMITH-123',
    sourceId: 'smithsonian-123',
    title: 'Cosmic Case: Travel Edition!',
    category: 'accessories',
    subcategory: 'accessories',
    price: 0,
    description: 'A protective case for stargazing essentials.',
    shortDescription: 'A protective case for stargazing essentials.',
    specifications: { Capacity: '6 eyepieces' },
    materials: ['Aluminum', 'Foam'],
    variants: [{ name: 'Color', options: ['Black', 'Silver'] }],
    images: [],
    tags: [],
    sourceSnapshot: {
      source: 'Smithsonian Open Access',
      sourceId: 'smithsonian-123',
      sourceUrl: 'https://www.si.edu/object/smithsonian-123',
      license: 'CC0 1.0',
      author: 'Jane Doe',
      attribution: 'Jane Doe / Smithsonian Open Access',
    },
  });
  assert.notStrictEqual(product.specifications, source.specifications);
  assert.notStrictEqual(product.materials, source.materials);
  assert.notStrictEqual(product.variants, source.variants);
});

test('rejects a source item without a source URL', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem({ sourceUrl: '' }), 'accessories', 1),
    /sourceUrl/,
  );
});

test('rejects a source item with a non-HTTP(S) source URL', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem({ sourceUrl: 'javascript:alert(1)' }), 'accessories', 1),
    /HTTP\(S\).*sourceUrl/,
  );
});

test('rejects a source item without a license', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem({ license: '' }), 'accessories', 1), /license/);
});

test('rejects a source item with a blank or non-text license', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem({ license: '   ' }), 'accessories', 1), /license/);
  assert.throws(
    () => normalizeSourceItem(sourceItem({ license: {} }), 'accessories', 1), /license/);
});

test('rejects a source item with fewer than two images', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem({ images: [{ url: 'https://images.example.test/case-1.jpg' }] }), 'accessories', 1),
    /at least two images/,
  );
});

test('rejects an ordinal that cannot produce a four-digit source ID', () => {
  assert.throws(
    () => normalizeSourceItem(sourceItem(), 'accessories', 10000), /four-digit/);
});

test('adds the ordinal to each slug so duplicate titles remain addressable', () => {
  const first = normalizeSourceItem(sourceItem({ title: 'Duplicate Product' }), 'accessories', 1);
  const second = normalizeSourceItem(sourceItem({ title: 'Duplicate Product' }), 'accessories', 2);

  assert.equal(first.slug, 'duplicate-product-0001');
  assert.equal(second.slug, 'duplicate-product-0002');
  assert.notEqual(first.slug, second.slug);
});

test('normalizes malformed optional catalog fields to a storefront-safe shape', () => {
  const product = normalizeSourceItem(sourceItem({
    title: undefined,
    sku: undefined,
    subcategory: 42,
    specifications: 'not-a-record',
    materials: 'not-an-array',
    variants: { name: 'Color' },
    tags: [123],
  }), undefined, 1);

  assert.equal(product.title, '');
  assert.equal(product.sku, '');
  assert.equal(product.category, '');
  assert.equal(product.subcategory, '');
  assert.deepEqual(product.specifications, {});
  assert.deepEqual(product.materials, []);
  assert.deepEqual(product.variants, []);
  assert.deepEqual(product.tags, []);
});
