const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const childProcess = require('node:child_process');
const test = require('node:test');
const assert = require('node:assert/strict');

const { renderHtmlReport } = require('../report');
const { main, parseCommand, redact, runDiscover, runReview, runRollback, runSync } = require('../index');
const { stageProductUpdate } = require('../store');

test('renderHtmlReport escapes marketplace titles and includes decision counts', () => {
  const html = renderHtmlReport({
    runId: 'run-1',
    entries: [
      { slug: 'x', decision: 'review', score: 78, title: '<unsafe>' },
      { slug: 'publish', decision: 'publish', score: 91, title: '"quoted" & copied' },
      { slug: 'reject', decision: 'reject', score: 10, title: "it's wrong" },
    ],
  });

  assert.match(html, /&lt;unsafe&gt;/);
  assert.doesNotMatch(html, /<unsafe>/);
  assert.match(html, /&quot;quoted&quot; &amp; copied/);
  assert.match(html, /it&#39;s wrong/);
  assert.match(html, /Publish: 1/);
  assert.match(html, /Review: 1/);
  assert.match(html, /Reject: 1/);
});

test('reports exclude internal staging records without a discovery decision and title', () => {
  const html = renderHtmlReport({
    runId: 'run-1',
    entries: [
      { slug: 'candidate', title: 'Candidate', platform: 'fixture', score: 78, decision: 'review' },
      { id: 'product-1', slug: 'internal-stage', stagedImages: ['scope-0.webp'] },
    ],
  });

  assert.match(html, /Candidate/);
  assert.doesNotMatch(html, /internal-stage/);
});

test('only accepts the four documented command forms', () => {
  assert.deepEqual(parseCommand(['discover']), { command: 'discover' });
  assert.deepEqual(parseCommand(['sync', '--auto']), { command: 'sync' });
  assert.deepEqual(parseCommand(['review']), { command: 'review' });
  assert.deepEqual(parseCommand(['rollback', 'run-1']), { command: 'rollback', runId: 'run-1' });
  assert.equal(parseCommand([]), undefined);
  assert.equal(parseCommand(['sync']), undefined);
  assert.equal(parseCommand(['sync', '--manual']), undefined);
  assert.equal(parseCommand(['rollback']), undefined);
  assert.equal(parseCommand(['rollback', '../run-1']), undefined);

  const cli = childProcess.spawnSync(process.execPath, [path.join(__dirname, '..', 'index.js'), 'sync'], {
    encoding: 'utf8',
  });
  assert.equal(cli.status, 2);
  assert.match(cli.stderr, /Usage:/);
});

async function temporaryProject(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-sourcing-cli-'));
  const productsPath = path.join(root, 'src', 'data', 'products.json');
  const productImagesDir = path.join(root, 'public', 'images', 'products');
  await fs.mkdir(path.dirname(productsPath), { recursive: true });
  await fs.mkdir(productImagesDir, { recursive: true });
  await fs.writeFile(productsPath, JSON.stringify([{
    id: 'product-1', slug: 'scope', title: 'Old Scope', category: 'Telescope Accessories',
    specifications: {}, variants: [], tags: [], images: [],
  }]));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return {
    root,
    productsPath,
    productImagesDir,
    outputDir: path.join(root, 'output', 'product-sourcing'),
    config: {
      projectRoot: root,
      publishThreshold: 70,
      reviewThreshold: 70,
      minimumDistinctImages: 2,
    },
  };
}

function publishingAdapter() {
  return {
    platform: 'fixture',
    async search() {
      return [{
        platform: 'fixture', sourceId: 'candidate-1', title: 'Old Scope',
        category: 'Telescope Accessories', specifications: {}, variants: [],
        images: [
          { valid: true, fingerprint: 'a'.repeat(64) },
          { valid: true, fingerprint: 'b'.repeat(64) },
        ],
      }];
    },
  };
}

async function stageFixtureCandidate(run, product) {
  await stageProductUpdate(run, {
    product: { ...product, title: 'Published Scope' },
  });
}

function rawImageAdapter(sourceId) {
  return {
    platform: 'fixture',
    async search() {
      return [{
        platform: 'fixture', sourceId, title: 'Old Scope',
        category: 'Telescope Accessories', specifications: {}, variants: [],
        images: [`fixture://${sourceId}-one`, `fixture://${sourceId}-two`],
      }];
    },
  };
}

function localImageService(valid) {
  return {
    async downloadAndStage(url, destination) {
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, url);
      return destination;
    },
    async inspectImage(stagedPath) {
      return valid
        ? { valid: true, fingerprint: path.basename(stagedPath).endsWith('-0') ? 'a'.repeat(64) : 'b'.repeat(64) }
        : { valid: false, reasons: ['fixture image is invalid'] };
    },
    async writeGallery(images, slug, config) {
      const galleryDir = path.join(config.stagingDir, 'gallery');
      await fs.mkdir(galleryDir, { recursive: true });
      return Promise.all(images.filter((image) => image.valid).map(async (image, index) => {
        const destination = path.join(galleryDir, `${slug}-${index}.webp`);
        await fs.copyFile(image.path, destination);
        return destination;
      }));
    },
  };
}

