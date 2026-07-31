# Product sourcing

This CLI discovers marketplace candidates for the existing catalog and stores each run under `output/product-sourcing/runs/<run-id>/`. It never bypasses CAPTCHA or login pages; if a source requires either, use that source's approved API or skip it.

Commands:

```sh
npm run products:discover
npm run products:sync
npm run products:review
npm run products:rollback -- <run-id>
```

`discover` is a dry run: it does not modify `src/data/products.json` or `public/images/products`. It writes `manifest.json`, `report.json`, and escaped `report.html` into its run directory. `sync --auto` stages images and only publishes `publish` decisions; it builds the site afterwards and restores the run automatically if the build fails. `review` rewrites JSON and HTML reports for the most recent run. `rollback` restores a named published run, then builds the static site to verify recovery.

Optional environment variables are `PROJECT_ROOT`, `PRODUCT_SOURCE_PUBLISH_THRESHOLD`, `PRODUCT_SOURCE_REVIEW_THRESHOLD`, `PRODUCT_SOURCE_MINIMUM_IMAGE_EDGE`, `PRODUCT_SOURCE_MINIMUM_IMAGE_BYTES`, `PRODUCT_SOURCE_MINIMUM_DISTINCT_IMAGES`, `PRODUCT_SOURCE_PLATFORM_REQUEST_SPACING_MS`, and `PRODUCT_SOURCE_CANDIDATE_LIMIT_PER_QUERY`. Marketplace credentials, when available, are `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `ETSY_API_KEY`, `AMAZON_PAAPI_ACCESS_KEY`, `AMAZON_PAAPI_SECRET_KEY`, `AMAZON_PAAPI_PARTNER_TAG`, and `AMAZON_PAAPI_REGION`.

Marketplace requests are spaced by `PRODUCT_SOURCE_PLATFORM_REQUEST_SPACING_MS` (1,250 ms by default) and cached per run. Do not lower it below a platform's stated limits. Credentials and Authorization headers are never written to reports or command output.

Run the local tests without network access:

```sh
node --test scripts/product-sourcing/__tests__/*.test.js
```
