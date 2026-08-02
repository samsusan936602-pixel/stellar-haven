function clone(value) {
  return structuredClone(value);
}

function requiredText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Source item requires ${field}`);
  }
  return value;
}

function validateSourceUrl(value) {
  const sourceUrl = requiredText(value, 'sourceUrl');
  let parsed;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    throw new Error('Source item requires an HTTP(S) sourceUrl');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Source item requires an HTTP(S) sourceUrl');
  }
  return sourceUrl;
}

function textOrEmpty(value) {
  return typeof value === 'string' ? value : '';
}

function recordOrEmpty(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? clone(value) : {};
}

function stringListOrEmpty(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? clone(value) : [];
}

function variantsOrEmpty(value) {
  const valid = Array.isArray(value) && value.every((variant) => (
    variant
    && typeof variant === 'object'
    && typeof variant.name === 'string'
    && Array.isArray(variant.options)
    && variant.options.every((option) => typeof option === 'string')
  ));
  return valid ? clone(value) : [];
}

function toSafeSlug(title, ordinal) {
  const slug = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${slug || 'product'}-${String(ordinal).padStart(4, '0')}`;
}

function sourceSnapshot(source) {
  const snapshot = {};
  for (const field of [
    'source', 'platform', 'sourceId', 'sourceUrl', 'license', 'author', 'attribution',
    'query', 'apiSource', 'apiUrl', 'sourceMethod',
  ]) {
    if (source[field] !== undefined) {
      snapshot[field] = clone(source[field]);
    }
  }
  if (Array.isArray(source.images) && source.images.some((image) => image?.provenance)) {
    snapshot.images = clone(source.images);
  }
  return snapshot;
}

/**
 * Converts an attributable source record to the catalog shape used before image staging.
 *
 * @param {Record<string, unknown>} source
 * @param {string} category
 * @param {number} ordinal
 * @returns {Record<string, unknown>}
 */
function normalizeSourceItem(source, category, ordinal) {
  if (!source || typeof source !== 'object') {
    throw new Error('Source item is required');
  }

  validateSourceUrl(source.sourceUrl);
  requiredText(source.license, 'license');
  if (!Array.isArray(source.images) || source.images.length < 2) {
    throw new Error('Source item requires at least two images');
  }
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal > 9999) {
    throw new Error('ordinal must be a four-digit non-negative integer');
  }

  return {
    id: `SRC-${String(ordinal).padStart(4, '0')}`,
    slug: toSafeSlug(textOrEmpty(source.title), ordinal),
    sku: textOrEmpty(source.sku),
    sourceId: source.sourceId,
    title: textOrEmpty(source.title),
    category: textOrEmpty(category),
    subcategory: textOrEmpty(source.subcategory) || textOrEmpty(category),
    price: Number.isFinite(source.price) ? source.price : 0,
    description: textOrEmpty(source.description),
    shortDescription: textOrEmpty(source.shortDescription) || textOrEmpty(source.description),
    specifications: recordOrEmpty(source.specifications),
    materials: stringListOrEmpty(source.materials),
    variants: variantsOrEmpty(source.variants),
    images: [],
    tags: stringListOrEmpty(source.tags),
    sourceSnapshot: sourceSnapshot(source),
  };
}

module.exports = { normalizeSourceItem };