test('runDiscover records a review candidate without changing source product data', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-sourcing-report-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const productsPath = path.join(root, 'products.json');
  const outputDir = path.join(root, 'output');
  const products = [{
    id: 'product-1', slug: 'eyepiece-case', title: 'Eyepiece Case',
    category: 'Telescope Accessories', specifications: {}, variants: [], tags: [], images: [],
  }];
  await fs.writeFile(productsPath, JSON.stringify(products));
  const before = await fs.readFile(productsPath, 'utf8');
  const fixtureAdapter = {
    platform: 'fixture',
    async search() {
      return [{
        platform: 'fixture', sourceId: 'candidate-1', title: 'Eyepiece Case',
        category: 'Telescope Accessories', specifications: {}, variants: [], images: [],
      }];
    },
  };

  const result = await runDiscover({
    productsPath,
    outputDir,
    adapters: [fixtureAdapter],
    config: { publishThreshold: 85, reviewThreshold: 0, minimumDistinctImages: 2 },
    runId: 'discover-fixture',
  });

  assert.equal(await fs.readFile(productsPath, 'utf8'), before);
  assert.equal(result.entries[0].decision, 'review');
  assert.equal(result.manifest.errors.length, 0);
  assert.ok(await fs.stat(path.join(outputDir, 'runs', 'discover-fixture', 'manifest.json')));
});

test('runDiscover isolates every product and adapter error, then redacts configured secrets', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-sourcing-errors-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const productsPath = path.join(root, 'products.json');
  await fs.writeFile(productsPath, JSON.stringify([
    { id: 'product-1', slug: 'scope', title: 'Scope', category: 'Telescope Accessories', specifications: {}, variants: [], tags: [], images: [] },
    { id: 'product-2', slug: 'case', title: 'Case', category: 'Telescope Accessories', specifications: {}, variants: [], tags: [], images: [] },
  ]));

  const result = await runDiscover({
    productsPath,
    outputDir: path.join(root, 'output'),
    runId: 'adapter-errors',
    env: { API_TOKEN: 'top-secret-value' },
    adapters: [{ platform: 'broken', search: async () => { throw new Error('Bearer top-secret-value'); } }, {
      platform: 'working',
      async search() { return []; },
    }],
  });

  assert.deepEqual(result.manifest.errors, [
    { slug: 'scope', platform: 'broken', error: { name: 'Error', message: 'Bearer [redacted]' } },
    { slug: 'case', platform: 'broken', error: { name: 'Error', message: 'Bearer [redacted]' } },
  ]);
});

