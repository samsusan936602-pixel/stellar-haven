const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const paymentIconsPath = path.join(__dirname, '..', 'src', 'components', 'icons', 'PaymentIcons.tsx');
const source = fs.readFileSync(paymentIconsPath, 'utf8');

test('footer identifies only the card networks supported by the current checkout', () => {
  for (const label of ['Visa', 'Mastercard', 'American Express', 'Discover']) {
    assert.match(source, new RegExp(`aria-label="${label}"`));
  }

  for (const unsupportedMethod of ['PayPal', 'Apple Pay', 'Google Pay', 'Shop Pay']) {
    assert.doesNotMatch(source, new RegExp(`aria-label="${unsupportedMethod}"`));
  }
});

test('footer presents card networks as a compact, responsive payment identifier', () => {
  assert.match(source, /Cards accepted/);
  assert.match(source, /ShieldCheck/);
  assert.match(source, /aria-label="Cards accepted: Visa, Mastercard, American Express, Discover"/);
  assert.match(source, /flex-col[\s\S]*sm:flex-row/);
});
