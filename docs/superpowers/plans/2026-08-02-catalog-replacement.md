# Category-sourced Catalog Replacement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fictional product catalog and its images with source-backed catalog entries that match the six existing storefront categories.

**Architecture:** A rebuild run will discover candidates from only source adapters with an explicit API or open-content license, normalize each candidate into the existing product schema, and write an isolated review manifest. A transactional publisher will archive the current catalog and product images, then publish only candidates with a source URL, source license/provenance, and two validated distinct product images.

**Tech Stack:** Node.js, existing product-sourcing CLI, Sharp, Tesseract, Next.js static export, Wikimedia Commons Action API, optional Open Icecat/eBay/Amazon API adapters.

---

### Task 1: Make catalog replacement transactional

**Files:**
- Create: `scripts/catalog-rebuild/store.js`
- Create: `scripts/catalog-rebuild/__tests__/store.test.js`
- Modify: `scripts/product-sourcing/store.js`

- [ ] **Step 1: Write the failing test**

```js
test('publishCatalog atomically replaces products and images and restores the prior catalog', async () => {
  const run = await createRebuildRun(tempProject);
  await stageCatalog(run, [{ slug: 'real-telescope', images: ['/images/products/real-telescope-0.webp', '/images/products/real-telescope-1.webp'] }], stagedImages);
  await publishCatalog(run);
  assert.equal((await readProducts(tempProject))[0].slug, 'real-telescope');
  await restoreCatalog(run);
  assert.deepEqual(await readProducts(tempProject), originalProducts);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test scripts/catalog-rebuild/__tests__/store.test.js`

Expected: FAIL because `createRebuildRun` and `publishCatalog` do not exist.

- [ ] **Step 3: Write minimal implementation**

```js
async function publishCatalog(run) {
  await fs.rename(run.productsPath, run.productsBackupPath);
  await fs.rename(run.imagesPath, run.imagesBackupPath);
  await fs.rename(run.stagedProductsPath, run.productsPath);
  await fs.rename(run.stagedImagesPath, run.imagesPath);
  run.manifest.status = 'published';
  await writeManifest(run);
}
```

