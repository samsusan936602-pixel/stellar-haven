const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { downloadAndStage, inspectImage, selectGallery } = require('../images');

test('inspectImage rejects an undersized image', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-small.png'),
    { minimumImageEdge: 400, minimumImageBytes: 1 },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /minimum edge/);
});

test('selectGallery requires two distinct validated image fingerprints', () => {
  const selected = selectGallery([
    { valid: true, fingerprint: 'same' },
    { valid: true, fingerprint: 'same' },
  ], 2);

  assert.equal(selected.length, 0);
});

test('inspectImage rejects ordinary OCR text outside print-text subcategories', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-valid.png'),
    { ocr: async () => ({ text: 'Celestial field guide' }) },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /OCR text/);
});

test('inspectImage allows ordinary OCR text for print-text subcategories', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-valid.png'),
    { subcategory: 'star-maps', ocr: async () => ({ text: 'Celestial field guide' }) },
  );

  assert.equal(image.valid, true);
});

test('inspectImage rejects watermark-like OCR text for print-text subcategories', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-valid.png'),
    { subcategory: 'star-maps', ocr: async () => ({ text: 'SAMPLE PREVIEW' }) },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /watermark-like OCR text/);
});

test('inspectImage invokes the lazy default Tesseract recognizer', async (t) => {
  const tesseract = require('tesseract.js');
  const originalRecognize = tesseract.recognize;
  const calls = [];
  tesseract.recognize = async (...args) => {
    calls.push(args);
    return { data: { text: '' } };
  };
  t.after(() => { tesseract.recognize = originalRecognize; });

  const image = await inspectImage(path.join(__dirname, 'fixtures', 'product-valid.png'));

  assert.equal(image.valid, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0] instanceof Buffer, true);
  assert.equal(calls[0][1], 'eng');
  assert.equal(image.ocr.attempted, true);
});

test('inspectImage rejects an image when OCR fails', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-valid.png'),
    { ocr: async () => { throw new Error('recognizer unavailable'); } },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /OCR failed/);
});

test('downloadAndStage never raises the fixed 15MB response limit', async (t) => {
  const stagingDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-images-'));
  const server = http.createServer((request, response) => {
    response.writeHead(200, {
      'content-type': 'image/png',
      'content-length': String((16 * 1024 * 1024)),
    });
    response.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(stagingDir, { recursive: true, force: true });
  });

  const { port } = server.address();
  await assert.rejects(
    downloadAndStage(`http://127.0.0.1:${port}/oversized.png`, path.join(stagingDir, 'oversized.png'), {
      stagingDir,
      maximumImageBytes: 20 * 1024 * 1024,
    }),
    /15MB limit/,
  );
});