test('redacts complete Basic and AWS SigV4 Authorization header values in run errors and reports', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-sourcing-auth-redaction-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const productsPath = path.join(root, 'products.json');
  const outputDir = path.join(root, 'output');
  const basic = 'QWxhZGRpbjpvcGVuIHNlc2FtZQ==';
  const aws = 'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260731/us-east-1/execute-api/aws4_request, SignedHeaders=host;x-amz-date, Signature=deadbeef';
  const message = `upstream rejected request\nAuthorization: Basic ${basic}\nAuthorization: ${aws}`;
  await fs.writeFile(productsPath, JSON.stringify([{
    id: 'product-1', slug: 'scope', title: 'Scope', category: 'Telescope Accessories',
    specifications: {}, variants: [], tags: [], images: [],
  }]));

  const result = await runDiscover({
    productsPath,
    outputDir,
    runId: 'redacted-headers',
    adapters: [{ platform: 'broken', search: async () => { throw new Error(message); } }],
  });

  assert.equal(result.manifest.errors[0].error.message, 'upstream rejected request\nAuthorization: [redacted]\nAuthorization: [redacted]');
  assert.equal(redact(message), result.manifest.errors[0].error.message);
  const reportJson = await fs.readFile(path.join(outputDir, 'runs', 'redacted-headers', 'report.json'), 'utf8');
  const reportHtml = await fs.readFile(path.join(outputDir, 'runs', 'redacted-headers', 'report.html'), 'utf8');
  for (const secret of [basic, 'AKIDEXAMPLE', 'SignedHeaders=host', 'Signature=deadbeef']) {
    assert.doesNotMatch(reportJson, new RegExp(secret));
    assert.doesNotMatch(reportHtml, new RegExp(secret));
  }
  assert.match(reportJson, /Authorization: \[redacted\]/);
});

test('redacts structured authorization fields in manifests, reports, and CLI errors', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'product-sourcing-structured-auth-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const productsPath = path.join(root, 'products.json');
  const outputDir = path.join(root, 'output');
  const basic = 'QWxhZGRpbjpvcGVuIHNlc2FtZQ==';
  const aws = 'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260731/us-east-1/execute-api/aws4_request, SignedHeaders=host;x-amz-date, Signature=deadbeef';
  const message = `source payload {"authorization":"Basic ${basic}","requestId":"basic"}\nsource payload {"authorization":"${aws}","requestId":"aws"}`;
  const expected = 'source payload {"authorization":"[redacted]","requestId":"basic"}\nsource payload {"authorization":"[redacted]","requestId":"aws"}';
  await fs.writeFile(productsPath, JSON.stringify([{
    id: 'product-1', slug: 'scope', title: 'Scope', category: 'Telescope Accessories',
    specifications: {}, variants: [], tags: [], images: [],
  }]));

  const result = await runDiscover({
    productsPath,
    outputDir,
    runId: 'structured-redaction',
    adapters: [{ platform: 'broken', search: async () => { throw new Error(message); } }],
  });
  assert.equal(result.manifest.errors[0].error.message, expected);
  assert.equal(redact(message), expected);

  const reportDir = path.join(outputDir, 'runs', 'structured-redaction');
  const reports = await Promise.all(['report.json', 'report.html'].map((name) => fs.readFile(path.join(reportDir, name), 'utf8')));
  for (const report of reports) {
    for (const secret of [basic, 'AKIDEXAMPLE', 'SignedHeaders=host', 'Signature=deadbeef']) {
      assert.doesNotMatch(report, new RegExp(secret));
    }
  }

  const cliScript = `const { main } = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}); main(['discover'], { runDiscover: async () => { throw new Error(${JSON.stringify(message)}); } });`;
  const cli = childProcess.spawnSync(process.execPath, ['-e', cliScript], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
  assert.match(cli.stderr, /authorization.*\[redacted\]/i);
  for (const secret of [basic, 'AKIDEXAMPLE', 'SignedHeaders=host', 'Signature=deadbeef']) {
    assert.doesNotMatch(cli.stderr, new RegExp(secret));
  }
});

test('sync publishes only staged publish decisions, restores on a failed build, and leaves a report', async (t) => {
  const project = await temporaryProject(t);

  await assert.rejects(runSync({
    ...project,
    runId: 'failed-build',
    adapters: [publishingAdapter()],
    stageCandidate: stageFixtureCandidate,
    runBuild: () => ({ status: 1 }),
  }), /restored the previous catalog/);

  const products = JSON.parse(await fs.readFile(project.productsPath, 'utf8'));
  assert.equal(products[0].title, 'Old Scope');
  const manifest = JSON.parse(await fs.readFile(path.join(project.outputDir, 'runs', 'failed-build', 'manifest.json'), 'utf8'));
  assert.equal(manifest.status, 'restored');
  assert.ok(await fs.stat(path.join(project.outputDir, 'runs', 'failed-build', 'report.html')));
});

