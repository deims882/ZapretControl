#!/usr/bin/env node
// Сборка распакованного приложения Zapret Control через @electron/packager.
// Использование:
//   node scripts/build.mjs darwin arm64
//   node scripts/build.mjs win32 x64

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platform = process.argv[2] || process.platform;
const arch = process.argv[3] || (process.arch === 'arm64' ? 'arm64' : 'x64');
const isMac = platform === 'darwin';

if (!['darwin', 'win32'].includes(platform)) {
  console.error('Поддерживаются платформы darwin и win32. Аргументы: <darwin|win32> <arm64|x64>');
  process.exit(1);
}

const options = {
  dir: root,
  name: 'Zapret Control',
  platform,
  arch,
  electronVersion: '38.8.6',
  out: path.join(root, 'dist'),
  overwrite: true,
  asar: true,
  prune: true,
  appVersion: '1.6.3',
  appCopyright: 'Zapret Control contributors. Движок: Flowseal Zapret (MIT).',
  icon: path.join(root, 'assets', isMac ? 'icon.icns' : 'icon.ico'),
  ignore: [
    /^\/dist($|\/)/,
    /^\/docs($|\/)/,
    /^\/scripts($|\/)/,
    /^\/test($|\/)/,
    /^\/macos($|\/)/,
    /^\/\.git($|\/)/,
    /^\/\.github($|\/)/,
    /^\/README\.md$/,
    /^\/THIRD_PARTY_NOTICES\.md$/,
    /^\/package-lock\.json$/,
  ],
};

if (isMac) {
  options.appBundleId = 'com.zapretcontrol.app';
  options.appCategoryType = 'public.app-category.utilities';
  options.extraResource = [path.join(root, 'macos', 'payload')];
}

const appPaths = await packager(options);
console.log(`Готово: ${appPaths.join(', ')}`);
