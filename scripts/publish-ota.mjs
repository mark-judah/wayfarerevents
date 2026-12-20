#!/usr/bin/env node
/**
 * Build an over-the-air JavaScript update and lay it out for static hosting.
 *
 *   ota/android/<runtime>/manifest.json
 *   ota/android/<runtime>/_expo/static/js/android/<bundle>.hbc
 *   ota/android/<runtime>/assets/...
 *
 * The manifest URL points at the public OTA base URL in app.json
 * (expo.extra.otaBaseUrl). The phone fetches the manifest body through the
 * Frappe endpoint configured as expo.updates.url; that endpoint adds the
 * expo-protocol-version header and returns this manifest.
 *
 * Usage: node scripts/publish-ota.mjs [--out ota]
 */
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = process.cwd();
const argv = process.argv.slice(2);
const outFlag = argv.indexOf('--out');
const outDir = resolve(root, outFlag === -1 ? 'ota' : argv[outFlag + 1] || 'ota');
const appJsonPath = join(root, 'app.json');

const appConfig = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const { version, runtimeVersion } = appConfig.expo;
if (!runtimeVersion) {
  console.error('app.json has no expo.runtimeVersion.');
  process.exit(2);
}

const exportDir = join(root, '.ota-export');
rmSync(exportDir, { recursive: true, force: true });

console.log(`Exporting ${version} (runtime ${runtimeVersion})…`);
execFileSync(
  'npx',
  ['expo', 'export', '--platform', 'android', '--output-dir', exportDir],
  { cwd: root, stdio: 'inherit' },
);

function walk(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full, base) : [relative(base, full)];
  });
}

function hashOf(path) {
  return createHash('sha256').update(readFileSync(path)).digest('base64url');
}

function publicExpoConfig() {
  try {
    const out = execFileSync('npx', ['expo', 'config', '--json', '--type', 'public'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const config = JSON.parse(out.slice(out.indexOf('{')));
    if (config.version !== version) config.version = version;
    return config;
  } catch (err) {
    console.warn(`Could not read public expo config: ${err.message}`);
    return null;
  }
}

const expoClient = publicExpoConfig();
const metadata = JSON.parse(readFileSync(join(exportDir, 'metadata.json'), 'utf8'));
const android = metadata.fileMetadata?.android;
if (!android) {
  console.error('The export produced no Android metadata.');
  process.exit(1);
}

const runtimeDir = join(outDir, 'android', runtimeVersion);
rmSync(runtimeDir, { recursive: true, force: true });
mkdirSync(runtimeDir, { recursive: true });

mkdirSync(dirname(join(runtimeDir, android.bundle)), { recursive: true });
cpSync(join(exportDir, android.bundle), join(runtimeDir, android.bundle));
const assetsFrom = join(exportDir, 'assets');
if (existsSync(assetsFrom)) {
  cpSync(assetsFrom, join(runtimeDir, 'assets'), { recursive: true });
}

const otaBase = String(appConfig.expo.extra?.otaBaseUrl || '').replace(/\/+$/, '');
if (!otaBase) {
  console.error('app.json has no expo.extra.otaBaseUrl.');
  process.exit(2);
}
const base = `${otaBase}/android/${runtimeVersion}`;

function assetEntry(relPath, key) {
  return {
    hash: hashOf(join(runtimeDir, relPath)),
    key,
    contentType: relPath.endsWith('.js') ? 'application/javascript' : 'application/octet-stream',
    fileExtension: `.${relPath.split('.').pop()}`,
    url: `${base}/${relPath.split(/[\\/]/).join('/')}`,
  };
}

const manifest = {
  id: randomUUID(),
  createdAt: new Date().toISOString(),
  runtimeVersion,
  launchAsset: {
    ...assetEntry(
      android.bundle,
      android.bundle.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''),
    ),
    contentType: 'application/javascript',
  },
  assets: (android.assets || []).map((asset) => {
    const relPath = join('assets', asset.path.replace(/^assets[\\/]/, ''));
    const onDisk = existsSync(join(runtimeDir, relPath)) ? relPath : asset.path;
    const key = asset.path.split(/[\\/]/).pop();
    return { ...assetEntry(onDisk, key), fileExtension: `.${asset.ext}` };
  }),
  metadata: {},
  extra: {
    ...(expoClient ? { expoClient } : {}),
    appVersion: version,
    publishedAt: new Date().toISOString(),
  },
};

const badAsset = [manifest.launchAsset, ...manifest.assets].find((asset) =>
  /[\\/]/.test(`${asset.key}${asset.fileExtension}`),
);
if (badAsset) {
  console.error(`Asset key "${badAsset.key}${badAsset.fileExtension}" contains a path separator.`);
  process.exit(1);
}

writeFileSync(join(runtimeDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
rmSync(exportDir, { recursive: true, force: true });

const bytes = walk(runtimeDir).reduce((sum, file) => sum + statSync(join(runtimeDir, file)).size, 0);
console.log(
  `\nWrote ${relative(root, runtimeDir)}\n` +
    `  version ${version}, runtime ${runtimeVersion}, id ${manifest.id}\n` +
    `  ${manifest.assets.length + 1} files, ${(bytes / 1048576).toFixed(1)} MB\n` +
    `  served from ${base}/manifest.json`,
);