test('sync validates raw adapter images before selecting publish candidates', async (t) => {
  const validProject = await temporaryProject(t);
  const validResult = await runSync({
    ...validProject,
    runId: 'validated-raw-images',
    adapters: [rawImageAdapter('valid')],
    imageService: localImageService(true),
    config: { ...validProject.config, reviewThreshold: 0 },
    runBuild: () => ({ status: 0 }),
  });
  assert.equal(validResult.manifest.status, 'completed');
  assert.equal(JSON.parse(await fs.readFile(validProject.productsPath, 'utf8'))[0].title, 'Old Scope');
  assert.deepEqual(JSON.parse(await fs.readFile(validProject.productsPath, 'utf8'))[0].images, [
    '/images/products/scope-0.webp',
    '/images/products/scope-1.webp',
  ]);
  assert.equal(validResult.manifest.entries.find((entry) => entry.sourceId === 'valid').decision, 'publish');

  const invalidProject = await temporaryProject(t);
  let invalidBuilds = 0;
  const invalidResult = await runSync({
    ...invalidProject,
    runId: 'invalid-raw-images',
    adapters: [rawImageAdapter('invalid')],
    imageService: localImageService(false),
    config: { ...invalidProject.config, reviewThreshold: 0 },
    runBuild: () => {
      invalidBuilds += 1;
      return { status: 0 };
    },
  });
  assert.notEqual(invalidResult.manifest.status, 'completed');
  assert.equal(invalidBuilds, 0);
  assert.equal(JSON.parse(await fs.readFile(invalidProject.productsPath, 'utf8'))[0].images.length, 0);
  assert.match(invalidResult.manifest.entries.find((entry) => entry.sourceId === 'invalid').decision, /^(review|reject)$/);
});

test('review regenerates the newest run reports and rollback rebuilds after restoring a completed run', async (t) => {
  const project = await temporaryProject(t);
  const result = await runSync({
    ...project,
    runId: 'successful-sync',
    adapters: [publishingAdapter()],
    stageCandidate: stageFixtureCandidate,
    runBuild: () => ({ status: 0 }),
  });
  assert.equal(result.manifest.status, 'completed');
  assert.equal(JSON.parse(await fs.readFile(project.productsPath, 'utf8'))[0].title, 'Published Scope');

  const reportPath = path.join(result.runDir, 'report.html');
  await fs.rm(reportPath);
  await runReview(project);
  assert.ok(await fs.stat(reportPath));

  let builds = 0;
  await runRollback(result.runId, { ...project, runBuild: () => ({ status: ++builds === 1 ? 0 : 1 }) });
  assert.equal(builds, 1);
  assert.equal(JSON.parse(await fs.readFile(project.productsPath, 'utf8'))[0].title, 'Old Scope');
});

test('sync stages only the deterministic highest-scoring publish candidate for each product slug', async (t) => {
  const project = await temporaryProject(t);
  const products = JSON.parse(await fs.readFile(project.productsPath, 'utf8'));
  products[0].specifications = { Diameter: '20 mm' };
  await fs.writeFile(project.productsPath, JSON.stringify(products));
  const selected = [];
  const imageMetadata = [
    { valid: true, fingerprint: 'a'.repeat(64) },
    { valid: true, fingerprint: 'b'.repeat(64) },
  ];

  await runSync({
    ...project,
    runId: 'candidate-selection',
    adapters: [{
      platform: 'fixture',
      async search() {
        return [
          { platform: 'fixture', sourceId: 'low', title: 'Old Scope', category: 'Telescope Accessories', specifications: {}, variants: [], images: imageMetadata },
          { platform: 'fixture', sourceId: 'z-high', title: 'Old Scope', category: 'Telescope Accessories', specifications: { Diameter: '20 mm' }, variants: [], images: imageMetadata },
          { platform: 'fixture', sourceId: 'a-high', title: 'Old Scope', category: 'Telescope Accessories', specifications: { Diameter: '20 mm' }, variants: [], images: imageMetadata },
        ];
      },
    }],
    stageCandidate: async (run, product, entry) => {
      selected.push(entry.sourceId);
      await stageProductUpdate(run, { product: { ...product, title: entry.sourceId } });
    },
    runBuild: () => ({ status: 0 }),
  });

  assert.deepEqual(selected, ['a-high']);
  const report = JSON.parse(await fs.readFile(path.join(project.outputDir, 'runs', 'candidate-selection', 'report.json'), 'utf8'));
  assert.ok(report.entries.every((entry) => entry.decision && entry.title));
});
