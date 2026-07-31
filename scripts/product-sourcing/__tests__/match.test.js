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
