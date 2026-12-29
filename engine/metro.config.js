const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The rules of a story live next door, in core/. They use the packages installed here.
config.watchFolders = [path.resolve(__dirname, "../core")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
// People in 3D and games are files of the story, just as its pictures are.
config.resolver.assetExts.push("vrm", "html");

module.exports = config;
