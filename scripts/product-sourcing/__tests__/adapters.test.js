const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeEbayItem } = require('../adapters/ebay');
const { normalizeEtsyListing } = require('../adapters/etsy');
const { signAmazonRequest } = require('../adapters/amazon');
const { createHttpClient, isAllowedByRobots, isMarketplaceProductUrl } = require('../adapters/http');

const fixtures = (name) => JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8'),
);

test('normalizeEbayItem preserves source fields and marketplace images', () => {
  const [item] = fixtures('ebay-search.json').itemSummaries;
  const candidate = normalizeEbayItem(item);

  assert.equal(candidate.platform, 'ebay');
  assert.equal(candidate.sourceId, '123');
  assert.equal(candidate.sourceUrl, 'https://www.ebay.com/itm/123');
  assert.equal(candidate.title, 'Eyepiece Case');
  assert.equal(candidate.price, 39.99);
  assert.equal(candidate.currency, 'USD');
  assert.equal(candidate.category, 'Telescope Accessories');
  assert.equal(candidate.images.length, 2);
  assert.equal(candidate.sourceMethod, 'api');
});

test('normalizeEtsyListing returns the declared category and normalized image fields', () => {
  const [listing] = fixtures('etsy-listings.json').results;
  const candidate = normalizeEtsyListing(listing);

  assert.equal(candidate.platform, 'etsy');
  assert.equal(candidate.sourceId, '456');
  assert.equal(candidate.sourceUrl, 'https://www.etsy.com/listing/456');
  assert.equal(candidate.category, 'Telescope Accessories');
  assert.equal(candidate.price, 42.5);
  assert.equal(candidate.images.length, 2);
  assert.equal(candidate.sourceMethod, 'api');
});

test('HTTP client caches a successful GET using its URL key', async (t) => {
  const cacheDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'stellar-haven-adapter-test-'));
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));
  let calls = 0;
  const client = createHttpClient({
    cacheDir,
    fetchImpl: async () => {
      calls += 1;
      return new Response('{"items":[]}', { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });

  const first = await client.request('https://example.test/search?q=case');
  const second = await client.request('https://example.test/search?q=case');

  assert.equal(first.body, '{"items":[]}');
  assert.equal(second.body, '{"items":[]}');
  assert.equal(calls, 1);
});

test('robots rules deny protected public paths for the sourcing user agent', () => {
  assert.equal(isAllowedByRobots('https://example.test/private/listing', 'User-agent: StellarHavenProductSourcing\nDisallow: /private'), false);
  assert.equal(isAllowedByRobots('https://example.test/public/listing', 'User-agent: StellarHavenProductSourcing\nDisallow: /private'), true);
});

test('signAmazonRequest builds an AWS SigV4 authorization header without exposing its secret', () => {
  const headers = signAmazonRequest({
    accessKey: 'access-key',
    secret: 'secret-key',
    region: 'us-east-1',
    host: 'webservices.amazon.com',
    body: '{}',
    now: new Date('2026-07-31T12:34:56.000Z'),
  });

  assert.match(headers.authorization, /^AWS4-HMAC-SHA256 Credential=access-key\/20260731\/us-east-1\/ProductAdvertisingAPI\/aws4_request,/);
  assert.equal(headers['x-amz-date'], '20260731T123456Z');
  assert.equal(headers['x-amz-target'], 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems');
  assert.doesNotMatch(headers.authorization, /secret-key/);
});

test('public fallback only follows same-marketplace product URLs', () => {
  const origin = 'https://www.ebay.com';
  assert.equal(isMarketplaceProductUrl('ebay', 'https://www.ebay.com/itm/123', origin), true);
  assert.equal(isMarketplaceProductUrl('ebay', 'https://outside.example/itm/123', origin), false);
  assert.equal(isMarketplaceProductUrl('ebay', 'https://www.ebay.com/sch/i.html?_nkw=case', origin), false);
});
