const crypto = require('node:crypto');
const { AdapterError, createHttpClient, searchPublicMarketplace } = require('./http');

function hmac(key, value, encoding) {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest(encoding);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function formatAmazonTimestamp(now) {
  return now.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function signAmazonRequest({ accessKey, secret, region, host, body, now = new Date() }) {
  const amzDate = formatAmazonTimestamp(now);
  const date = amzDate.slice(0, 8);
  const service = 'ProductAdvertisingAPI';
  const canonicalHeaders = [
    'content-encoding:amz-1.0',
    'content-type:application/json; charset=utf-8',
    `host:${host}`,
    `x-amz-date:${amzDate}`,
    'x-amz-target:com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems',
  ].join('\n') + '\n';
  const signedHeaders = 'content-encoding;content-type;host;x-amz-date;x-amz-target';
  const canonicalRequest = ['POST', '/paapi5/searchitems', '', canonicalHeaders, signedHeaders, sha256(body)].join('\n');
  const credentialScope = `${date}/${region}/${service}/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256(canonicalRequest)}`;
  const dateKey = hmac(`AWS4${secret}`, date);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, service);
  const signingKey = hmac(serviceKey, 'aws4_request');
  const signature = hmac(signingKey, stringToSign, 'hex');
  return {
    'content-encoding': 'amz-1.0',
    'content-type': 'application/json; charset=utf-8',
    host,
    'x-amz-date': amzDate,
    'x-amz-target': 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems',
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

function amazonHostForRegion(region) {
  const hosts = {
    'eu-west-1': 'webservices.amazon.co.uk',
    'us-east-1': 'webservices.amazon.com',
    'us-west-2': 'webservices.amazon.com',
  };
  return hosts[region] || 'webservices.amazon.com';
}

function normalizeAmazonItem(item, sourceMethod = 'api') {
  const price = item.Offers?.Listings?.[0]?.Price || item.price || {};
  const images = item.Images?.Primary?.Large?.URL ? [item.Images.Primary.Large, ...(item.Images.Variants || [])] : (item.images || []);
  return {
    platform: 'amazon',
    sourceId: String(item.ASIN || item.asin || ''),
    sourceUrl: item.DetailPageURL || item.url || '',
    capturedAt: new Date().toISOString(),
    title: item.ItemInfo?.Title?.DisplayValue || item.title || '',
    sku: item.ASIN || item.asin || undefined,
    category: String(item.BrowseNodeInfo?.BrowseNodes?.[0]?.DisplayName || item.category || item.ItemInfo?.Title?.DisplayValue || 'Amazon'),
    price: Number(price.Amount || price.value),
    currency: price.Currency || price.currency || undefined,
    availability: item.Offers?.Listings?.[0]?.Availability?.Type || item.availability || undefined,
    specifications: Object.fromEntries((item.ItemInfo?.Features?.DisplayValues || []).map((value, index) => [`Feature ${index + 1}`, String(value)])),
    materials: [],
    variants: [],
    images: images.map((entry) => ({ url: entry.URL || entry.url, alt: item.ItemInfo?.Title?.DisplayValue || item.title || '' })).filter((entry) => entry.url),
    sourceMethod,
  };
}

function createAmazonAdapter({ env = process.env, http, cacheDir, publicSearch = searchPublicMarketplace } = {}) {
  const clientsByCacheDir = new Map();
  const getClient = (context) => {
    if (http) return http;
    const selectedCacheDir = context.cacheDir ?? context.runCacheDir ?? context.config?.cacheDir ?? cacheDir;
    if (!clientsByCacheDir.has(selectedCacheDir)) {
      clientsByCacheDir.set(selectedCacheDir, createHttpClient({ cacheDir: selectedCacheDir }));
    }
    return clientsByCacheDir.get(selectedCacheDir);
  };
  return {
    platform: 'amazon',
    async search(query, context = {}) {
      const candidateLimit = context.config?.candidateLimitPerQuery ?? 10;
      if (candidateLimit === 0) return [];
      const requestClient = getClient(context);
      const accessKey = env.AMAZON_PAAPI_ACCESS_KEY;
      const secret = env.AMAZON_PAAPI_SECRET_KEY;
      const partnerTag = env.AMAZON_PAAPI_PARTNER_TAG;
      const region = env.AMAZON_PAAPI_REGION;
      if (!accessKey || !secret || !partnerTag || !region) {
        return publicSearch({ platform: 'amazon', query, context, client: requestClient, searchUrl: `https://www.amazon.com/s?k=${encodeURIComponent(query)}` });
      }
      const host = amazonHostForRegion(region);
      const endpoint = `https://${host}/paapi5/searchitems`;
      const payload = {
        Keywords: query,
        PartnerTag: partnerTag,
        PartnerType: 'Associates',
        Marketplace: 'www.amazon.com',
        Resources: ['Images.Primary.Large', 'Images.Variants.Large', 'ItemInfo.Title', 'Offers.Listings.Price', 'BrowseNodeInfo.BrowseNodes'],
        ItemCount: candidateLimit,
      };
      // PA-API requires a signed request. Keep signing local and never log its authorization value.
      const body = JSON.stringify(payload);
      const headers = signAmazonRequest({ accessKey, secret, region, host, body });
      const response = await requestClient.request(endpoint, {
        method: 'POST',
        cache: false,
        spacingMs: context.config?.platformRequestSpacingMs ?? 0,
        headers,
        body,
      });
      const items = JSON.parse(response.body).SearchResult?.Items;
      if (!items) throw new AdapterError('Amazon PA API did not return search items', 'API_ERROR');
      const candidates = items.map((item) => normalizeAmazonItem(item));
      if (!candidates.length && context.disablePublicFallback !== true && context.allowPublicFallback !== false) {
        return publicSearch({ platform: 'amazon', query, context, client: requestClient, searchUrl: `https://www.amazon.com/s?k=${encodeURIComponent(query)}` });
      }
      return candidates;
    },
  };
}

module.exports = { createAmazonAdapter, normalizeAmazonItem, signAmazonRequest };
