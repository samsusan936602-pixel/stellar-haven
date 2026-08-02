const test = require('node:test');
const assert = require('node:assert/strict');

const { createSourceAdapters } = require('../sources');
const { createWikimediaAdapter } = require('../sources/wikimedia');
const { normalizeSourceItem } = require('../normalize');

function metadata(value) {
  return { value };
}

function page(title, url, license, author) {
  return {
    title,
    imageinfo: [{
      url,
      extmetadata: {
        LicenseShortName: metadata(license),
        Artist: metadata(author),
      },
    }],
  };
}

test('Wikimedia adapter returns only commercially reusable distinct upload images with provenance', async () => {
  const requests = [];
  const http = {
    async request(url) {
      requests.push(String(url));
      return {
        body: JSON.stringify({
          query: {
            pages: {
              1: page('File:Meade LX90 one.jpg', 'https://upload.wikimedia.org/wikipedia/commons/a/a1/lx90-one.jpg', 'CC BY-SA 4.0', 'Alice Example'),
              2: page('File:Meade LX90 two.jpg', 'https://upload.wikimedia.org/wikipedia/commons/b/b2/lx90-two.jpg', 'CC BY 4.0', 'Bob Example'),
              3: page('File:Meade LX90 NC.jpg', 'https://upload.wikimedia.org/wikipedia/commons/c/c3/lx90-nc.jpg', 'CC BY + NC/ND', 'No Commerce'),
              4: page('File:Meade LX90 unknown.jpg', 'https://upload.wikimedia.org/wikipedia/commons/d/d4/lx90-unknown.jpg', 'All rights reserved', 'Unknown'),
              5: page('File:Meade LX90 duplicate.jpg', 'https://upload.wikimedia.org/wikipedia/commons/a/a1/lx90-one.jpg', 'CC0', 'Alice Example'),
              6: page('File:Meade LX90 unsafe.jpg', 'http://upload.wikimedia.org/wikipedia/commons/e/e5/lx90-unsafe.jpg', 'CC0', 'Unsafe'),
            },
          },
        }),
      };
    },
  };

  const results = await createWikimediaAdapter({ http }).search('Meade LX90');

  assert.equal(results.length, 1);
  assert.equal(results[0].source, 'Wikimedia Commons');
  assert.equal(results[0].query, 'Meade LX90');
  assert.equal(results[0].apiSource, 'https://commons.wikimedia.org/w/api.php');
  assert.match(results[0].apiUrl, /^https:\/\/commons\.wikimedia\.org\/w\/api\.php\?/);
  assert.equal(results[0].sourceUrl, 'https://commons.wikimedia.org/wiki/File%3AMeade_LX90_one.jpg');
  assert.equal(results[0].author, 'Alice Example');
  assert.equal(results[0].license, 'CC BY-SA 4.0');
  assert.match(results[0].attribution, /Alice Example.*CC BY-SA 4\.0/);
  assert.deepEqual(results[0].images.map((image) => image.url), [
    'https://upload.wikimedia.org/wikipedia/commons/a/a1/lx90-one.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/b/b2/lx90-two.jpg',
  ]);
  assert.ok(results[0].images.every((image) => image.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File%3A')));
  assert.deepEqual(results[0].images[1].provenance, {
    source: 'Wikimedia Commons',
    platform: 'wikimedia-commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File%3AMeade_LX90_two.jpg',
    license: 'CC BY 4.0',
    author: 'Bob Example',
    attribution: 'Bob Example — CC BY 4.0',
    query: 'Meade LX90',
    apiSource: 'https://commons.wikimedia.org/w/api.php',
    apiUrl: results[0].apiUrl,
    sourceMethod: 'api',
  });
  assert.equal(results[0].sourceMethod, 'api');

  const request = new URL(requests[0]);
  assert.equal(request.origin, 'https://commons.wikimedia.org');
  assert.equal(request.pathname, '/w/api.php');
  assert.equal(request.searchParams.get('action'), 'query');
  assert.equal(request.searchParams.get('generator'), 'search');
  assert.equal(request.searchParams.get('gsrnamespace'), '6');
  assert.equal(request.searchParams.get('gsrsearch'), 'Meade LX90');
  assert.equal(request.searchParams.get('prop'), 'imageinfo');
  assert.equal(request.searchParams.get('iiprop'), 'url|extmetadata');
});

test('normalizing a Wikimedia candidate retains API and per-image provenance in its source snapshot', async () => {
  const http = {
    async request() {
      return {
        body: JSON.stringify({ query: { pages: {
          1: page('File:One.jpg', 'https://upload.wikimedia.org/wikipedia/commons/a/a1/one.jpg', 'CC0 1.0', 'Alice'),
          2: page('File:Two.jpg', 'https://upload.wikimedia.org/wikipedia/commons/b/b2/two.jpg', 'CC BY-SA 4.0', 'Bob'),
        } } }),
      };
    },
  };
  const [candidate] = await createWikimediaAdapter({ http }).search('Telescope kit');

  const product = normalizeSourceItem(candidate, 'stargazing-kits', 1);

  assert.equal(product.sourceSnapshot.platform, 'wikimedia-commons');
  assert.equal(product.sourceSnapshot.sourceMethod, 'api');
  assert.equal(product.sourceSnapshot.apiSource, 'https://commons.wikimedia.org/w/api.php');
  assert.equal(product.sourceSnapshot.apiUrl, candidate.apiUrl);
  assert.equal(product.sourceSnapshot.query, 'Telescope kit');
  assert.deepEqual(product.sourceSnapshot.images, candidate.images);
  assert.notStrictEqual(product.sourceSnapshot.images, candidate.images);
});

test('Wikimedia adapter rejects incomplete galleries and unsafe image URLs', async () => {
  const http = {
    async request() {
      return {
        body: JSON.stringify({
          query: {
            pages: {
              1: page('File:Only valid.jpg', 'https://upload.wikimedia.org/wikipedia/commons/a/a1/only-valid.jpg', 'CC0', 'Alice'),
              2: page('File:Unsafe host.jpg', 'https://images.example.test/unsafe.jpg', 'CC0', 'Bob'),
            },
          },
        }),
      };
    },
  };

  const results = await createWikimediaAdapter({ http }).search('telescope case');

  assert.deepEqual(results, []);
});

test('source adapter factory currently exposes only the credential-free Wikimedia API adapter', () => {
  const adapters = createSourceAdapters({ env: { ICECAT_USERNAME: 'future-only', EBAY_CLIENT_ID: 'future-only' } });

  assert.equal(adapters.length, 1);
  assert.equal(adapters[0].platform, 'wikimedia-commons');
});
