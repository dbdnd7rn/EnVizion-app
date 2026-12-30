const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The web app ships compressed fonts (see src/appFonts.web.ts).
config.resolver.assetExts.push("woff2");

module.exports = config;
