const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');

const {
  downloadAndStage,
  inspectImage,
  isPrivateOrReservedAddress,
  selectGallery,
  writeGallery,
} = require('../images');

async function solidPixelFixture({ width = 600, height = 600, background = 'white', foreground } = {}) {
  const image = sharp({
    create: { width, height, channels: 3, background },
  });
  if (!foreground) return image.png().toBuffer();
  return image.composite([{
    input: {
      create: {
        width: foreground.width,
        height: foreground.height,
        channels: 3,
        background: foreground.color,
      },
    },
    left: foreground.left,
    top: foreground.top,
  }]).png().toBuffer();
}

test('inspectImage rejects a valid-sized near-uniform canvas', async () => {
  const blankCanvas = await solidPixelFixture();

  const image = await inspectImage(blankCanvas, {
    minimumImageBytes: 1,
    minimumImageEdge: 1,
    ocr: async () => '',
  });

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /near-uniform canvas/);
});

test('inspectImage rejects a foreground subject that is grossly off-center', async () => {
  const offCenterSubject = await solidPixelFixture({
    foreground: { width: 160, height: 160, color: '#244a75', left: 30, top: 30 },
  });

  const image = await inspectImage(offCenterSubject, {
    minimumImageBytes: 1,
    minimumImageEdge: 1,
    ocr: async () => '',
  });

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /foreground bounds are grossly off-center/);
});

test('inspectImage allows an off-center layout for documented print-text subcategories', async () => {
  const offCenterPrint = await solidPixelFixture({
    foreground: { width: 160, height: 160, color: '#244a75', left: 30, top: 30 },
  });

  const image = await inspectImage(offCenterPrint, {
    minimumImageBytes: 1,
    minimumImageEdge: 1,
    subcategory: 'star-maps',
    ocr: async () => ({ text: 'Northern sky chart' }),
  });

  assert.equal(image.valid, true);
});

test('inspectImage rejects an undersized image', async () => {
  const image = await inspectImage(
    path.join(__dirname, 'fixtures', 'product-small.png'),
    { minimumImageEdge: 400, minimumImageBytes: 1 },
  );

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /minimum edge/);
});

test('inspectImage rejects images exceeding the pixel safety limit before OCR', async () => {
  const oversized = await sharp({
    create: { width: 3000, height: 3000, channels: 3, background: 'white' },
  }).png().toBuffer();
  let ocrCalls = 0;

  const image = await inspectImage(oversized, {
    minimumImageBytes: 1,
    minimumImageEdge: 1,
    ocr: async () => { ocrCalls += 1; return ''; },
  });

  assert.equal(image.valid, false);
  assert.match(image.reasons.join(' '), /pixel limit/);
  assert.equal(ocrCalls, 0);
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
  const originalGet = http.get;
  http.get = (options, callback) => {
    const request = new EventEmitter();
    request.setTimeout = () => {};
    queueMicrotask(() => callback({
      statusCode: 200,
      headers: { 'content-type': 'image/png', 'content-length': String(16 * 1024 * 1024) },
      resume() {},
    }));
    return request;
  };
  t.after(async () => {
    http.get = originalGet;
    await fs.rm(stagingDir, { recursive: true, force: true });
  });

  await assert.rejects(
    downloadAndStage('http://public-image.test/oversized.png', path.join(stagingDir, 'oversized.png'), {
      stagingDir,
      maximumImageBytes: 20 * 1024 * 1024,
      lookup: (hostname, options, callback) => callback(null, [{ address: '93.184.216.34', family: 4 }]),
    }),
    /15MB limit/,
  );
});

test('downloadAndStage rejects a loopback image host before connecting', async (t) => {
  const stagingDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-images-'));
  t.after(() => fs.rm(stagingDir, { recursive: true, force: true }));

  await assert.rejects(
    downloadAndStage('http://127.0.0.1:1/private.png', path.join(stagingDir, 'private.png'), { stagingDir }),
    /private or reserved address/,
  );
});

test('downloadAndStage rejects a staging destination beneath a symlink', async (t) => {
  const stagingDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-images-'));
  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-outside-'));
  const linkPath = path.join(stagingDir, 'linked');
  const protectedFile = path.join(outsideDir, 'protected.txt');
  await fs.writeFile(protectedFile, 'unchanged');
  await fs.symlink(outsideDir, linkPath, 'junction');
  t.after(async () => {
    await fs.rm(stagingDir, { recursive: true, force: true });
    await fs.rm(outsideDir, { recursive: true, force: true });
  });

  await assert.rejects(
    downloadAndStage('http://127.0.0.1:1/private.png', path.join(linkPath, 'escaped.png'), { stagingDir }),
    /symlink/,
  );
  assert.equal(await fs.readFile(protectedFile, 'utf8'), 'unchanged');
  await assert.rejects(fs.access(path.join(outsideDir, 'escaped.png')));
});

test('writeGallery rejects images not explicitly validated', async (t) => {
  const stagingDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-images-'));
  const fixture = path.join(__dirname, 'fixtures', 'product-valid.png');
  t.after(() => fs.rm(stagingDir, { recursive: true, force: true }));

  await assert.rejects(
    writeGallery([{ path: fixture }, { path: fixture }], 'unvalidated-product', { stagingDir }),
    /two accepted images/,
  );
});

test('writeGallery rejects valid images with duplicate perceptual fingerprints', async (t) => {
  const stagingDir = await fs.mkdtemp(path.join(os.tmpdir(), 'product-images-'));
  const fixture = path.join(__dirname, 'fixtures', 'product-valid.png');
  t.after(() => fs.rm(stagingDir, { recursive: true, force: true }));

  await assert.rejects(
    writeGallery([
      { valid: true, fingerprint: 'same', path: fixture },
      { valid: true, fingerprint: 'same', path: fixture },
    ], 'duplicate-product', { stagingDir }),
    /distinct/,
  );
});

test('special-use TEST-NET IPv4 addresses are denied', () => {
  assert.equal(isPrivateOrReservedAddress('192.0.2.1'), true);
  assert.equal(isPrivateOrReservedAddress('198.51.100.1'), true);
  assert.equal(isPrivateOrReservedAddress('203.0.113.1'), true);
});

test('IPv6 special-purpose ranges are denied', () => {
  for (const address of [
    '100::1',
    '64:ff9b:1::1',
    '2001:2::1',
    '2001:20::1',
    '3fff::1',
    '5f00::1',
  ]) {
    assert.equal(isPrivateOrReservedAddress(address), true, address);
  }
});

test('entire IANA translation and protocol-assignment IPv6 ranges are denied', () => {
  for (const address of [
    '64:ff9b::1',
    '2001:4::1',
    '2001:100::1',
    '2001:1ff::1',
    '2001:30::1',
  ]) {
    assert.equal(isPrivateOrReservedAddress(address), true, address);
  }
});

test('IANA AS112 direct-delegation IPv6 space is denied', () => {
  assert.equal(isPrivateOrReservedAddress('2620:4f:8000::1'), true);
});