The implementation must create the backups before replacing either public target, compensate on a failed rename, and expose `restoreCatalog(run)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/catalog-rebuild/__tests__/store.test.js`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/catalog-rebuild/store.js scripts/catalog-rebuild/__tests__/store.test.js scripts/product-sourcing/store.js
git commit -m "feat: add transactional catalog replacement"
```

### Task 2: Normalize source-backed catalog items

**Files:**
- Create: `scripts/catalog-rebuild/normalize.js`
- Create: `scripts/catalog-rebuild/__tests__/normalize.test.js`
- Modify: `src/lib/types.ts`

- [ ] **Step 1: Write the failing test**

```js
test('normalizeSourceItem retains provenance and creates a safe storefront product', () => {
  const item = normalizeSourceItem(source, category, 1);
  assert.equal(item.sku, 'MEADE-LX90');
  assert.equal(item.category, 'telescope-accessories');
  assert.equal(item.sourceSnapshot.license, 'CC BY-SA 2.0');
  assert.equal(item.images.length, 2);
  assert.match(item.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test scripts/catalog-rebuild/__tests__/normalize.test.js`

Expected: FAIL because `normalizeSourceItem` does not exist.

- [ ] **Step 3: Write minimal implementation**

```js
function normalizeSourceItem(source, category, ordinal) {
  if (!source.sourceUrl || !source.license || source.images.length < 2) throw new RangeError('source is not publishable');
  return {
    id: `SRC-${String(ordinal).padStart(4, '0')}`,
    slug: slugify(source.title), sku: source.sku || source.sourceId,
    title: source.title, category, subcategory: source.subcategory,
    description: source.description, shortDescription: source.shortDescription,
    specifications: source.specifications, materials: source.materials || [], variants: source.variants || [],
    images: [], sourceUrl: source.sourceUrl, sourceSnapshot: source,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/catalog-rebuild/__tests__/normalize.test.js`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/catalog-rebuild/normalize.js scripts/catalog-rebuild/__tests__/normalize.test.js src/lib/types.ts
git commit -m "feat: normalize source-backed catalog items"
```

### Task 3: Add explicitly permitted source adapters

**Files:**
- Create: `scripts/catalog-rebuild/sources/wikimedia.js`
- Create: `scripts/catalog-rebuild/sources/index.js`
- Create: `scripts/catalog-rebuild/__tests__/sources.test.js`
- Modify: `scripts/product-sourcing/adapters/http.js`

- [ ] **Step 1: Write the failing test**

```js
test('Wikimedia adapter only returns commercially reusable images with attribution metadata', async () => {
  const results = await createWikimediaAdapter({ http: fixtureHttp }).search('Meade LX90');
  assert.equal(results.length, 1);
  assert.equal(results[0].license, 'CC BY-SA 2.0');
  assert.ok(results[0].attribution);
  assert.equal(results[0].images.every((image) => image.url.startsWith('https://upload.wikimedia.org/')), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test scripts/catalog-rebuild/__tests__/sources.test.js`

Expected: FAIL because `createWikimediaAdapter` does not exist.

- [ ] **Step 3: Write minimal implementation**

```js
const endpoint = 'https://commons.wikimedia.org/w/api.php';
const params = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', prop: 'imageinfo', iiprop: 'url|extmetadata' });
const allowed = new Set(['CC0', 'PDM', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY 3.0', 'CC BY-SA 3.0']);
```

Use only the fixed API origin, preserve file page URL, author, license, and attribution fields, and reject CC-NC/unknown licenses. Add Open Icecat and marketplace adapters only when their credentials are present; never fall back to a protected public HTML page.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/catalog-rebuild/__tests__/sources.test.js`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/catalog-rebuild/sources scripts/catalog-rebuild/__tests__/sources.test.js scripts/product-sourcing/adapters/http.js
git commit -m "feat: add licensed catalog source adapters"
```

### Task 4: Build candidates per storefront category

**Files:**
- Create: `scripts/catalog-rebuild/categories.js`
- Create: `scripts/catalog-rebuild/discover.js`
- Create: `scripts/catalog-rebuild/__tests__/discover.test.js`
- Modify: `src/lib/constants.ts`

- [ ] **Step 1: Write the failing test**

```js
test('discoverCatalog emits only candidates assigned to an existing storefront category', async () => {
  const result = await discoverCatalog({ sources: [fixtureSource] });
  assert.deepEqual([...new Set(result.entries.map((entry) => entry.category))], ['telescope-accessories']);
  assert.equal(result.entries[0].images.length >= 2, true);
  assert.ok(result.entries[0].provenance.license);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test scripts/catalog-rebuild/__tests__/discover.test.js`

Expected: FAIL because `discoverCatalog` does not exist.

- [ ] **Step 3: Write minimal implementation**

```js
const CATEGORY_QUERIES = {
  'stargazing-kits': ['telescope starter kit', 'planisphere kit'],
  'telescope-accessories': ['telescope eyepiece', 'telescope cleaning kit'],
  'stargazing-gear': ['planisphere', 'astronomy observing journal'],
  'space-decor': ['moon lamp', 'star chart print'],
  'storage-organization': ['telescope hard case', 'eyepiece storage case'],
  'kids-education': ['children astronomy kit', 'solar system learning kit'],
};
```

Require each candidate to be tagged with an existing category and subcategory, preserve query/source/creator/license in the manifest, and mark all new candidates as `review` until the two-image validator has accepted them.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/catalog-rebuild/__tests__/discover.test.js`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/catalog-rebuild/categories.js scripts/catalog-rebuild/discover.js scripts/catalog-rebuild/__tests__/discover.test.js src/lib/constants.ts
git commit -m "feat: discover products by storefront category"
```

### Task 5: Validate images and publish the new catalog

**Files:**
- Create: `scripts/catalog-rebuild/index.js`
- Create: `scripts/catalog-rebuild/__tests__/cli.test.js`
- Modify: `package.json`

- [ ] **Step 1: Write the failing test**

```js
test('rebuild publish refuses candidates without two validated distinct images', async () => {
  const result = await runRebuild(['publish'], { discover: async () => [{ images: [invalidImage] }] });
  assert.equal(result.published, 0);
  assert.equal(result.rejected[0].reason, 'two validated images required');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test scripts/catalog-rebuild/__tests__/cli.test.js`

Expected: FAIL because `runRebuild` does not exist.

- [ ] **Step 3: Write minimal implementation**

```js
if (command === 'discover') return writeReviewManifest(await discoverCatalog(context));
if (command === 'publish') {
  const accepted = await validateAndStage(reviewEntries, imageConfig);
  if (!accepted.length) throw new Error('no source-backed products passed validation');
  return publishCatalog(await stageCatalog(run, accepted));
}
```

Add `catalog:discover`, `catalog:review`, `catalog:publish`, and `catalog:rollback` package scripts. `publish` must build the static site and restore the archived catalog if the build fails.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/catalog-rebuild/__tests__/cli.test.js`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/catalog-rebuild/index.js scripts/catalog-rebuild/__tests__/cli.test.js package.json
git commit -m "feat: add category catalog rebuild CLI"
```

### Task 6: Verify source provenance and storefront output

**Files:**
- Modify: `src/data/products.json`
- Modify: `public/images/products/`
- Create: `output/catalog-rebuild/<run-id>/report.html`

- [ ] **Step 1: Run the review-only discovery command**

Run: `npm run catalog:discover`

Expected: A report containing every candidate’s product URL, author, license, category, SKU, and image validation decision; no public files changed.

- [ ] **Step 2: Review and publish only eligible records**

Run: `npm run catalog:publish`

Expected: The old `src/data/products.json` and `public/images/products/` are archived in the run backup, and every published product has two 400px+/30KB+ validated local images.

- [ ] **Step 3: Verify the storefront**

Run: `npm test && npm run lint && npx tsc --noEmit && npx next build`

Expected: all checks pass and no page references a missing product image.

- [ ] **Step 4: Commit**

```bash
git add src/data/products.json public/images/products output/catalog-rebuild
git commit -m "feat: replace catalog with sourced products"
```

## Self-review

- The transactional store prevents irreversible deletion before a replacement catalog passes validation.
- The normalizer retains the source URL, license, and creator rather than treating discovered media as owned inventory.
- Discovery is category-bound and cannot publish an image-only or wrong-category candidate.
- Publishing enforces the existing two-image, minimum-size, OCR, and perceptual-uniqueness checks.
- Build failure restores both products JSON and image files.
