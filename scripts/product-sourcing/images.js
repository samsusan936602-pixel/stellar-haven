const crypto = require('node:crypto');
const dns = require('node:dns');
const fsNative = require('node:fs');
const fs = require('node:fs/promises');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const path = require('node:path');

const sharp = require('sharp');

const MAX_DOWNLOAD_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 8_000_000;
const ALLOWED_TEXT_SUBCATEGORIES = new Set([
  'star-maps',
  'journals',
  'star-charts',
  'learning-tools',
  'classroom-style',
]);
let defaultOcrRecognizer;

function decodeImage(bytes) {
  return sharp(bytes, { failOn: 'error', limitInputPixels: MAX_IMAGE_PIXELS });
}

function reason(message) {
  return message;
}

async function readImageBytes(source) {
  if (Buffer.isBuffer(source)) return source;
  if (source instanceof Uint8Array) return Buffer.from(source);
  if (typeof source === 'string') return fs.readFile(source);
  throw new TypeError('image source must be a path or byte buffer');
}

function toDHash(pixels) {
  const hash = Buffer.alloc(32);
  let bit = 0;
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      if (pixels[(y * 17) + x] > pixels[(y * 17) + x + 1]) {
        hash[Math.floor(bit / 8)] |= 1 << (7 - (bit % 8));
      }
      bit += 1;
    }
  }
  return hash.toString('hex');
}

async function createDHash(bytes) {
  const pixels = await decodeImage(bytes)
    .greyscale()
    .resize(17, 16, { fit: 'fill' })
    .raw()
    .toBuffer();
  return toDHash(pixels);
}

async function inspectEdgeBackground(bytes) {
  const { data, info } = await decodeImage(bytes)
    .resize(64, 64, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = info.channels;
  const pixels = [];

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (x >= 2 && x < info.width - 2 && y >= 2 && y < info.height - 2) continue;
      const offset = ((y * info.width) + x) * channels;
      pixels.push([data[offset], data[offset + 1] ?? data[offset], data[offset + 2] ?? data[offset]]);
    }
  }

  const mean = [0, 0, 0];
  for (const pixel of pixels) {
    mean[0] += pixel[0];
    mean[1] += pixel[1];
    mean[2] += pixel[2];
  }
  mean[0] /= pixels.length;
  mean[1] /= pixels.length;
  mean[2] /= pixels.length;

  const deviations = pixels.map((pixel) => Math.sqrt(
    ((pixel[0] - mean[0]) ** 2) + ((pixel[1] - mean[1]) ** 2) + ((pixel[2] - mean[2]) ** 2),
  ));
  const averageDeviation = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
  const maxDeviation = Math.max(...deviations);
  return {
    uniform: averageDeviation <= 18 && maxDeviation <= 65,
    averageDeviation,
    maxDeviation,
  };
}

// This is a pixel-variation guard, not semantic recognition. It only catches
// canvases that have effectively no visual content at all.
async function inspectPixelContent(bytes) {
  const { data, info } = await decodeImage(bytes)
    .resize(96, 96, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = info.channels;
  const mean = [0, 0, 0];
  const edgeMean = [0, 0, 0];
  const pixelCount = info.width * info.height;
  let edgePixelCount = 0;

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const offset = ((y * info.width) + x) * channels;
      mean[0] += data[offset];
      mean[1] += data[offset + 1] ?? data[offset];
      mean[2] += data[offset + 2] ?? data[offset];
      if (x < 2 || x >= info.width - 2 || y < 2 || y >= info.height - 2) {
        edgeMean[0] += data[offset];
        edgeMean[1] += data[offset + 1] ?? data[offset];
        edgeMean[2] += data[offset + 2] ?? data[offset];
        edgePixelCount += 1;
      }
    }
  }
  mean[0] /= pixelCount;
  mean[1] /= pixelCount;
  mean[2] /= pixelCount;
  edgeMean[0] /= edgePixelCount;
  edgeMean[1] /= edgePixelCount;
  edgeMean[2] /= edgePixelCount;

  let totalDeviation = 0;
  let maxDeviation = 0;
  let foregroundCount = 0;
  let minX = info.width;
  let maxX = -1;
  let minY = info.height;
  let maxY = -1;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const offset = ((y * info.width) + x) * channels;
      const deviation = Math.sqrt(
        ((data[offset] - mean[0]) ** 2)
        + (((data[offset + 1] ?? data[offset]) - mean[1]) ** 2)
        + (((data[offset + 2] ?? data[offset]) - mean[2]) ** 2),
      );
      totalDeviation += deviation;
      maxDeviation = Math.max(maxDeviation, deviation);
      const backgroundDistance = Math.sqrt(
        ((data[offset] - edgeMean[0]) ** 2)
        + (((data[offset + 1] ?? data[offset]) - edgeMean[1]) ** 2)
        + (((data[offset + 2] ?? data[offset]) - edgeMean[2]) ** 2),
      );
      if (backgroundDistance >= 32) {
        foregroundCount += 1;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  const averageDeviation = totalDeviation / pixelCount;
  const hasForeground = foregroundCount >= Math.max(16, Math.ceil(pixelCount * 0.005));
  const foregroundBounds = hasForeground ? { minX, maxX, minY, maxY } : null;
  const horizontalOffset = hasForeground
    ? Math.abs(((minX + maxX) / 2) - ((info.width - 1) / 2)) / info.width
    : null;
  const verticalOffset = hasForeground
    ? Math.abs(((minY + maxY) / 2) - ((info.height - 1) / 2)) / info.height
    : null;
  return {
    nearUniform: averageDeviation <= 5 && maxDeviation <= 20,
    averageDeviation,
    maxDeviation,
    foregroundBounds,
    foregroundCount,
    grosslyOffCenter: hasForeground && (horizontalOffset > 0.28 || verticalOffset > 0.28),
  };
}

