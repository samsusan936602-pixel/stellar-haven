const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeEbayItem } = require('../adapters/ebay');
const { createEbayAdapter } = require('../adapters/ebay');
const { normalizeEtsyListing } = require('../adapters/etsy');
const { createEtsyAdapter } = require('../adapters/etsy');
const { createAmazonAdapter, signAmazonRequest } = require('../adapters/amazon');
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

test('HTTP client retries an HTTP 505 server error before succeeding', async () => {
  let calls = 0;
  const client = createHttpClient({
    fetchImpl: async () => {
      calls += 1;
      return calls === 1
        ? new Response('server error', { status: 505 })
        : new Response('{"items":[]}', { status: 200 });
    },
  });

  const response = await client.request('https://example.test/unstable');

  assert.equal(response.status, 200);
  assert.equal(calls, 2);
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

test('a default API adapter persists Browse GETs in its configured run cache', async (t) => {
  const cacheDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'stellar-haven-run-cache-'));
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), method: options.method || 'GET' });
    if (String(url).includes('/oauth2/token')) return new Response('{"access_token":"token"}');
    return new Response('{"itemSummaries":[]}');
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const adapter = createEbayAdapter({
    env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' },
  });

  await adapter.search('eyepiece case', { cacheDir, disablePublicFallback: true });
  await adapter.search('eyepiece case', { cacheDir, disablePublicFallback: true });

  assert.equal(calls.filter((call) => call.url.includes('/item_summary/search')).length, 1);
  assert.ok(fs.readdirSync(path.join(cacheDir, 'http')).length > 0);
});

test('a shared default adapter selects the cache directory from each search context', async (t) => {
  const firstCacheDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'stellar-haven-first-run-'));
  const secondCacheDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'stellar-haven-second-run-'));
  t.after(() => fsp.rm(firstCacheDir, { recursive: true, force: true }));
  t.after(() => fsp.rm(secondCacheDir, { recursive: true, force: true }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/oauth2/token')) return new Response('{"access_token":"token"}');
    return new Response('{"itemSummaries":[]}');
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const adapter = createEbayAdapter({ env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' } });

  await adapter.search('first case', { cacheDir: firstCacheDir, disablePublicFallback: true });
  await adapter.search('second case', { cacheDir: secondCacheDir, disablePublicFallback: true });

  assert.ok(fs.readdirSync(path.join(firstCacheDir, 'http')).length > 0);
  assert.ok(fs.readdirSync(path.join(secondCacheDir, 'http')).length > 0);
});

test('adapters retain an explicit zero candidate limit for API and public searches', async () => {
  const context = { config: { candidateLimitPerQuery: 0 }, disablePublicFallback: true };
  const urls = [];
  const apiClient = {
    async request(url, options = {}) {
      urls.push({ url: String(url), body: options.body });
      if (String(url).includes('/oauth2/token')) return { body: '{"access_token":"token"}' };
      if (String(url).includes('amazon')) return { body: '{"SearchResult":{"Items":[]}}' };
      return { body: '{"itemSummaries":[],"results":[]}' };
    },
  };
  const publicContexts = [];
  const publicSearch = async (args) => { publicContexts.push(args); return []; };

  await createEbayAdapter({ env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' }, http: apiClient }).search('case', context);
  await createEtsyAdapter({ env: { ETSY_API_KEY: 'key' }, http: apiClient }).search('case', context);
  await createAmazonAdapter({
    env: {
      AMAZON_PAAPI_ACCESS_KEY: 'key', AMAZON_PAAPI_SECRET_KEY: 'secret', AMAZON_PAAPI_PARTNER_TAG: 'tag', AMAZON_PAAPI_REGION: 'us-east-1',
    },
    http: apiClient,
  }).search('case', context);
  await createEbayAdapter({ env: {}, publicSearch }).search('case', context);

  assert.match(urls.find((entry) => entry.url.includes('ebay.com/buy')).url, /limit=0/);
  assert.match(urls.find((entry) => entry.url.includes('etsy.com')).url, /limit=0/);
  assert.equal(JSON.parse(urls.find((entry) => entry.url.includes('amazon.com')).body).ItemCount, 0);
  assert.equal(publicContexts[0].context.config.candidateLimitPerQuery, 0);
});

test('empty marketplace API results fall back to public search in API-first order', async () => {
  const apiClient = {
    async request(url) {
      if (String(url).includes('/oauth2/token')) return { body: '{"access_token":"token"}' };
      if (String(url).includes('amazon')) return { body: '{"SearchResult":{"Items":[]}}' };
      return { body: '{"itemSummaries":[],"results":[]}' };
    },
  };
  const fallbacks = [];
  const publicSearch = async ({ platform }) => {
    fallbacks.push(platform);
    return [{ platform, sourceMethod: 'public-page' }];
  };
  const context = { config: { candidateLimitPerQuery: 1 } };

  const ebay = await createEbayAdapter({
    env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' }, http: apiClient, publicSearch,
  }).search('case', context);
  const etsy = await createEtsyAdapter({ env: { ETSY_API_KEY: 'key' }, http: apiClient, publicSearch }).search('case', context);
  const amazon = await createAmazonAdapter({
    env: {
      AMAZON_PAAPI_ACCESS_KEY: 'key', AMAZON_PAAPI_SECRET_KEY: 'secret', AMAZON_PAAPI_PARTNER_TAG: 'tag', AMAZON_PAAPI_REGION: 'us-east-1',
    },
    http: apiClient,
    publicSearch,
  }).search('case', context);

  assert.deepEqual(fallbacks, ['ebay', 'etsy', 'amazon']);
  assert.deepEqual([ebay[0].sourceMethod, etsy[0].sourceMethod, amazon[0].sourceMethod], ['public-page', 'public-page', 'public-page']);
});
