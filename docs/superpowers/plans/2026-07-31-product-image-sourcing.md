# Product Image Sourcing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a provenance-preserving CLI that discovers marketplace products, matches them to Stellar Haven SKUs, validates two product images, safely syncs approved data, and can roll each run back.

**Architecture:** `scripts/product-sourcing/` is a CommonJS Node CLI that normalizes API and public-page results behind marketplace adapters. A pure scoring layer selects only high-confidence candidates; a transactional publisher stages transformed images and the rewritten product JSON before atomically publishing them, creating an immutable run manifest first.

**Tech Stack:** Node.js 24 `node:test`, native `fetch`, `sharp`, `cheerio`, Playwright, `tesseract.js`, Next.js static export, TypeScript product types.

---

## File structure

| Path | Responsibility |
| --- | --- |
| `scripts/product-sourcing/index.js` | Parse CLI commands and coordinate one sourcing run. |
| `scripts/product-sourcing/config.js` | Validate environment configuration, paths, platform limits, and acceptance thresholds. |
| `scripts/product-sourcing/types.js` | JSDoc contracts shared by adapters, scorer, publisher, and reports. |
| `scripts/product-sourcing/queries.js` | Build deduplicated marketplace search queries from a site product. |
| `scripts/product-sourcing/match.js` | Deterministic candidate scoring and publish/review/reject decisions. |
| `scripts/product-sourcing/adapters/http.js` | Throttled, cached public HTTP client and robots-aware response handling. |
| `scripts/product-sourcing/adapters/{amazon,ebay,etsy}.js` | Official API adapters plus public product-page normalization fallback. |
| `scripts/product-sourcing/images.js` | Download, decode, validate, perceptually dedupe, and WebP-transform product images. |
| `scripts/product-sourcing/store.js` | Stage data, write run manifests, publish atomically, and roll back a run. |
| `scripts/product-sourcing/report.js` | Write JSON and HTML run reports. |
| `scripts/product-sourcing/__tests__/*.test.js` | Unit and integration tests using fixture payloads and local image servers. |
| `src/lib/types.ts` | Add optional source snapshot and inventory properties to the frontend `Product` contract. |
| `package.json` | Add dependencies and four explicit product-sourcing commands. |
| `.gitignore` | Exclude downloaded caches, staging files, reports, and backups. |

### Task 1: Establish contracts, configuration, and test entry points

**Files:**
- Create: `scripts/product-sourcing/types.js`
- Create: `scripts/product-sourcing/config.js`
- Create: `scripts/product-sourcing/__tests__/config.test.js`
- Modify: `package.json`
- Modify: `.gitignore`

- [ ] **Step 1: Write the failing configuration tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../config');

test('loadConfig supplies the safe default thresholds and run paths', () => {
  const config = loadConfig({ PROJECT_ROOT: process.cwd() });
  assert.equal(config.publishThreshold, 85);
  assert.equal(config.reviewThreshold, 70);
  assert.equal(config.minimumImageEdge, 400);
  assert.equal(config.minimumImageBytes, 30 * 1024);
  assert.match(config.runsDir, /output[\\/]product-sourcing[\\/]runs$/);
});