function normalizeOcr(result) {
  if (typeof result === 'string') result = { text: result };
  const text = String(result?.text || '').trim();
  const watermarkLike = Boolean(result?.watermarkLike)
    || /(?:watermark|sample|preview|copyright|all rights reserved|https?:\/\/|www\.|@\w{2,}|\b(?:getty|shutterstock|dreamstime|alamy)\b|©)/i.test(text);
  return { text, watermarkLike, attempted: Boolean(result?.attempted ?? text) };
}

function getDefaultOcrRecognizer() {
  if (!defaultOcrRecognizer) {
    // Load Tesseract only for otherwise-valid production images. Keeping the
    // module-backed recognizer avoids eagerly loading the OCR dependency.
    const tesseract = require('tesseract.js');
    defaultOcrRecognizer = async (bytes) => {
      const result = await tesseract.recognize(bytes, 'eng', { logger: () => {} });
      return { text: result?.data?.text || '', attempted: true };
    };
  }
  return defaultOcrRecognizer;
}

async function runOcr(bytes, ocr) {
  return normalizeOcr(await (ocr || getDefaultOcrRecognizer())(bytes));
}

/**
 * Decodes and validates an image from its bytes, without trusting its filename.
 *
 * @param {string|Buffer|Uint8Array} source
 * @param {{minimumImageBytes?: number, minimumImageEdge?: number, subcategory?: string, ocr?: (bytes: Buffer) => Promise<string|{text?: string, watermarkLike?: boolean}>}} [options]
 */
