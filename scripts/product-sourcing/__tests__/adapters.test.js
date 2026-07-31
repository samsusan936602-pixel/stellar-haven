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
const {
  createHttpClient, isAllowedByRobots, isMarketplaceProductUrl, openPublicPage,
  AdapterError,
} = require('../adapters/http');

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

test('HTTP client fails closed when robots.txt is unavailable', async () => {
  let calls = 0;
  const client = createHttpClient({
    lookup: (_hostname, _options, callback) => callback(null, [{ address: '93.184.216.34', family: 4 }]),
    fetchImpl: async () => {
      calls += 1;
      return new Response('not found', { status: 404 });
    },
  });

  await assert.rejects(
    client.assertPublicUrlAllowed('https://example.test/listing/123'),
    (error) => error.code === 'ROBOTS_UNAVAILABLE',
  );
  assert.equal(calls, 1);
});

test('HTTP client applies configured request spacing with an injected clock and sleeper', async () => {
  let now = 0;
  const sleeps = [];
  const client = createHttpClient({
    clock: () => now,
    sleeper: async (milliseconds) => {
      sleeps.push(milliseconds);
      now += milliseconds;
    },
    fetchImpl: async () => new Response('{"items":[]}'),
  });

  await client.request('https://example.test/first', { spacingMs: 125 });
  await client.request('https://example.test/second', { spacingMs: 125 });

  assert.deepEqual(sleeps, [125]);
});

test('HTTP client reserves spacing before awaiting concurrent requests', async () => {
  const sleeps = [];
  const client = createHttpClient({
    clock: () => 0,
    sleeper: async (milliseconds) => { sleeps.push(milliseconds); },
    fetchImpl: async () => new Response('{"items":[]}'),
  });

  await Promise.all([
    client.request('https://example.test/one', { spacingMs: 125 }),
    client.request('https://example.test/two', { spacingMs: 125 }),
    client.request('https://example.test/three', { spacingMs: 125 }),
  ]);

  assert.deepEqual(sleeps, [125, 250]);
});

test('robots rules deny protected public paths for the sourcing user agent', () => {
  assert.equal(isAllowedByRobots('https://example.test/private/listing', 'User-agent: StellarHavenProductSourcing\nDisallow: /private'), false);
  assert.equal(isAllowedByRobots('https://example.test/public/listing', 'User-agent: StellarHavenProductSourcing\nDisallow: /private'), true);
});

