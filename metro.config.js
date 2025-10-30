const { getDefaultConfig } = require('@expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

config.resolver.blockList = [
    new RegExp(`${path.resolve(projectRoot, 'backend').replace(/\\/g, '\\')}(.*)`),
];

module.exports = config;