test('loadConfig rejects a publish threshold below the review threshold', () => {
  assert.throws(
    () => loadConfig({ PROJECT_ROOT: process.cwd(), PRODUCT_SOURCE_PUBLISH_THRESHOLD: '60', PRODUCT_SOURCE_REVIEW_THRESHOLD: '70' }),
    /must be greater than or equal to review threshold/
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/config.test.js`  
Expected: FAIL with `Cannot find module '../config'`.

- [ ] **Step 3: Define the shared contracts and safe configuration**

Create `types.js` with JSDoc typedefs for `SourceCandidate`, `SourceImage`, `MatchResult`, `RunManifest`, and `ProductSnapshot`. A `SourceCandidate` must include `platform`, `sourceId`, `sourceUrl`, `capturedAt`, `title`, `sku`, `price`, `currency`, `availability`, `specifications`, `materials`, `variants`, and `images`.

Implement `loadConfig(env)` in `config.js` with these exact defaults:

```js
const defaults = {
  publishThreshold: 85,
  reviewThreshold: 70,
  minimumImageEdge: 400,
  minimumImageBytes: 30 * 1024,
  minimumDistinctImages: 2,
  platformRequestSpacingMs: 1250,
  candidateLimitPerQuery: 10,
};
```

Resolve all directories from `PROJECT_ROOT` (falling back to the repository root), create no directories in `loadConfig`, and reject non-integer scores, negative timing, thresholds outside `0..100`, or `publishThreshold < reviewThreshold`.

- [ ] **Step 4: Add CLI dependencies and scripts**

Install runtime dependencies:

```powershell
npm install cheerio sharp playwright tesseract.js
npx playwright install chromium
```

Add these exact `package.json` scripts:

```json
"products:discover": "node scripts/product-sourcing/index.js discover",
"products:sync": "node scripts/product-sourcing/index.js sync --auto",
"products:review": "node scripts/product-sourcing/index.js review",
"products:rollback": "node scripts/product-sourcing/index.js rollback"
```

Add `output/product-sourcing/` and `tmp/product-sourcing/` to `.gitignore`; neither reports nor downloaded marketplace files are source-controlled.

- [ ] **Step 5: Run the test to verify it passes**

Run: `node --test scripts/product-sourcing/__tests__/config.test.js`  
Expected: PASS, 2 tests.

- [ ] **Step 6: Commit**

```powershell
git add package.json package-lock.json .gitignore scripts/product-sourcing/types.js scripts/product-sourcing/config.js scripts/product-sourcing/__tests__/config.test.js
git commit -m "feat: add product sourcing configuration"
```

### Task 2: Generate marketplace queries and score normalized candidates

**Files:**
- Create: `scripts/product-sourcing/queries.js`
- Create: `scripts/product-sourcing/match.js`
- Create: `scripts/product-sourcing/__tests__/match.test.js`

- [ ] **Step 1: Write failing scoring tests with fixtures**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildQueries } = require('../queries');
const { scoreCandidate } = require('../match');

const product = {
  title: 'Premium Eyepiece Case', category: 'telescope-accessories', subcategory: 'lens-storage',
  description: 'Protective padded case for telescope eyepieces.',
  specifications: { Capacity: '6 eyepieces' }, variants: [{ name: 'Color', options: ['Black'] }],
};

test('buildQueries returns category, specification, and variant-aware terms', () => {
  assert.deepEqual(buildQueries(product).slice(0, 3), [
    'Premium Eyepiece Case telescope accessories',
    'telescope eyepiece case 6 eyepieces',
    'telescope eyepiece case black',
  ]);
});

test('scoreCandidate auto-publishes a matching candidate with two valid product images', () => {
  const result = scoreCandidate(product, {
    title: 'Premium Telescope Eyepiece Case - holds 6 eyepieces', category: 'telescope-accessories', platform: 'ebay',
    specifications: { Capacity: '6 eyepieces' }, variants: [{ name: 'Color', options: ['Black'] }],
    images: [{ valid: true, fingerprint: 'a' }, { valid: true, fingerprint: 'b' }],
  });
  assert.equal(result.decision, 'publish');
  assert.ok(result.score >= 85);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/match.test.js`  
Expected: FAIL with missing query and match modules.

- [ ] **Step 3: Implement deterministic query and decision logic**

`buildQueries(product)` returns unique, non-empty queries in this order: product title plus readable category, singularized core product type plus the most informative specification, core product type plus each first variant option, and title plus up to three tags. Restrict output to five queries.

`scoreCandidate(product, candidate, config)` calculates exactly these weighted components: category/product-type similarity (40), normalized title token overlap (25), matching specification/variant values (20), and distinct validated images (15). Return `{ score, decision, reasons }`, where `decision` is `publish`, `review`, or `reject` using the config thresholds. A candidate with fewer than two distinct valid image fingerprints must be `review` at most, regardless of score.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test scripts/product-sourcing/__tests__/match.test.js`  
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```powershell
git add scripts/product-sourcing/queries.js scripts/product-sourcing/match.js scripts/product-sourcing/__tests__/match.test.js
git commit -m "feat: score marketplace product candidates"
```

### Task 3: Implement marketplace adapters with source provenance

**Files:**
- Create: `scripts/product-sourcing/adapters/http.js`
- Create: `scripts/product-sourcing/adapters/ebay.js`
- Create: `scripts/product-sourcing/adapters/etsy.js`
- Create: `scripts/product-sourcing/adapters/amazon.js`
- Create: `scripts/product-sourcing/adapters/index.js`
- Create: `scripts/product-sourcing/__tests__/adapters.test.js`
- Create: `scripts/product-sourcing/__tests__/fixtures/ebay-search.json`
- Create: `scripts/product-sourcing/__tests__/fixtures/etsy-listings.json`

- [ ] **Step 1: Write failing adapter normalization tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeEbayItem } = require('../adapters/ebay');

test('normalizeEbayItem preserves source fields and marketplace images', () => {
  const candidate = normalizeEbayItem({ itemId: '123', title: 'Eyepiece Case', itemWebUrl: 'https://www.ebay.com/itm/123',
    price: { value: '39.99', currency: 'USD' }, image: { imageUrl: 'https://img.example/1.jpg' },
    additionalImages: [{ imageUrl: 'https://img.example/2.jpg' }] });
  assert.equal(candidate.platform, 'ebay');
  assert.equal(candidate.sourceId, '123');
  assert.equal(candidate.price, 39.99);
  assert.equal(candidate.images.length, 2);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/adapters.test.js`  
Expected: FAIL with `Cannot find module '../adapters/ebay'`.

- [ ] **Step 3: Implement API-first adapters and public-page fallback**

The adapter interface is `search(query, context)` and returns normalized candidates only. eBay uses `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET` to request an OAuth client token, then calls the Browse API; Etsy uses `ETSY_API_KEY` and the v3 listings API; Amazon uses `AMAZON_PAAPI_ACCESS_KEY`, `AMAZON_PAAPI_SECRET_KEY`, `AMAZON_PAAPI_PARTNER_TAG`, and `AMAZON_PAAPI_REGION` for Product Advertising API requests.

If the required credentials are absent, adapters may use Playwright to open only public search and product URLs at the configured request interval, extract JSON-LD plus `og:image`, and return `sourceMethod: 'public-page'`. Before opening a public page, `http.js` fetches and caches the origin's `robots.txt` and refuses paths disallowed for `StellarHavenProductSourcing`. If a page presents CAPTCHA, login, denied access, or no structured product data, return a per-query adapter error; do not retry using a proxy or bypass mechanism.

`http.js` must cache successful GET responses by SHA-256 URL in the run cache, use `AbortSignal.timeout(15_000)`, retry HTTP 429/5xx at most twice with 2-second then 4-second delays, and never log authorization headers.

- [ ] **Step 4: Run the adapter test suite**

Run: `node --test scripts/product-sourcing/__tests__/adapters.test.js`  
Expected: PASS, 1 test. The test must have no external network dependency.

- [ ] **Step 5: Commit**

```powershell
git add scripts/product-sourcing/adapters scripts/product-sourcing/__tests__/adapters.test.js scripts/product-sourcing/__tests__/fixtures
git commit -m "feat: add marketplace sourcing adapters"
```

### Task 4: Validate, deduplicate, and transform images in staging

**Files:**
- Create: `scripts/product-sourcing/images.js`
- Create: `scripts/product-sourcing/__tests__/images.test.js`
- Create: `scripts/product-sourcing/__tests__/fixtures/product-valid.png`
- Create: `scripts/product-sourcing/__tests__/fixtures/product-small.png`

- [ ] **Step 1: Write failing image acceptance tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { inspectImage, selectGallery } = require('../images');

test('inspectImage rejects an undersized image', async () => {
  const image = await inspectImage(path.join(__dirname, 'fixtures', 'product-small.png'), { minimumImageEdge: 400, minimumImageBytes: 1 });
  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /minimum edge/);
});

test('selectGallery requires two distinct validated image fingerprints', () => {
  assert.equal(selectGallery([{ valid: true, fingerprint: 'same' }, { valid: true, fingerprint: 'same' }], 2).length, 0);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/images.test.js`  
Expected: FAIL with missing image module.

- [ ] **Step 3: Implement staging-only image processing**

Use `sharp` to decode from bytes rather than trusting file extension. `inspectImage` returns decoded format, dimensions, byte count, SHA-256, a 16×16 grayscale dHash fingerprint, edge-background uniformity, text detection result, and explicit validation reasons. Reject decode failures, files below 30KB, minimum edge below 400px, aspect ratio outside `0.5..2.0`, non-uniform edge backgrounds, images with a perceptual distance of at most 4 from an already selected image, and watermark-like OCR text. Allow text only for the `star-maps`, `journals`, `star-charts`, `learning-tools`, and `classroom-style` subcategories because printed content is intrinsic to those products.

`downloadAndStage(url, destination, config)` accepts only `http:` or `https:`, follows at most five redirects, requires an `image/*` content type, enforces a 15MB response limit, and writes only inside the current run staging directory. `writeGallery` uses `sharp` to contain each accepted image within a 1600×1600 white canvas and saves WebP quality 88 to the staged `{slug}-0.webp` and `{slug}-1.webp` paths.

- [ ] **Step 4: Run the image test suite**

Run: `node --test scripts/product-sourcing/__tests__/images.test.js`  
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```powershell
git add scripts/product-sourcing/images.js scripts/product-sourcing/__tests__/images.test.js scripts/product-sourcing/__tests__/fixtures
git commit -m "feat: validate and transform sourced product images"
```

### Task 5: Add transactional storage, product snapshots, and rollback

**Files:**
- Create: `scripts/product-sourcing/store.js`
- Create: `scripts/product-sourcing/__tests__/store.test.js`
- Modify: `src/lib/types.ts`

- [ ] **Step 1: Write failing publish and rollback tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { applyCandidate, restoreRun } = require('../store');

test('applyCandidate preserves id and slug while copying the source snapshot', () => {
  const updated = applyCandidate({ id: 'prod_1', slug: 'eyepiece-case', title: 'Old', images: [] }, {
    platform: 'ebay', sourceUrl: 'https://www.ebay.com/itm/123', sourceId: '123', capturedAt: '2026-07-31T00:00:00.000Z',
    title: 'New Case', sku: 'ABC', price: 39.99, currency: 'USD', availability: 'in_stock', specifications: {}, materials: [], variants: [],
  }, ['/images/products/eyepiece-case-0.webp', '/images/products/eyepiece-case-1.webp']);
  assert.equal(updated.id, 'prod_1');
  assert.equal(updated.slug, 'eyepiece-case');
  assert.equal(updated.sourceSnapshot.sourceId, '123');
  assert.equal(updated.images.length, 2);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/store.test.js`  
Expected: FAIL with missing store module.

- [ ] **Step 3: Implement snapshots, atomic publish, and rollback**

`applyCandidate` copies only `title`, `sku`, `price`, `specifications`, `materials`, `variants`, and an `inventoryStatus` string from the candidate. It retains `id`, `slug`, category assignment, editorial description, ratings, tags, badge, and featured state. It writes an exact `sourceSnapshot` object containing platform, source ID, source URL, capture time, currency, price, availability, and source method.

`createRun`, `stageProductUpdate`, and `publishRun` must write `manifest.json` before altering public files. Copy affected original product images and `products.json` to `backup/`; write the JSON replacement and WebPs under `staging/`; then rename staged files into place. `restoreRun(runId)` reads that manifest, restores backups, and rejects run IDs containing path separators.

Extend `Product` in `src/lib/types.ts` with optional `sourceSnapshot` and `inventoryStatus`; make `sourceUrl` optional because old fake URLs have been removed.

- [ ] **Step 4: Run the storage tests and TypeScript check**

Run: `node --test scripts/product-sourcing/__tests__/store.test.js; npx tsc --noEmit`  
Expected: PASS, 1 test and TypeScript exits 0.

- [ ] **Step 5: Commit**

```powershell
git add scripts/product-sourcing/store.js scripts/product-sourcing/__tests__/store.test.js src/lib/types.ts
git commit -m "feat: publish sourced products transactionally"
```

### Task 6: Add reports and the command orchestrator

**Files:**
- Create: `scripts/product-sourcing/report.js`
- Create: `scripts/product-sourcing/index.js`
- Create: `scripts/product-sourcing/__tests__/report.test.js`
- Create: `scripts/product-sourcing/README.md`

- [ ] **Step 1: Write failing report test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { renderHtmlReport } = require('../report');

test('renderHtmlReport escapes marketplace titles and includes decision counts', () => {
  const html = renderHtmlReport({ runId: 'run-1', entries: [{ slug: 'x', decision: 'review', score: 78, title: '<unsafe>' }] });
  assert.match(html, /&lt;unsafe&gt;/);
  assert.match(html, /Review: 1/);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/report.test.js`  
Expected: FAIL with missing report module.

- [ ] **Step 3: Implement commands and failure isolation**

`index.js` accepts only `discover`, `sync --auto`, `review`, and `rollback <run-id>`; reject all other command combinations with usage text and exit code 2. `discover` never writes `products.json` or `public/images/products`. `sync --auto` runs discovery, image staging, and `publishRun` only for `publish` decisions; it invokes `npx next build` after publishing and calls `restoreRun` on a nonzero build result. `review` writes `report.json` and escaped `report.html` for the latest run. `rollback` restores the named run and runs `npx next build` to verify recovery.

Wrap each product and adapter call individually, append `{ slug, platform, error: { name, message } }` to the manifest, and continue processing remaining products. Never print API secrets or complete HTTP authorization headers.

Document required environment variables, rate-limit behavior, dry-run expectation, output locations, commands, and the rule that CAPTCHA/login pages are not bypassed.

- [ ] **Step 4: Run the report test suite**

Run: `node --test scripts/product-sourcing/__tests__/report.test.js`  
Expected: PASS, 1 test.

- [ ] **Step 5: Commit**

```powershell
git add scripts/product-sourcing/report.js scripts/product-sourcing/index.js scripts/product-sourcing/README.md scripts/product-sourcing/__tests__/report.test.js
git commit -m "feat: add product sourcing CLI and reports"
```

### Task 7: Verify safe discovery, publish simulation, and static export

**Files:**
- Modify: `scripts/product-sourcing/__tests__/store.test.js`
- Modify: `scripts/product-sourcing/README.md`

- [ ] **Step 1: Add an end-to-end dry-run test using a fixture adapter**

```js
test('discover records a review candidate without changing source product data', async () => {
  const before = await fs.promises.readFile(productsPath, 'utf8');
  const result = await runDiscover({ productsPath, adapters: [fixtureAdapter], outputDir });
  const after = await fs.promises.readFile(productsPath, 'utf8');
  assert.equal(after, before);
  assert.equal(result.entries[0].decision, 'review');
});
```

- [ ] **Step 2: Run the new test to verify it fails**

Run: `node --test scripts/product-sourcing/__tests__/store.test.js`  
Expected: FAIL until the orchestration function accepts injected fixture adapters and product paths.

- [ ] **Step 3: Implement dependency injection required by the test**

Export `runDiscover` from `index.js`. It must accept `productsPath`, `outputDir`, `adapters`, and `config` overrides used only by tests; command-line execution continues to use `loadConfig()` and real adapters. Use the injected fixture adapter without making an HTTP request. Update the README with the exact test command.

- [ ] **Step 4: Run all sourcing tests, lint, and build**

Run: `node --test scripts/product-sourcing/__tests__/*.test.js; npm run lint; npx next build`  
Expected: all tests pass, ESLint reports 0 errors, and Next.js completes the static export.

- [ ] **Step 5: Perform a non-destructive discovery smoke test**

Run: `npm run products:discover`  
Expected: a timestamped run directory contains `manifest.json`, `report.json`, and `report.html`; `git diff -- src/data/products.json public/images/products` is empty.

- [ ] **Step 6: Commit**

```powershell
git add scripts/product-sourcing/__tests__/store.test.js scripts/product-sourcing/README.md
git commit -m "test: verify product sourcing dry run"
```

## Plan self-review

- Spec coverage: Tasks 1–3 cover source API/page discovery and throttling; Tasks 2 and 4 cover confidence and image quality; Task 5 covers product synchronization, backups, and rollback; Task 6 covers CLI/reporting/error isolation/build rollback; Task 7 validates dry-run, lint, and static export.
- Placeholder scan: no deferred requirements, undefined functions, or ambiguous validation rules remain.
- Type consistency: all adapter output uses `SourceCandidate`; all scoring output uses `MatchResult`; `sourceSnapshot` and `inventoryStatus` are introduced in the store task before frontend type verification.