async function inspectImage(source, options = {}) {
  const minimumImageBytes = options.minimumImageBytes ?? 30 * 1024;
  const minimumImageEdge = options.minimumImageEdge ?? 400;
  let bytes;
  try {
    bytes = await readImageBytes(source);
  } catch (error) {
    return { valid: false, reasons: [reason(`could not read image: ${error.message}`)] };
  }

  const result = {
    valid: false,
    bytes: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    reasons: [],
  };

  let metadata;
  try {
    metadata = await decodeImage(bytes).metadata();
    if (!metadata.format || !metadata.width || !metadata.height) throw new Error('missing decoded metadata');
    result.format = metadata.format;
    result.width = metadata.width;
    result.height = metadata.height;
    result.fingerprint = await createDHash(bytes);
    result.dHash = result.fingerprint;
    result.edgeBackground = await inspectEdgeBackground(bytes);
    result.edgeBackgroundUniform = result.edgeBackground.uniform;
    result.pixelContent = await inspectPixelContent(bytes);
  } catch (error) {
    result.reasons.push(reason(`image decode failed: ${error.message}`));
    return result;
  }

  if (result.bytes < minimumImageBytes) result.reasons.push(reason(`image is below the minimum byte size of ${minimumImageBytes}`));
  if (Math.min(result.width, result.height) < minimumImageEdge) result.reasons.push(reason(`image is below the minimum edge of ${minimumImageEdge}px`));
  const aspectRatio = result.width / result.height;
  result.aspectRatio = aspectRatio;
  if (aspectRatio < 0.5 || aspectRatio > 2) result.reasons.push(reason('image aspect ratio must be between 0.5 and 2.0'));
  if (!result.edgeBackgroundUniform) result.reasons.push(reason('image edge background is not uniform'));
  if (result.pixelContent.nearUniform) result.reasons.push(reason('image is a near-uniform canvas with no detectable product content'));
  // This evaluates contrast geometry only; it cannot identify a product. Print
  // subcategories may intentionally use an off-center layout, so they are exempt.
  if (result.pixelContent.grosslyOffCenter && !ALLOWED_TEXT_SUBCATEGORIES.has(options.subcategory)) {
    result.reasons.push(reason('image foreground bounds are grossly off-center'));
  }
  if (result.reasons.length) {
    result.ocr = normalizeOcr();
    return result;
  }

  try {
    result.ocr = await runOcr(bytes, options.ocr);
  } catch (error) {
    // Fail closed: accepting an image whose text cannot be inspected risks
    // publishing a watermark or listing overlay.
    result.ocr = { text: '', watermarkLike: false, attempted: true, failed: true };
    result.reasons.push(reason(`image OCR failed: ${error.message}`));
    return result;
  }

  if (result.ocr.watermarkLike) {
    result.reasons.push(reason('image contains watermark-like OCR text'));
  } else if (result.ocr.text && !ALLOWED_TEXT_SUBCATEGORIES.has(options.subcategory)) {
    result.reasons.push(reason('image contains OCR text outside an allowed print-text subcategory'));
  }

  result.valid = result.reasons.length === 0;
  return result;
}

function hammingDistance(left, right) {
  if (left === right) return 0;
  if (!/^[a-f\d]{64}$/i.test(left || '') || !/^[a-f\d]{64}$/i.test(right || '')) return Infinity;
  let distance = 0;
  for (let index = 0; index < left.length; index += 1) {
    let value = Number.parseInt(left[index], 16) ^ Number.parseInt(right[index], 16);
    while (value) {
      distance += value & 1;
      value >>>= 1;
    }
  }
  return distance;
}

/** Selects the requested number of valid, perceptually distinct images. */
function selectGallery(images, minimumDistinctImages = 2) {
  const selected = [];
  for (const image of images || []) {
    if (!image?.valid || !image.fingerprint) continue;
    if (selected.some((existing) => hammingDistance(existing.fingerprint, image.fingerprint) <= 4)) continue;
    selected.push(image);
    if (selected.length === minimumDistinctImages) return selected;
  }
  return [];
}

function stagingDirectory(config) {
  const directory = config?.stagingDir || config?.runStagingDir;
  if (!directory) throw new TypeError('config.stagingDir is required');
  return path.resolve(directory);
}

function isPathInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function ensureRealDirectory(directory) {
  try {
    const stat = await fs.lstat(directory);
    if (stat.isSymbolicLink()) throw new RangeError('staging destination cannot traverse a symlink');
    if (!stat.isDirectory()) throw new RangeError('staging destination parent must be a directory');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(directory);
    return ensureRealDirectory(directory);
  }
}