test('robots rules support wildcards and query-string path patterns', () => {
  const userAgent = 'StellarHavenProductSourcing';
  assert.equal(isAllowedByRobots('https://example.test/anything', `User-agent: ${userAgent}\nDisallow: /*`), false);
  assert.equal(isAllowedByRobots('https://example.test/search?q=eyepiece', `User-agent: ${userAgent}\nDisallow: /search?`), false);
  assert.equal(isAllowedByRobots('https://example.test/search', `User-agent: ${userAgent}\nDisallow: /search?`), true);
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

test('HTTP client rejects public URLs whose hostname resolves to a private address', async () => {
  const client = createHttpClient({
    lookup: (_hostname, _options, callback) => callback(null, [{ address: '127.0.0.1', family: 4 }]),
    fetchImpl: async () => new Response('User-agent: *\nAllow: /'),
  });

  await assert.rejects(
    client.assertPublicUrlAllowed('https://marketplace.test/itm/123'),
    (error) => error.code === 'PUBLIC_URL_UNSAFE',
  );
});

test('public fallback rejects a Playwright redirect outside the marketplace before extracting content', async () => {
  let extracted = false;
  const page = {
    route: async () => {},
    goto: async () => ({ status: () => 200 }),
    url: () => 'https://outside.test/itm/123',
    title: async () => { extracted = true; return 'outside'; },
    locator: () => ({ innerText: async () => { extracted = true; return 'outside'; } }),
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const checkedUrls = [];
  const client = { assertPublicUrlAllowed: async (url) => { checkedUrls.push(url); } };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_REDIRECT_DENIED',
  );

  assert.deepEqual(checkedUrls, ['https://www.ebay.com/itm/123', 'https://outside.test/itm/123']);
  assert.equal(extracted, false);
});

test('public fallback aborts an off-marketplace redirect before Playwright sends it', async () => {
  const unsafeUrl = 'https://outside.test/itm/123';
  const networkRequests = [];
  let routeHandler;
  let aborted = false;
  const page = {
    route: async (_pattern, handler) => { routeHandler = handler; },
    goto: async () => {
      if (!routeHandler) {
        networkRequests.push(unsafeUrl);
        return { status: () => 200 };
      }
      await routeHandler({
        request: () => ({ isNavigationRequest: () => true, url: () => unsafeUrl }),
        abort: async () => { aborted = true; },
        continue: async () => { networkRequests.push(unsafeUrl); },
      });
      if (aborted) throw new Error('net::ERR_FAILED');
      return { status: () => 200 };
    },
    url: () => unsafeUrl,
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const checkedUrls = [];
  const client = { assertPublicUrlAllowed: async (url) => { checkedUrls.push(url); } };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_REDIRECT_DENIED',
  );

  assert.equal(aborted, true);
  assert.deepEqual(networkRequests, []);
  assert.deepEqual(checkedUrls, ['https://www.ebay.com/itm/123']);
});

test('public fallback aborts a private-DNS marketplace redirect before Playwright sends it', async () => {
  const unsafeUrl = 'https://www.ebay.com/itm/456';
  const networkRequests = [];
  let routeHandler;
  let aborted = false;
  let extracted = false;
  const page = {
    route: async (_pattern, handler) => { routeHandler = handler; },
    goto: async () => {
      await routeHandler({
        request: () => ({ isNavigationRequest: () => true, url: () => unsafeUrl }),
        abort: async () => { aborted = true; },
        continue: async () => { networkRequests.push(unsafeUrl); },
      });
      if (aborted) throw new Error('net::ERR_FAILED');
      return { status: () => 200 };
    },
    url: () => unsafeUrl,
    title: async () => { extracted = true; return 'private'; },
    locator: () => ({ innerText: async () => { extracted = true; return 'private'; } }),
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const checkedUrls = [];
  const client = {
    assertPublicUrlAllowed: async (url) => {
      checkedUrls.push(url);
      if (url === unsafeUrl) throw new AdapterError('private redirect', 'PUBLIC_URL_UNSAFE');
    },
  };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_URL_UNSAFE',
  );

  assert.equal(aborted, true);
  assert.deepEqual(networkRequests, []);
  assert.deepEqual(checkedUrls, ['https://www.ebay.com/itm/123', unsafeUrl]);
  assert.equal(extracted, false);
});

test('public fallback rejects a same-origin redirect that is not a marketplace product URL', async () => {
  const page = {
    route: async () => {},
    goto: async () => ({ status: () => 200 }),
    url: () => 'https://www.ebay.com/sch/i.html?_nkw=case',
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const client = { assertPublicUrlAllowed: async () => {} };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_REDIRECT_DENIED',
  );
});

test('public fallback rejects a Playwright redirect using a non-HTTP protocol', async () => {
  const page = {
    route: async () => {},
    goto: async () => ({ status: () => 200 }),
    url: () => 'file:///etc/passwd',
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const client = { assertPublicUrlAllowed: async () => {} };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_URL_UNSAFE',
  );
});

test('public fallback rechecks redirect DNS safety before extracting content', async () => {
  let extracted = false;
  const page = {
    route: async () => {},
    goto: async () => ({ status: () => 200 }),
    url: () => 'https://private.test/itm/123',
    title: async () => { extracted = true; return 'private'; },
    locator: () => ({ innerText: async () => { extracted = true; return 'private'; } }),
    close: async () => {},
  };
  const browser = { newPage: async () => page };
  const client = {
    assertPublicUrlAllowed: async (url) => {
      if (url.includes('private.test')) throw new AdapterError('unsafe redirect', 'PUBLIC_URL_UNSAFE');
    },
  };

  await assert.rejects(
    openPublicPage(browser, 'https://www.ebay.com/itm/123', {}, client, {
      platform: 'ebay', searchOrigin: 'https://www.ebay.com', requireProductUrl: true,
    }),
    (error) => error.code === 'PUBLIC_URL_UNSAFE',
  );

  assert.equal(extracted, false);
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

test('adapters treat an explicit zero candidate limit as a no-op', async () => {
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

  assert.deepEqual(urls, []);
  assert.equal(publicContexts.length, 0);
});

test('zero candidate limits avoid eBay and Amazon API requests', async () => {
  let requests = 0;
  const noRequestClient = { request: async () => { requests += 1; throw new Error('unexpected API request'); } };
  const context = { config: { candidateLimitPerQuery: 0 } };

  const ebay = await createEbayAdapter({
    env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' },
    http: noRequestClient,
  }).search('case', context);
  const amazon = await createAmazonAdapter({
    env: {
      AMAZON_PAAPI_ACCESS_KEY: 'key', AMAZON_PAAPI_SECRET_KEY: 'secret', AMAZON_PAAPI_PARTNER_TAG: 'tag', AMAZON_PAAPI_REGION: 'us-east-1',
    },
    http: noRequestClient,
  }).search('case', context);

  assert.deepEqual(ebay, []);
  assert.deepEqual(amazon, []);
  assert.equal(requests, 0);
});

test('official marketplace API calls receive the configured request spacing', async () => {
  const requests = [];
  const client = {
    async request(url, options = {}) {
      requests.push({ url: String(url), options });
      if (String(url).includes('/oauth2/token')) return { body: '{"access_token":"token"}' };
      if (String(url).includes('amazon')) return { body: '{"SearchResult":{"Items":[]}}' };
      return { body: '{"itemSummaries":[]}' };
    },
  };
  const context = { config: { platformRequestSpacingMs: 125 }, disablePublicFallback: true };

  await createEbayAdapter({ env: { EBAY_CLIENT_ID: 'id', EBAY_CLIENT_SECRET: 'secret' }, http: client }).search('case', context);
  await createAmazonAdapter({
    env: {
      AMAZON_PAAPI_ACCESS_KEY: 'key', AMAZON_PAAPI_SECRET_KEY: 'secret', AMAZON_PAAPI_PARTNER_TAG: 'tag', AMAZON_PAAPI_REGION: 'us-east-1',
    },
    http: client,
  }).search('case', context);

  assert.equal(requests.length, 3);
  assert.ok(requests.every((request) => request.options.spacingMs === 125));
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
