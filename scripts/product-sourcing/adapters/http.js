const crypto = require('node:crypto');
const dns = require('node:dns');
const fs = require('node:fs/promises');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');

const { isPrivateOrReservedAddress } = require('../images');

const USER_AGENT = 'StellarHavenProductSourcing';
const REQUEST_TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [2_000, 4_000];
const MAX_PUBLIC_REDIRECTS = 5;

class AdapterError extends Error {
  constructor(message, code = 'ADAPTER_ERROR') {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
  }
}

class RobotsDeniedError extends AdapterError {
  constructor(url) {
    super(`robots.txt disallows ${new URL(url).pathname}`, 'ROBOTS_DENIED');
    this.name = 'RobotsDeniedError';
  }
}

class RobotsUnavailableError extends AdapterError {
  constructor(origin) {
    super(`robots.txt is unavailable for ${origin}`, 'ROBOTS_UNAVAILABLE');
    this.name = 'RobotsUnavailableError';
  }
}

function cachePath(cacheDir, namespace, key) {
  return path.join(cacheDir, namespace, `${crypto.createHash('sha256').update(key).digest('hex')}.json`);
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function parseRobots(text, userAgent = USER_AGENT) {
  const groups = [];
  let current = null;

  for (const originalLine of String(text).split(/\r?\n/)) {
    const line = originalLine.split('#', 1)[0].trim();
    if (!line) continue;
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (field === 'user-agent') {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if ((field === 'allow' || field === 'disallow') && current && value) {
      current.rules.push({ type: field, path: value });
    }
  }

  const agent = userAgent.toLowerCase();
  const exactGroups = groups.filter((group) => group.agents.includes(agent));
  const matchingGroups = exactGroups.length
    ? exactGroups
    : groups.filter((group) => group.agents.includes('*'));

  return { rules: matchingGroups.flatMap((group) => group.rules) };
}

function isAllowedByRobots(url, robotsText, userAgent = USER_AGENT) {
  const parsedUrl = new URL(url);
  const pathAndSearch = `${parsedUrl.pathname}${parsedUrl.search}`;
  const matching = parseRobots(robotsText, userAgent).rules
    .filter((rule) => new RegExp(`^${rule.path.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}`).test(pathAndSearch));
  if (!matching.length) return true;
  matching.sort((left, right) => right.path.replaceAll('*', '').length - left.path.replaceAll('*', '').length);
  return matching[0].type === 'allow';
}

function lookupAll(hostname, lookup) {
  return new Promise((resolve, reject) => {
    lookup(hostname, { all: true, verbatim: true }, (error, addresses, family) => {
      if (error) return reject(error);
      return resolve(Array.isArray(addresses) ? addresses : [{ address: addresses, family }]);
    });
  });
}

function publicUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new AdapterError('Public URL is invalid', 'PUBLIC_URL_UNSAFE');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new AdapterError('Public URL must use HTTP or HTTPS', 'PUBLIC_URL_UNSAFE');
  }
  return parsed;
}

function assertMarketplaceRedirect(platform, url, searchOrigin, requireProductUrl) {
  const parsed = publicUrl(url);
  if (parsed.origin !== searchOrigin || (requireProductUrl && !isMarketplaceProductUrl(platform, parsed.href, searchOrigin))) {
    throw new AdapterError('Public page redirected outside the permitted marketplace URL', 'PUBLIC_REDIRECT_DENIED');
  }
  return parsed;
}

function requestWithPinnedLookup(url, { headers, lookup, signal }) {
  const parsed = new URL(url);
  const transport = parsed.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.request({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port || undefined,
      path: `${parsed.pathname}${parsed.search}`,
      method: 'GET',
      headers,
      lookup,
      signal,
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode || 0,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
    });
    request.once('error', reject);
    request.end();
  });
}

