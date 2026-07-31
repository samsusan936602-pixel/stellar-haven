const { AdapterError, createHttpClient, searchPublicMarketplace } = require('./http');

function image(url, alt) {
  return url ? { url, alt } : null;
}

function normalizeEbayItem(item, sourceMethod = 'api') {
  const images = [
    image(item.image?.imageUrl, item.title),
    ...(item.additionalImages || []).map((entry) => image(entry.imageUrl, item.title)),
  ].filter(Boolean);
  const category = item.categories?.[0]?.categoryName || item.categoryPath || item.title || 'eBay';

  return {
    platform: 'ebay',
    sourceId: String(item.itemId || item.item_id || ''),
    sourceUrl: item.itemWebUrl || item.item_web_url || '',
    capturedAt: new Date().toISOString(),
    title: item.title || '',
    sku: item.sku || item.itemId || undefined,
    category: String(category),
    price: Number(item.price?.value),
    currency: item.price?.currency || undefined,
    availability: item.availabilityStatus || item.itemStatus || undefined,
    specifications: Object.fromEntries((item.localizedAspects || []).map((aspect) => [aspect.name, (aspect.value || aspect.valueName || '').toString()])),
    materials: [],
    variants: [],
    images,
    sourceMethod,
  };
}

function createEbayAdapter({ env = process.env, http, cacheDir, publicSearch = searchPublicMarketplace } = {}) {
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
    platform: 'ebay',
    async search(query, context = {}) {
      const candidateLimit = context.config?.candidateLimitPerQuery ?? 10;
      if (candidateLimit === 0) return [];
      const requestClient = getClient(context);
      const clientId = env.EBAY_CLIENT_ID;
      const clientSecret = env.EBAY_CLIENT_SECRET;
      if (!clientId || !clientSecret) {
        return publicSearch({ platform: 'ebay', query, context, client: requestClient, searchUrl: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}` });
      }

      const tokenResponse = await requestClient.request('https://api.ebay.com/identity/v1/oauth2/token', {
        method: 'POST',
        cache: false,
        spacingMs: context.config?.platformRequestSpacingMs ?? 0,
        headers: {
          authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
      });
      const token = JSON.parse(tokenResponse.body).access_token;
      if (!token) throw new AdapterError('eBay OAuth response did not include an access token', 'AUTH_ERROR');
      const url = new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');
      url.searchParams.set('q', query);
      url.searchParams.set('limit', String(candidateLimit));
      const response = await requestClient.request(url.toString(), {
        spacingMs: context.config?.platformRequestSpacingMs ?? 0,
        headers: { authorization: `Bearer ${token}` },
      });
      const candidates = (JSON.parse(response.body).itemSummaries || []).map((item) => normalizeEbayItem(item));
      if (!candidates.length && context.disablePublicFallback !== true && context.allowPublicFallback !== false) {
        return publicSearch({ platform: 'ebay', query, context, client: requestClient, searchUrl: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}` });
      }
      return candidates;
    },
  };
}

module.exports = { createEbayAdapter, normalizeEbayItem };
