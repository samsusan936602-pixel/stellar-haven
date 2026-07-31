const { createHttpClient, searchPublicMarketplace } = require('./http');

function normalizeEtsyListing(listing, sourceMethod = 'api') {
  const priceValue = listing.price?.amount !== undefined
    ? Number(listing.price.amount) / Number(listing.price.divisor || 1)
    : Number(listing.price);
  const imageEntries = listing.images || listing.listing_images || [];
  const category = listing.taxonomy_path?.at(-1) || listing.category_name || listing.title || 'Etsy';
  return {
    platform: 'etsy',
    sourceId: String(listing.listing_id || listing.listingId || ''),
    sourceUrl: listing.url || `https://www.etsy.com/listing/${listing.listing_id}`,
    capturedAt: new Date().toISOString(),
    title: listing.title || '',
    sku: listing.sku || undefined,
    category: String(category),
    price: priceValue,
    currency: listing.price?.currency_code || listing.currency_code || listing.currency || undefined,
    availability: listing.state || listing.availability || undefined,
    specifications: Object.fromEntries((listing.attributes || []).map((attribute) => [attribute.name || attribute.property_name, String(attribute.value || attribute.values?.join(', ') || '')])),
    materials: (listing.materials || []).map(String),
    variants: (listing.variations || []).map((variation) => ({ name: variation.property_name || variation.name, options: (variation.values || []).map((value) => String(value.value || value)) })),
    images: imageEntries.map((entry) => ({ url: entry.url_fullxfull || entry.url_570xN || entry.url, alt: listing.title || '' })).filter((entry) => entry.url),
    sourceMethod,
  };
}

function createEtsyAdapter({ env = process.env, http, cacheDir, publicSearch = searchPublicMarketplace } = {}) {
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
    platform: 'etsy',
    async search(query, context = {}) {
      const candidateLimit = context.config?.candidateLimitPerQuery ?? 10;
      if (candidateLimit === 0) return [];
      const requestClient = getClient(context);
      if (!env.ETSY_API_KEY) {
        return publicSearch({ platform: 'etsy', query, context, client: requestClient, searchUrl: `https://www.etsy.com/search?q=${encodeURIComponent(query)}` });
      }
      const url = new URL('https://openapi.etsy.com/v3/application/listings/active');
      url.searchParams.set('keywords', query);
      url.searchParams.set('limit', String(candidateLimit));
      url.searchParams.set('includes', 'Images');
      const response = await requestClient.request(url.toString(), {
        spacingMs: context.config?.platformRequestSpacingMs ?? 0,
        headers: { 'x-api-key': env.ETSY_API_KEY },
      });
      const candidates = (JSON.parse(response.body).results || []).map((listing) => normalizeEtsyListing(listing));
      if (!candidates.length && context.disablePublicFallback !== true && context.allowPublicFallback !== false) {
        return publicSearch({ platform: 'etsy', query, context, client: requestClient, searchUrl: `https://www.etsy.com/search?q=${encodeURIComponent(query)}` });
      }
      return candidates;
    },
  };
}

module.exports = { createEtsyAdapter, normalizeEtsyListing };