async function resolveStagedDestination(destination, config) {
  const configuredRoot = stagingDirectory(config);
  await fs.mkdir(configuredRoot, { recursive: true });
  const root = await fs.realpath(configuredRoot);
  const resolvedDestination = path.resolve(destination);
  if (!isPathInside(configuredRoot, resolvedDestination)) {
    throw new RangeError('destination must be inside the run staging directory');
  }
  const segments = path.relative(configuredRoot, resolvedDestination).split(path.sep).filter(Boolean);
  const filename = segments.pop();
  if (!filename) throw new RangeError('destination must name a staged file');

  let parent = root;
  for (const segment of segments) {
    parent = path.join(parent, segment);
    await ensureRealDirectory(parent);
  }
  const stagedDestination = path.join(parent, filename);
  try {
    if ((await fs.lstat(stagedDestination)).isSymbolicLink()) {
      throw new RangeError('staging destination cannot be a symlink');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return stagedDestination;
}

async function writeStagedFile(destination, bytes) {
  const parent = path.dirname(destination);
  const realParent = await fs.realpath(parent);
  const sandbox = await fs.mkdtemp(path.join(realParent, '.image-write-'));
  const temporary = path.join(sandbox, 'payload');
  try {
    const handle = await fs.open(
      temporary,
      fsNative.constants.O_WRONLY | fsNative.constants.O_CREAT | fsNative.constants.O_EXCL | (fsNative.constants.O_NOFOLLOW || 0),
      0o600,
    );
    try {
      await handle.writeFile(bytes);
    } finally {
      await handle.close();
    }

    // Recheck the real parent before the atomic rename. If a hostile process
    // swaps a staging ancestor, do not publish the isolated temporary output.
    if (await fs.realpath(parent) !== realParent) {
      throw new RangeError('staging destination parent changed during write');
    }
    try {
      if ((await fs.lstat(destination)).isSymbolicLink()) {
        throw new RangeError('staging destination cannot be a symlink');
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    await fs.rename(temporary, destination);
  } finally {
    await fs.rm(sandbox, { recursive: true, force: true });
  }
}

function isPrivateOrReservedAddress(address) {
  const normalized = address.toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIP(normalized) === 4) {
    const [first, second, third] = normalized.split('.').map(Number);
    return first === 0 || first === 10 || first === 127 || first >= 224
      || (first === 100 && second >= 64 && second <= 127)
      || (first === 169 && second === 254)
      || (first === 172 && second >= 16 && second <= 31)
      || (first === 192 && (second === 0 || second === 168))
      || (first === 192 && second === 31 && third === 196)
      || (first === 192 && second === 52 && third === 193)
      || (first === 192 && second === 88 && third === 99)
      || (first === 192 && second === 175 && third === 48)
      || (first === 198 && (second === 18 || second === 19))
      || (first === 198 && second === 51 && third === 100)
      || (first === 203 && second === 0 && third === 113);
  }
  if (net.isIP(normalized) === 6) {
    const groups = ipv6Hextets(normalized);
    const matches = (...prefix) => prefix.every((group, index) => groups[index] === group);
    const isIpv4Mapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
    const specialPurpose = matches(0x0064, 0xff9b, 0, 0, 0, 0) // 64:ff9b::/96 translation
      || matches(0x0100, 0, 0, 0) // 100::/64 discard-only
      || matches(0x0100, 0, 0, 1) // 100:0:0:1::/64 dummy address
      || matches(0x0064, 0xff9b, 1) // 64:ff9b:1::/48 translation
      || (groups[0] === 0x2001 && groups[1] <= 0x01ff) // 2001::/23 IETF assignments
      || matches(0x2001, 2, 0) // 2001:2::/48 benchmarking
      || (groups[0] === 0x2001 && (groups[1] & 0xfff0) === 0x0010) // 2001:10::/28 ORCHID
      || (groups[0] === 0x2001 && (groups[1] & 0xfff0) === 0x0020) // 2001:20::/28 ORCHIDv2
      || matches(0x2001, 0x0db8) // documentation
      || matches(0x2002) // deprecated 6to4
      || matches(0x2620, 0x004f, 0x8000) // AS112 direct delegation
      || (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0) // 3fff::/20 documentation
      || matches(0x5f00); // 5f00::/16 segment routing
    return normalized === '::' || normalized === '::1'
      || normalized.startsWith('::ffff:') || isIpv4Mapped
      || /^f[cd]/.test(normalized)
      || /^fe[89ab]/.test(normalized)
      || normalized.startsWith('ff')
      || specialPurpose;
  }
  return true;
}

function ipv6Hextets(address) {
  const [before = '', after = ''] = address.split('::');
  const left = before ? before.split(':') : [];
  const right = after ? after.split(':') : [];
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.map((group) => Number.parseInt(group || '0', 16));
}

function lookupAll(hostname, lookup = dns.lookup) {
  const normalizedHostname = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(normalizedHostname)) {
    return Promise.resolve([{ address: normalizedHostname, family: net.isIP(normalizedHostname) }]);
  }
  return new Promise((resolve, reject) => {
    lookup(normalizedHostname, { all: true, verbatim: true }, (error, addresses, family) => {
      if (error) return reject(error);
      if (Array.isArray(addresses)) return resolve(addresses);
      return resolve([{ address: addresses, family }]);
    });
  });
}

async function resolvePublicAddresses(hostname, lookup) {
  const addresses = await lookupAll(hostname, lookup);
  if (!addresses.length || addresses.some(({ address }) => isPrivateOrReservedAddress(address))) {
    throw new RangeError('image host resolves to a private or reserved address');
  }
  return addresses;
}

async function requestImage(url, redirectsRemaining, maximumBytes, lookup) {
  const addresses = await resolvePublicAddresses(url.hostname, lookup);
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const safeLookup = (hostname, options, callback) => {
      const match = addresses.find(({ family }) => !options.family || family === options.family) || addresses[0];
      callback(null, match.address, match.family);
    };
    const request = client.get({
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port,
      path: `${url.pathname}${url.search}`,
      lookup: safeLookup,
      agent: false,
    }, (response) => {
      const status = response.statusCode || 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        if (redirectsRemaining === 0) return reject(new Error('image request exceeded five redirects'));
        let redirect;
        try {
          redirect = new URL(response.headers.location, url);
          if (!['http:', 'https:'].includes(redirect.protocol)) throw new Error('redirect uses a non-http URL');
        } catch (error) {
          return reject(error);
        }
        return resolve(requestImage(redirect, redirectsRemaining - 1, maximumBytes, lookup));
      }
      if (status < 200 || status >= 300) {
        response.resume();
        return reject(new Error(`image request failed with HTTP ${status}`));
      }
      const contentType = String(response.headers['content-type'] || '');
      if (!/^image\//i.test(contentType)) {
        response.resume();
        return reject(new TypeError('image response must have an image/* content type'));
      }
      const contentLength = Number(response.headers['content-length']);
      if (Number.isFinite(contentLength) && contentLength > maximumBytes) {
        response.resume();
        return reject(new RangeError('image response exceeds the 15MB limit'));
      }
      const chunks = [];
      let total = 0;
      response.on('data', (chunk) => {
        total += chunk.length;
        if (total > maximumBytes) {
          request.destroy(new RangeError('image response exceeds the 15MB limit'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    });
    request.setTimeout(15_000, () => request.destroy(new Error('image request timed out')));
    request.on('error', reject);
  });
}

/** Downloads an image to the current run's staging directory only. */
async function downloadAndStage(rawUrl, destination, config = {}) {
  const stagedDestination = await resolveStagedDestination(destination, config);
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new TypeError('image URL must be absolute');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new TypeError('image URL must use http or https');

  const requestedMaximum = config.maximumImageBytes ?? MAX_DOWNLOAD_BYTES;
  if (!Number.isFinite(requestedMaximum) || requestedMaximum <= 0) {
    throw new RangeError('maximumImageBytes must be a positive finite number');
  }
  const bytes = await requestImage(url, 5, Math.min(requestedMaximum, MAX_DOWNLOAD_BYTES), config.lookup);
  await writeStagedFile(stagedDestination, bytes);
  return stagedDestination;
}

async function bytesForGallery(image) {
  if (Buffer.isBuffer(image)) return image;
  if (image instanceof Uint8Array) return Buffer.from(image);
  if (typeof image === 'string') return fs.readFile(image);
  if (image?.path) return fs.readFile(image.path);
  if (image?.stagedPath) return fs.readFile(image.stagedPath);
  throw new TypeError('gallery image must be a path, byte buffer, or staged image');
}

/** Writes accepted images as a normalized two-image WebP gallery in staging. */
async function writeGallery(images, slug, config = {}) {
  const directory = stagingDirectory(config);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) throw new TypeError('slug must be a safe filename segment');
  const accepted = selectGallery((images || []).filter((image) => image?.valid === true), 2);
  if (accepted.length < 2) throw new RangeError('gallery requires two accepted images with distinct fingerprints');

  return Promise.all(accepted.map(async (image, index) => {
    const outputPath = await resolveStagedDestination(path.join(directory, `${slug}-${index}.webp`), config);
    const output = await sharp(await bytesForGallery(image), { failOn: 'error', limitInputPixels: MAX_IMAGE_PIXELS })
      .resize(1600, 1600, { fit: 'contain', background: 'white', withoutEnlargement: true })
      .flatten({ background: 'white' })
      .webp({ quality: 88 })
      .toBuffer();
    await writeStagedFile(outputPath, output);
    return outputPath;
  }));
}

module.exports = {
  ALLOWED_TEXT_SUBCATEGORIES,
  MAX_DOWNLOAD_BYTES,
  downloadAndStage,
  hammingDistance,
  inspectImage,
  isPrivateOrReservedAddress,
  selectGallery,
  writeGallery,
};
