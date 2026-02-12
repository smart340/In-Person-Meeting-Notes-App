const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const fs = require('fs');
const possibleBasePaths = [
  path.join(__dirname, 'node_modules', 'expo-router', 'node_modules', '@expo', 'metro-runtime'),
  path.join(__dirname, 'node_modules', '@expo', 'metro-runtime'),
];
let symbolicatePath = null;
for (const base of possibleBasePaths) {
  const candidate = path.join(base, 'src', 'symbolicate.ts');
  if (fs.existsSync(candidate)) {
    symbolicatePath = candidate;
    break;
  }
}

if (symbolicatePath) {
  config.resolver = {
    ...config.resolver,
    resolveRequest(context, moduleName, platform) {
      if (moduleName === '@expo/metro-runtime/symbolicate') {
        return {
          type: 'sourceFile',
          filePath: symbolicatePath,
        };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  };
}

module.exports = config;