function createHttpClient({
  cacheDir,
  fetchImpl = fetch,
  publicRequestImpl = requestWithPinnedLookup,
  userAgent = USER_AGENT,
  clock = () => Date.now(),
  sleeper = wait,
  lookup = dns.lookup,
} = {}) {
  const robotsByOrigin = new Map();
  let nextRequestAt = null;

  async function readCache(namespace, key) {
    if (!cacheDir) return null;
    try {
      return JSON.parse(await fs.readFile(cachePath(cacheDir, namespace, key), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }

  async function writeCache(namespace, key, value) {
    if (!cacheDir) return;
    const destination = cachePath(cacheDir, namespace, key);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, JSON.stringify(value), 'utf8');
  }

  async function request(url, options = {}) {
    const { spacingMs = 0, ...fetchOptions } = options;
    const method = (options.method || 'GET').toUpperCase();
    const shouldCache = method === 'GET' && options.cache !== false;
    if (shouldCache) {
      const cached = await readCache('http', url);
      if (cached) return cached;
    }

    const requestedAt = clock();
    const scheduledAt = nextRequestAt === null
      ? requestedAt
      : Math.max(requestedAt, nextRequestAt + spacingMs);
    nextRequestAt = scheduledAt;
    if (scheduledAt > requestedAt) await sleeper(scheduledAt - requestedAt);

    let response;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      response = await fetchImpl(url, {
        ...fetchOptions,
        headers: { 'user-agent': userAgent, ...(fetchOptions.headers || {}) },
        signal: fetchOptions.signal || AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const retryable = response.status === 429 || (response.status >= 500 && response.status < 600);
      if (!retryable || attempt === RETRY_DELAYS_MS.length) break;
      await wait(RETRY_DELAYS_MS[attempt]);
    }

    if (!response.ok) throw new AdapterError(`HTTP ${response.status} for ${new URL(url).origin}`, 'HTTP_ERROR');
    const body = await response.text();
    const result = {
      body,
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
    };
    if (shouldCache) await writeCache('http', url, result);
    return result;
  }

  async function getRobots(url) {
    const origin = new URL(url).origin;
    if (!robotsByOrigin.has(origin)) {
      const robotsUrl = new URL('/robots.txt', origin).toString();
      const cached = await readCache('robots', origin);
      if (cached) {
        robotsByOrigin.set(origin, cached.body);
      } else {
        try {
          const response = await requestPublic(robotsUrl, { skipRobots: true });
          const body = response.body.toString('utf8');
          await writeCache('robots', origin, { ...response, body });
          robotsByOrigin.set(origin, body);
        } catch {
          throw new RobotsUnavailableError(origin);
        }
      }
    }
    return robotsByOrigin.get(origin);
  }

  async function assertPublicUrlAllowed(url) {
    const parsed = publicUrl(url);
    await resolvePublicAddress(parsed);
    const robots = await getRobots(parsed.href);
    if (!isAllowedByRobots(parsed.href, robots, userAgent)) throw new RobotsDeniedError(parsed.href);
  }

  async function resolvePublicAddress(parsed) {
    let addresses;
    try {
      addresses = await lookupAll(parsed.hostname, lookup);
    } catch {
      throw new AdapterError(`Public host cannot be resolved: ${parsed.hostname}`, 'PUBLIC_URL_UNSAFE');
    }
    const publicAddresses = addresses.filter(({ address }) => !isPrivateOrReservedAddress(address));
    if (!publicAddresses.length) {
      throw new AdapterError(`Public host is not safe to access: ${parsed.hostname}`, 'PUBLIC_URL_UNSAFE');
    }
    return publicAddresses[0];
  }

  function pinLookup({ address, family }) {
    return (_hostname, _options, callback) => callback(null, address, family);
  }

  async function requestPublic(url, { skipRobots = false, validateRedirect = () => {} } = {}) {
    let current = publicUrl(url);
    for (let redirects = 0; redirects <= MAX_PUBLIC_REDIRECTS; redirects += 1) {
      const address = await resolvePublicAddress(current);
      if (!skipRobots) {
        const robots = await getRobots(current.href);
        if (!isAllowedByRobots(current.href, robots, userAgent)) throw new RobotsDeniedError(current.href);
      }
      const response = await publicRequestImpl(current.href, {
        headers: { 'user-agent': userAgent, 'accept-encoding': 'identity' },
        lookup: pinLookup(address),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const location = response.headers?.location;
      if (response.status >= 300 && response.status < 400 && location) {
        if (redirects === MAX_PUBLIC_REDIRECTS) throw new AdapterError('Public page exceeded redirect limit', 'PUBLIC_REDIRECT_DENIED');
        current = publicUrl(new URL(location, current));
        validateRedirect(current.href);
        continue;
      }
      if (response.status < 200 || response.status >= 400) {
        throw new AdapterError(`HTTP ${response.status} for ${current.origin}`, 'HTTP_ERROR');
      }
      return { ...response, url: current.href };
    }
    throw new AdapterError('Public page exceeded redirect limit', 'PUBLIC_REDIRECT_DENIED');
  }

  return { request, requestPublic, getRobots, assertPublicUrlAllowed };
}

function publicCandidate(platform, product, url, ogImage) {
  const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers || {};
  const productImages = Array.isArray(product.image) ? product.image : [product.image].filter(Boolean);
  const properties = Array.isArray(product.additionalProperty) ? product.additionalProperty : [];
  const images = [...productImages, ogImage]
    .filter(Boolean)
    .map((image) => ({ url: typeof image === 'string' ? image : image.url, alt: product.name || '' }))
    .filter((image) => image.url);
  return {
    platform,
    sourceId: String(product.sku || product.mpn || product.productID || url),
    sourceUrl: url,
    capturedAt: new Date().toISOString(),
    title: product.name || '',
    sku: product.sku || undefined,
    category: String(product.category || product.name || platform),
    price: Number(offer.price),
    currency: offer.priceCurrency || undefined,
    availability: offer.availability || undefined,
    specifications: Object.fromEntries(properties.map((property) => [property.name || property.propertyID || 'Property', String(property.value || '')])),
    materials: Array.isArray(product.material) ? product.material.map(String) : product.material ? [String(product.material)] : [],
    variants: [],
    images: images.filter((image, index, array) => array.findIndex((candidate) => candidate.url === image.url) === index),
    sourceMethod: 'public-page',
  };
}

async function spacePublicRequests(context) {
  const delay = context.config?.platformRequestSpacingMs || 0;
  const clock = context.publicRequestClock || (context.publicRequestClock = { lastAt: 0 });
  const remaining = delay - (Date.now() - clock.lastAt);
  if (remaining > 0) await wait(remaining);
  clock.lastAt = Date.now();
}

async function openPublicPage(browser, url, context, client, { platform, searchOrigin, requireProductUrl = false } = {}) {
  await spacePublicRequests(context);
  const page = await browser.newPage({ userAgent: USER_AGENT });
  const permittedOrigin = searchOrigin || new URL(url).origin;
  let blockedNavigationError = null;
  let fetchedResponse = null;
  try {
    await page.route('**/*', async (route) => {
      const request = route.request();
      const isMainDocument = request.isNavigationRequest()
        && request.resourceType() === 'document'
        && request.frame() === page.mainFrame();
      if (!isMainDocument) {
        await route.abort('blockedbyclient');
        return;
      }

      try {
        const targetUrl = request.url();
        assertMarketplaceRedirect(platform, targetUrl, permittedOrigin, requireProductUrl);
        fetchedResponse = await client.requestPublic(targetUrl, {
          validateRedirect: (redirectUrl) => assertMarketplaceRedirect(platform, redirectUrl, permittedOrigin, requireProductUrl),
        });
        await route.fulfill({
          status: fetchedResponse.status,
          headers: fetchedResponse.headers,
          body: fetchedResponse.body,
        });
      } catch (error) {
        blockedNavigationError = error;
        await route.abort('blockedbyclient');
      }
    });

    let response;
    try {
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: REQUEST_TIMEOUT_MS });
    } catch (error) {
      if (blockedNavigationError) throw blockedNavigationError;
      throw error;
    }
    if (blockedNavigationError) throw blockedNavigationError;
    const title = await page.title();
    const body = await page.locator('body').innerText({ timeout: 5_000 });
    if (!response || !fetchedResponse || fetchedResponse.status >= 400 || /captcha|sign in|log in|access denied|unusual traffic/i.test(`${title} ${body}`)) {
      throw new AdapterError(`Public ${new URL(url).origin} page requires access or verification`, 'PUBLIC_ACCESS_DENIED');
    }
    return page;
  } catch (error) {
    await page.close();
    throw error;
  }
}

function isMarketplaceProductUrl(platform, href, searchOrigin) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.origin !== searchOrigin) return false;
  const patterns = {
    amazon: /\/(?:dp|gp\/product)\//,
    ebay: /^\/itm\//,
    etsy: /^\/listing\//,
  };
  return patterns[platform]?.test(url.pathname) || false;
}

async function searchPublicMarketplace({ platform, query, context, client, searchUrl }) {
  let chromium;
  try {
    ({ chromium } = require('playwright'));
  } catch {
    throw new AdapterError('Playwright is required for public marketplace fallback', 'PLAYWRIGHT_UNAVAILABLE');
  }
  const browser = await chromium.launch({ headless: true });
  try {
    const searchOrigin = new URL(searchUrl).origin;
    const searchPage = await openPublicPage(browser, searchUrl, context, client, {
      platform, searchOrigin, requireProductUrl: false,
    });
    const links = await searchPage.locator('a[href]').evaluateAll((anchors) => anchors
      .map((anchor) => anchor.href)
      .filter((href) => /^https:\/\//.test(href))
      .filter((href, index, list) => list.indexOf(href) === index));
    await searchPage.close();
    const candidates = [];
    for (const link of links
      .filter((href) => isMarketplaceProductUrl(platform, href, searchOrigin))
      .slice(0, context.config?.candidateLimitPerQuery ?? 10)) {
      const page = await openPublicPage(browser, link, context, client, {
        platform, searchOrigin, requireProductUrl: true,
      });
      const products = await page.evaluate(() => {
        const parse = (node) => {
          try { return JSON.parse(node.textContent || ''); } catch { return null; }
        };
        const values = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(parse).filter(Boolean);
        const flattened = values.flatMap((value) => Array.isArray(value) ? value : [value, ...(value['@graph'] || [])]);
        return flattened.filter((value) => value && (value['@type'] === 'Product' || value['@type']?.includes?.('Product')));
      });
      const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content').catch(() => null);
      await page.close();
      candidates.push(...products.map((product) => publicCandidate(platform, product, link, ogImage)));
    }
    if (!candidates.length) throw new AdapterError(`No structured product data found for ${platform} query "${query}"`, 'NO_STRUCTURED_DATA');
    return candidates;
  } finally {
    await browser.close();
  }
}

module.exports = {
  AdapterError,
  REQUEST_TIMEOUT_MS,
  USER_AGENT,
  RobotsDeniedError,
  RobotsUnavailableError,
  createHttpClient,
  isAllowedByRobots,
  isMarketplaceProductUrl,
  openPublicPage,
  parseRobots,
  publicCandidate,
  searchPublicMarketplace,
};
