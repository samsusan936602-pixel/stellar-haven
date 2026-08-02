const API_ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
const COMMONS_ORIGIN = 'https://commons.wikimedia.org';
const UPLOAD_ORIGIN = 'https://upload.wikimedia.org';
const COMMERCIAL_LICENSES = new Set([
  'CC0', 'CC0 1.0',
  'PDM', 'PDM 1.0', 'PUBLIC DOMAIN MARK', 'PUBLIC DOMAIN MARK 1.0',
  'CC BY', 'CC BY 1.0', 'CC BY 2.0', 'CC BY 2.5', 'CC BY 3.0', 'CC BY 4.0',
  'CC BY-SA', 'CC BY-SA 1.0', 'CC BY-SA 2.0', 'CC BY-SA 2.5', 'CC BY-SA 3.0', 'CC BY-SA 4.0',
]);

function text(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function metadataValue(metadata, field) {
  return text(metadata?.[field]?.value);
}

function commerciallyReusableLicense(value) {
  const license = text(value);
  return COMMERCIAL_LICENSES.has(license.toUpperCase());
}

function uploadImageUrl(value) {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.origin !== UPLOAD_ORIGIN || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function filePageUrl(title) {
  const name = text(title);
  if (!/^File:/i.test(name)) return null;
  return new URL(`/wiki/${encodeURIComponent(name.replaceAll(' ', '_'))}`, COMMONS_ORIGIN).toString();
}

function attribution(author, license) {
  return [author, license].filter(Boolean).join(' — ');
}

function requestUrl(query) {
  const parameters = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: query,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
  });
  return `${API_ENDPOINT}?${parameters.toString()}`;
}

function candidateImage(page, query, apiUrl) {
  const imageInfo = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
  const url = uploadImageUrl(imageInfo?.url);
  const sourceUrl = filePageUrl(page?.title);
  const license = metadataValue(imageInfo?.extmetadata, 'LicenseShortName');
  const author = metadataValue(imageInfo?.extmetadata, 'Artist');

  if (!url || !sourceUrl || !commerciallyReusableLicense(license)) return null;
  const provenance = {
    source: 'Wikimedia Commons',
    platform: 'wikimedia-commons',
    sourceUrl,
    license,
    author,
    attribution: attribution(author, license),
    query,
    apiSource: API_ENDPOINT,
    apiUrl,
    sourceMethod: 'api',
  };
  return { url, ...provenance, provenance };
}

function defaultHttp() {
  return {
    async request(url) {
      const response = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error(`Wikimedia Commons API returned HTTP ${response.status}`);
      return { body: await response.text() };
    },
  };
}

function createWikimediaAdapter({ http = defaultHttp() } = {}) {
  if (!http || typeof http.request !== 'function') throw new TypeError('Wikimedia adapter requires an HTTP client');

  return {
    platform: 'wikimedia-commons',
    source: 'Wikimedia Commons',
    async search(rawQuery) {
      const query = text(rawQuery);
      if (!query) return [];

      const apiUrl = requestUrl(query);
      const response = await http.request(apiUrl);
      const payload = JSON.parse(response.body);
      const distinct = new Map();
      for (const page of Object.values(payload?.query?.pages || {})) {
        const image = candidateImage(page, query, apiUrl);
        if (image && !distinct.has(image.url)) distinct.set(image.url, image);
      }
      const images = [...distinct.values()];
      if (images.length < 2) return [];

      const first = images[0];
      return [{
        source: 'Wikimedia Commons',
        platform: 'wikimedia-commons',
        sourceId: `wikimedia:${query}`,
        sourceUrl: first.sourceUrl,
        title: query,
        query,
        apiSource: API_ENDPOINT,
        apiUrl,
        license: first.license,
        author: first.author,
        attribution: first.attribution,
        images,
        sourceMethod: 'api',
      }];
    },
  };
}

module.exports = { API_ENDPOINT, createWikimediaAdapter };
