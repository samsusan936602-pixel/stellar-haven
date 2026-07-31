const FILLER_WORDS = new Set([
  'a', 'an', 'and', 'for', 'of', 'the', 'with', 'premium', 'professional',
  'protective', 'padded', 'new', 'best', 'quality',
]);
const SINGULAR_S_TERMS = new Set([
  'analysis', 'atlas', 'axis', 'basis', 'bonus', 'bus', 'campus', 'cactus',
  'crisis', 'focus', 'gas', 'lens', 'news', 'oasis', 'status', 'thesis', 'virus',
]);

function readable(value) {
  return String(value || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularize(word) {
  const normalizedWord = String(word).toLowerCase();
  if (SINGULAR_S_TERMS.has(normalizedWord)) return word;
  if (word.endsWith('ies') && word.length > 3) return `${word.slice(0, -3)}y`;
  if (word.endsWith('sses')) return word.slice(0, -2);
  if (word.endsWith('ses')) {
    const esStem = word.slice(0, -2);
    const sStem = word.slice(0, -1);
    if (SINGULAR_S_TERMS.has(esStem.toLowerCase())) return esStem;
    return sStem.endsWith('se') ? sStem : esStem;
  }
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

const GENERIC_SPECIFICATION_KEYS = new Set([
  'color', 'colour', 'style', 'finish', 'pattern', 'design', 'appearance',
]);
const SPECIFIC_SPECIFICATION_KEYWORDS = [
  'capacity', 'dimension', 'size', 'length', 'width', 'height', 'diameter',
  'weight', 'magnification', 'power', 'compatible', 'compatibility', 'model',
];

function specificationScore(key, value) {
  const normalizedKey = readable(key).toLowerCase();
  const normalizedValue = readable(value);
  const wordCount = normalizedValue.split(' ').filter(Boolean).length;
  const isGeneric = GENERIC_SPECIFICATION_KEYS.has(normalizedKey);
  const isSpecific = SPECIFIC_SPECIFICATION_KEYWORDS.some((word) => normalizedKey.includes(word));
  const specificityTier = isSpecific ? 2 : isGeneric ? 0 : 1;

  // Tiering is deliberately stronger than the capped detail bonus: capacity and
  // dimensions must remain more informative than arbitrarily long style copy.
  return (specificityTier * 100)
    + (Math.min(wordCount, 5) * 10) + Math.min(normalizedValue.length, 50) / 10;
}

function firstUsefulSpecification(specifications) {
  if (!specifications || typeof specifications !== 'object') return '';
  return Object.entries(specifications)
    .map(([key, value], index) => ({
      value: readable(value),
      index,
      score: specificationScore(key, value),
    }))
    .filter((entry) => entry.value)
    .sort((left, right) => right.score - left.score || left.index - right.index)[0]?.value || '';
}

/**
 * Builds ordered, de-duplicated marketplace searches for a site product.
 *
 * @param {Record<string, unknown>} product
 * @returns {string[]}
 */
function buildQueries(product = {}) {
  const queries = [];
  const queryKeys = new Set();
  const add = (query) => {
    const normalized = readable(query);
    const key = normalized.toLowerCase();
    if (normalized && !queryKeys.has(key) && queries.length < 5) {
      queries.push(normalized);
      queryKeys.add(key);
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
    if (option) add(`${productType} ${option}`);
  }

  let tagCount = 0;
  for (const tag of product.tags || []) {
    const normalizedTag = readable(tag);
    if (!normalizedTag || tagCount >= 3) continue;
    const before = queries.length;
    add(`${title} ${normalizedTag}`);
    if (queries.length > before) tagCount += 1;
  }

  return queries;
}

module.exports = { buildQueries, coreProductType, readable, singularize };
