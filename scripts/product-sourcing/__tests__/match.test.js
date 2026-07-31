const test = require('node:test');
const assert = require('node:assert/strict');

const { buildQueries } = require('../queries');
const { scoreCandidate } = require('../match');

const product = {
  title: 'Premium Eyepiece Case',
  category: 'telescope-accessories',
  subcategory: 'lens-storage',
  description: 'Protective padded case for telescope eyepieces.',
  specifications: { Capacity: '6 eyepieces' },
  variants: [{ name: 'Color', options: ['Black'] }],
};

test('buildQueries prioritizes category, capacity, and variant searches', () => {
  assert.deepEqual(buildQueries(product).slice(0, 3), [
    'Premium Eyepiece Case telescope accessories',
    'telescope eyepiece case 6 eyepieces',
    'telescope eyepiece case black',
  ]);
});

test('buildQueries chooses a specific capacity over generic style details', () => {
  const queries = buildQueries({
    title: 'Field Eyepiece Case',
    category: 'telescope-accessories',
    specifications: {
      Style: 'Classic',
      Color: 'Black',
      Capacity: '6 eyepieces with foam dividers',
    },
  });

  assert.equal(queries[1], 'telescope field eyepiece case 6 eyepieces with foam dividers');
});

test('buildQueries always prioritizes capacity over a long style description', () => {
  const style = Array.from({ length: 22 }, (_, index) => `detail${index + 1}`).join(' ');
  const queries = buildQueries({
    title: 'Field Eyepiece Case',
    category: 'telescope-accessories',
    specifications: { Capacity: '6', Style: style },
  });

  assert.equal(queries[1], 'telescope field eyepiece case 6');
});

test('buildQueries keeps tag searches ordered, unique, nonblank, and capped at five', () => {
  const queries = buildQueries({
    title: 'Observatory Storage Case',
    category: 'telescope-accessories',
    specifications: { Capacity: '8 eyepieces' },
    variants: [
      { name: 'Color', options: ['Black'] },
      { name: 'Finish', options: [''] },
      { name: 'Size', options: ['Large'] },
    ],
    tags: ['travel', '', 'travel', 'waterproof', 'padded'],
  });

  assert.deepEqual(queries, [
    'Observatory Storage Case telescope accessories',
    'telescope observatory storage case 8 eyepieces',
    'telescope observatory storage case black',
    'telescope observatory storage case large',
    'Observatory Storage Case travel',
  ]);
  assert.ok(queries.length <= 5);
  assert.equal(new Set(queries).size, queries.length);
  assert.ok(queries.every(Boolean));
});

test('buildQueries de-duplicates case-insensitively and orders tags without variants', () => {
  const queries = buildQueries({
    title: 'Observatory Storage Case',
    category: 'telescope-accessories',
    specifications: { Capacity: '8 eyepieces' },
    tags: ['Travel', ' travel ', 'Waterproof', 'Padded'],
  });

  assert.deepEqual(queries, [
    'Observatory Storage Case telescope accessories',
    'telescope observatory storage case 8 eyepieces',
    'Observatory Storage Case Travel',
    'Observatory Storage Case Waterproof',
    'Observatory Storage Case Padded',
  ]);
});

test('scoreCandidate publishes a strongly matching candidate with two unique valid images', () => {
  const candidate = {
    title: 'Premium Telescope Eyepiece Case - holds 6 eyepieces',
    category: 'telescope-accessories',
    platform: 'ebay',
    specifications: { Capacity: '6 eyepieces' },
    variants: [{ name: 'Color', options: ['Black'] }],
    images: [
      { valid: true, fingerprint: 'a' },
      { valid: true, fingerprint: 'b' },
    ],
  };

  const result = scoreCandidate(product, candidate);

  assert.equal(result.decision, 'publish');
  assert.ok(result.score >= 85);
  assert.ok(Array.isArray(result.reasons));
});

test('scoreCandidate never publishes without two distinct valid image fingerprints', () => {
  const candidate = {
    title: 'Premium Telescope Eyepiece Case - holds 6 eyepieces',
    category: 'telescope-accessories',
    specifications: { Capacity: '6 eyepieces' },
    variants: [{ name: 'Color', options: ['Black'] }],
    images: [{ valid: true, fingerprint: 'a' }, { valid: true, fingerprint: 'a' }],
  };

  assert.equal(scoreCandidate(product, candidate).decision, 'review');
});
