// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// bwip-js ships a platform-neutral ("generic") build that renders barcodes to SVG
// without any native or zlib dependencies. Point Metro straight at it so we get
// a pure-JS, offline encoder for every supported symbology.
const bwipGeneric = path.resolve(__dirname, 'node_modules/bwip-js/dist/bwip-js-gen.mjs');
const defaultResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'bwip-js') {
    return { type: 'sourceFile', filePath: bwipGeneric };
  }
  return defaultResolve
    ? defaultResolve(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

// expo-sqlite's web build runs SQLite as WebAssembly and needs SharedArrayBuffer,
// which requires cross-origin isolation headers on the dev server.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
