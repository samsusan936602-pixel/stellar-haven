const { loadConfig } = require('./config');
const { coreProductType, readable, singularize } = require('./queries');

const IGNORED_TITLE_WORDS = new Set(['a', 'an', 'and', 'for', 'of', 'the', 'with', 'holds']);

function normalizedTokens(value) {
  return new Set(
    readable(value)
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(' ')
      .map(singularize)
      .filter((word) => word && !IGNORED_TITLE_WORDS.has(word)),
  );
}

function containsAll(candidateValue, expectedValue) {
  const expected = normalizedTokens(expectedValue);
  if (!expected.size) return false;
  const candidate = normalizedTokens(candidateValue);
  return [...expected].every((word) => candidate.has(word));
}

function tokenOverlap(candidateValue, expectedValue) {
  const expected = normalizedTokens(expectedValue);
  if (!expected.size) return 0;
  const candidate = normalizedTokens(candidateValue);
  const shared = [...expected].filter((word) => candidate.has(word)).length;
  return shared / expected.size;
}

function coverage(expectedEntries, candidateEntries) {
  if (!expectedEntries.length) return 0;
  const matches = expectedEntries.filter(([key, value]) => {
    const candidateValue = candidateEntries.find(([candidateKey]) =>
      readable(candidateKey).toLowerCase() === readable(key).toLowerCase(),
    )?.[1];
    return candidateValue !== undefined && containsAll(candidateValue, value);
  });
  return matches.length / expectedEntries.length;
}

function variantCoverage(productVariants = [], candidateVariants = []) {
  if (!productVariants.length) return 0;
  const matched = productVariants.filter((variant) => {
    const candidate = candidateVariants.find((item) =>
      readable(item?.name).toLowerCase() === readable(variant?.name).toLowerCase(),
    );
    const expectedOption = variant?.options?.[0];
    return candidate && expectedOption && (candidate.options || []).some((option) =>
      containsAll(option, expectedOption),
    );
  });
  return matched.length / productVariants.length;
}

function distinctValidFingerprints(images = []) {
  return new Set(
    images
      .filter((image) => image?.valid && typeof image.fingerprint === 'string' && image.fingerprint.trim())
      .map((image) => image.fingerprint.trim()),
  ).size;
}

/**
 * Scores a marketplace candidate against a product record.
 *
 * @param {Record<string, unknown>} product
 * @param {Record<string, unknown>} candidate
 * @param {Partial<ReturnType<typeof loadConfig>>} [overrides]
 * @returns {{score: number, decision: 'publish'|'review'|'reject', reasons: string[]}}
 */
function scoreCandidate(product = {}, candidate = {}, overrides = {}) {
  const config = { ...loadConfig(), ...overrides };
  const reasons = [];
  let score = 0;

  if (readable(product.category).toLowerCase() === readable(candidate.category).toLowerCase()
    && readable(product.category)) {
    score += 20;
    reasons.push('category matches');
  }

  const productType = coreProductType(product);
  const productTypeScore = Math.round(tokenOverlap(candidate.title, productType) * 20);
  if (productTypeScore) {
    score += productTypeScore;
    reasons.push('product type matches');
  }

  const titleScore = Math.round(tokenOverlap(candidate.title, product.title) * 25);
  if (titleScore) {
    score += titleScore;
    reasons.push('title tokens match');
  }

  const specificationCoverage = coverage(
    Object.entries(product.specifications || {}),
    Object.entries(candidate.specifications || {}),
  );
  const variantsCoverage = variantCoverage(product.variants, candidate.variants);
  const detailsScore = Math.round((specificationCoverage * 10) + (variantsCoverage * 10));
  if (detailsScore) {
    score += detailsScore;
    reasons.push('specifications or variants match');
  }

  const imageCount = distinctValidFingerprints(candidate.images);
  if (imageCount >= 2) {
    score += 15;
    reasons.push(`${imageCount} distinct valid images`);
  } else {
    reasons.push('fewer than two distinct valid images');
  }

  const hasMinimumImages = imageCount >= Math.max(2, config.minimumDistinctImages);
  const decision = score >= config.publishThreshold && hasMinimumImages
    ? 'publish'
    : score >= config.reviewThreshold
      ? 'review'
      : 'reject';

  return { score, decision, reasons };
}

module.exports = { scoreCandidate };
