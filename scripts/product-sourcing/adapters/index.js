const { createAmazonAdapter } = require('./amazon');
const { createEbayAdapter } = require('./ebay');
const { createEtsyAdapter } = require('./etsy');

function createMarketplaceAdapters(options = {}) {
  return [
    createEbayAdapter(options),
    createEtsyAdapter(options),
    createAmazonAdapter(options),
  ];
}

module.exports = {
  createAmazonAdapter,
  createEbayAdapter,
  createEtsyAdapter,
  createMarketplaceAdapters,
};
