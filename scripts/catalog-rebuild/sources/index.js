const { createWikimediaAdapter } = require('./wikimedia');

function createSourceAdapters(options = {}) {
  // Additional adapters are deliberately opt-in only after their official API
  // credentials and license terms have been configured.
  return [createWikimediaAdapter(options)];
}

module.exports = { createSourceAdapters, createWikimediaAdapter };
