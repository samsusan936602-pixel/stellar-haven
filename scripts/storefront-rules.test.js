const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const constantsPath = path.join(root, 'src', 'lib', 'constants.ts');
const socialIconsPath = path.join(root, 'src', 'components', 'icons', 'SocialIcons.tsx');
const products = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'products.json'), 'utf8'));

test('catalog includes a related low-price product', () => {
  assert.ok(products.some(({ price }) => price >= 3.99 && price <= 6.99));
});

test('storefront has no social-media UI source', () => {
  assert.equal(fs.existsSync(socialIconsPath), false);
  assert.doesNotMatch(fs.readFileSync(constantsPath, 'utf8'), /SOCIAL_LINKS/);
});
