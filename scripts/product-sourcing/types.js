/**
 * A marketplace image associated with a sourced product.
 *
 * @typedef {object} SourceImage
 * @property {string} url
 * @property {string} [alt]
 * @property {boolean} [valid]
 * @property {string} [fingerprint]
 * @property {number} [width]
 * @property {number} [height]
 */

/**
 * A normalized product record returned by a marketplace adapter.
 *
 * @typedef {object} SourceCandidate
 * @property {string} platform
 * @property {string} sourceId
 * @property {string} sourceUrl
 * @property {string} capturedAt
 * @property {string} title
 * @property {string} category
 * @property {string} [sku]
 * @property {number} [price]
 * @property {string} [currency]
 * @property {string} [availability]
 * @property {Record<string, string>} specifications
 * @property {string[]} materials
 * @property {Array<{name: string, options: string[]}>} variants
 * @property {SourceImage[]} images
 * @property {'api'|'public-page'} [sourceMethod]
 */

/**
 * The deterministic outcome of comparing a source candidate to a product.
 *
 * @typedef {object} MatchResult
 * @property {number} score
 * @property {'publish'|'review'|'reject'} decision
 * @property {string[]} reasons
 */

/**
 * An immutable record of a product-sourcing run.
 *
 * @typedef {object} RunManifest
 * @property {string} runId
 * @property {string} createdAt
 * @property {string} status
 * @property {Array<Record<string, unknown>>} entries
 * @property {Array<Record<string, unknown>>} errors
 */

/**
 * Provenance retained when marketplace data is copied onto a site product.
 *
 * @typedef {object} ProductSnapshot
 * @property {string} platform
 * @property {string} sourceId
 * @property {string} sourceUrl
 * @property {string} capturedAt
 * @property {string} [currency]
 * @property {number} [price]
 * @property {string} [availability]
 * @property {'api'|'public-page'} [sourceMethod]
 */

module.exports = {};
