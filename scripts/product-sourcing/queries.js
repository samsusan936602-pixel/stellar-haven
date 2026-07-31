const FILLER_WORDS = new Set([
  'a', 'an', 'and', 'for', 'of', 'the', 'with', 'premium', 'professional',
  'protective', 'padded', 'new', 'best', 'quality',
]);

function readable(value) {
  return String(value || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularize(word) {
  if (word.endsWith('ies') && word.length > 3) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ses')) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function coreProductType(product) {
  const titleWords = readable(product.title)
    .toLowerCase()
    .split(' ')
    .map(singularize)
    .filter((word) => word && !FILLER_WORDS.has(word));
  const categoryWords = readable(product.category).toLowerCase().split(' ').filter(Boolean);
  const domain = categoryWords[0];

  if (domain && !titleWords.includes(domain)) titleWords.unshift(domain);
  return titleWords.join(' ');
}

function firstUsefulSpecification(specifications) {
  if (!specifications || typeof specifications !== 'object') return '';
  return Object.values(specifications)
    .map(readable)
    .find(Boolean) || '';
}

/**
 * Builds ordered, de-duplicated marketplace searches for a site product.
 *
 * @param {Record<string, unknown>} product
 * @returns {string[]}
 */
function buildQueries(product = {}) {
  const queries = [];
  const add = (query) => {
    const normalized = readable(query);
    if (normalized && !queries.includes(normalized) && queries.length < 5) {
      queries.push(normalized);
    }
  };

  const title = readable(product.title);
  const category = readable(product.category);
  const productType = coreProductType(product);

  add(`${title} ${category}`);

  const specification = firstUsefulSpecification(product.specifications);
  add(`${productType} ${specification}`);

  for (const variant of product.variants || []) {
    const option = readable(variant?.options?.[0]).toLowerCase();
    add(`${productType} ${option}`);
  }

  for (const tag of (product.tags || []).slice(0, 3)) {
    add(`${title} ${readable(tag)}`);
  }

  return queries;
}

module.exports = { buildQueries, coreProductType, readable, singularize };
