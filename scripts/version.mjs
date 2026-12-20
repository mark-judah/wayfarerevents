#!/usr/bin/env node
/**
 * Release version planner and release-notes generator for Wayfarer Field.
 *
 *   node scripts/version.mjs                 # print the next version (dry run)
 *   node scripts/version.mjs --json          # machine-readable plan for CI
 *   node scripts/version.mjs --apply         # write app.json, package.json, package-lock.json
 *   node scripts/version.mjs --bump minor    # auto | patch | minor | major (default auto)
 *   node scripts/version.mjs --apk           # build an APK for this release too
 *   node scripts/version.mjs --set 1.0.0     # set an exact version
 *   node scripts/version.mjs --notes --version 1.5.6   # release notes since the previous tag
 *
 * Commit markers (newest first):
 *   [apk]     attach an APK to this release on the same runtime
 *   [native]  native code changed: minor bump (new runtime) + APK
 *   [major]   major bump (new runtime) + APK
 *   [ota]     newest commit: no APK
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(`--${name}`);
const flagValue = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? undefined : argv[i + 1];
};

const git = (...command) => {
  try {
    return execFileSync('git', command, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};

const PATCH_LIMIT = 100;
const MINOR_LIMIT = 50;

function parseVersion(value) {
  const parts = String(value).split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n) || n < 0)) {
    throw new Error(`Not a valid x.y.z version: ${value}`);
  }
  const [major, minor, patch] = parts;
  if (minor >= MINOR_LIMIT) throw new Error(`Minor ${minor} in ${value} is out of range.`);
  if (patch >= PATCH_LIMIT) throw new Error(`Patch ${patch} in ${value} is out of range.`);
  return { major, minor, patch };
}

function nextVersion(current, bump = 'patch') {
  let { major, minor, patch } = parseVersion(current);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  if (patch >= PATCH_LIMIT) {
    patch = 0;
    minor += 1;
  }
  if (minor >= MINOR_LIMIT) {
    minor = 0;
    major += 1;
  }
  return `${major}.${minor}.${patch}`;
}

function runtimeFor(version) {
  const { major, minor } = parseVersion(version);
  return `${major}.${minor}`;
}

function versionCodeFor(version) {
  const { major, minor, patch } = parseVersion(version);
  return (major * MINOR_LIMIT + minor) * PATCH_LIMIT + patch;
}

const DEFAULT_OTA = [
  'app/**', 'src/**', '__tests__/**', '**/*.test.*', '**/*.spec.*', 'docs/**', 'backend/**', 'scripts/**',
  '.github/**', '**/*.md', '.gitignore', '.gitattributes', '.editorconfig', '.prettierrc*', '.eslintrc*', 'LICENSE',
];
const DEFAULT_APK = ['android/**', 'ios/**', 'patches/**', 'plugins/**', 'eas.json', 'metro.config.js', 'babel.config.js'];
const SURFACE_FILES = new Set(['package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'app.json', 'version.json']);
const NATIVE_DEP = /^(expo($|-)|react-native($|-)|@react-native|@react-native-|@shopify\/|@expo\/(vector-icons|react-native)|@sentry\/react-native)/;

function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        out += '(?:.*/)?';
        i += 2;
      } else {
        out += '.*';
        i += 1;
      }
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}

const toMatcher = (globs) => {
  const list = globs.map(globToRegExp);
  return (file) => list.some((re) => re.test(file));
};

function releaseLists(appConfig) {
  const r = appConfig?.expo?.extra?.release ?? {};
  const clean = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim().replace(/^\.?\//, '')) : []);
  return { apk: clean(r.apk), ota: clean(r.ota) };
}

function nativeAppFields(appConfig) {
  const e = { ...(appConfig?.expo ?? {}) };
  const android = { ...(e.android ?? {}) };
  delete android.versionCode;
  delete android.versionName;
  return {
    name: e.name,
    slug: e.slug,
    scheme: e.scheme,
    icon: e.icon,
    splash: e.splash,
    orientation: e.orientation,
    userInterfaceStyle: e.userInterfaceStyle,
    newArchEnabled: e.newArchEnabled,
    jsEngine: e.jsEngine,
    plugins: e.plugins ?? null,
    android,
    ios: e.ios ?? null,
    androidStatusBar: e.androidStatusBar,
  };
}

function parseCommitList(raw) {
  if (!raw) return [];
  const header = /^(?<type>[a-z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?:\s*(?<description>.+)$/i;
  return raw
    .split('\x1e')
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => {
      const [hash, subject, body] = row.split('\x1f');
      const match = header.exec(subject ?? '');
      return {
        hash: hash ?? '',
        subject: subject ?? '',
        body: body ?? '',
        type: match?.groups?.type?.toLowerCase() ?? null,
        scope: match?.groups?.scope ?? null,
        description: match?.groups?.description ?? subject ?? '',
        breaking: Boolean(match?.groups?.breaking) || /^BREAKING[ -]CHANGE:/m.test(body ?? ''),
      };
    });
}

function commitsSince(tag) {
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  return parseCommitList(git('log', range, '--no-merges', '--format=%H%x1f%s%x1f%b%x1e'));
}

const MARKER = /\[(apk|build-apk|native|runtime|major|ota|skip-apk)\]/gi;
function scanMarkers(commits) {
  const found = { apk: null, native: null, major: null, otaCancelled: false };
  commits.forEach((commit, index) => {
    const tokens = new Set(
      [...`${commit.subject}\n${commit.body}`.matchAll(MARKER)].map((m) => m[1].toLowerCase()),
    );
    const short = commit.hash.slice(0, 7);
    if ((tokens.has('apk') || tokens.has('build-apk')) && !found.apk) found.apk = short;
    if ((tokens.has('native') || tokens.has('runtime')) && !found.native) found.native = short;
    if (tokens.has('major') && !found.major) found.major = short;
    if (index === 0 && (tokens.has('ota') || tokens.has('skip-apk'))) found.otaCancelled = true;
  });
  if (found.otaCancelled) found.apk = null;
  return found;
}

function showJsonAt(tag, file) {
  if (!tag) return null;
  try {
    const raw = git('show', `${tag}:${file}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function nativeChangeReasons(tag, pkg, appConfig) {
  const reasons = [];
  if (!tag) {
    reasons.push('first release: no previous tag to compare native code against');
    return reasons;
  }
  const prevPkg = showJsonAt(tag, 'package.json');
  const prevApp = showJsonAt(tag, 'app.json');
  if (prevPkg?.dependencies && pkg?.dependencies) {
    const before = prevPkg.dependencies;
    const after = pkg.dependencies;
    const names = [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((name) => NATIVE_DEP.test(name))
      .sort();
    const added = names.filter((name) => !(name in before) && name in after);
    const removed = names.filter((name) => name in before && !(name in after));
    const changed = names.filter((name) => name in before && name in after && before[name] !== after[name]);
    if (added.length) reasons.push(`native dependencies added: ${added.join(', ')}`);
    if (removed.length) reasons.push(`native dependencies removed: ${removed.join(', ')}`);
    if (changed.length) reasons.push(`native dependencies changed: ${changed.join(', ')}`);
  }
  if (prevApp && JSON.stringify(nativeAppFields(prevApp)) !== JSON.stringify(nativeAppFields(appConfig))) {
    reasons.push('native app configuration changed in app.json');
  }
  const changedFiles = git('diff', '--name-only', tag, 'HEAD').split('\n').filter(Boolean);
  const lists = releaseLists(appConfig);
  const isApk = toMatcher([...lists.apk, ...DEFAULT_APK]);
  const isOta = toMatcher([...lists.ota, ...DEFAULT_OTA]);
  const apkFiles = [];
  const unknown = [];
  for (const raw of changedFiles) {
    const file = raw.replace(/\\/g, '/');
    if (SURFACE_FILES.has(file)) continue;
    if (isApk(file)) apkFiles.push(file);
    else if (isOta(file)) continue;
    else unknown.push(file);
  }
  const some = (list) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? `, +${list.length - 3} more` : ''}`;
  if (apkFiles.length) reasons.push(`files that need an APK changed (${some(apkFiles)})`);
  if (unknown.length) {
    reasons.push(
      `${some(unknown)} ${unknown.length === 1 ? 'is' : 'are'} not in the release lists, so an APK is built to be safe ` +
        '(list the path under expo.extra.release.ota or expo.extra.release.apk in app.json)',
    );
  }
  return reasons;
}

function userNotes(commit) {
  const out = [];
  for (const line of String(commit.body ?? '').split(/\r?\n/)) {
    const match = /^\s*(?:notes?|what['\u2019]?s new)\s*:\s*(.+?)\s*$/i.exec(line);
    if (match && match[1]) out.push(match[1]);
  }
  return out;
}

const SECTIONS = [
  ['feat', 'Features'],
  ['fix', 'Bug Fixes'],
  ['perf', 'Performance'],
  ['refactor', 'Refactoring'],
  ['docs', 'Documentation'],
  ['build', 'Build System'],
  ['ci', 'CI'],
  ['chore', 'Chores'],
];

function buildNotes(version, commits, previousTag, repo) {
  const line = (c) => `- ${c.scope ? `**${c.scope}:** ` : ''}${c.description} (${c.hash.slice(0, 7)})`;
  const out = [`## v${version}`, ''];
  const notes = commits.flatMap(userNotes);
  if (notes.length) out.push("### What's new", '', ...notes.map((n) => `- ${n}`), '');
  const breaking = commits.filter((c) => c.breaking);
  if (breaking.length) out.push('### ⚠ BREAKING CHANGES', '', ...breaking.map(line), '');
  for (const [type, heading] of SECTIONS) {
    const matching = commits.filter((c) => c.type === type && !c.breaking && !/^chore\(release\):/.test(c.subject));
    if (matching.length) out.push(`### ${heading}`, '', ...matching.map(line), '');
  }
  const other = commits.filter(
    (c) => !c.breaking && !SECTIONS.some(([type]) => type === c.type) && !/^chore\(release\):/.test(c.subject),
  );
  if (other.length) out.push('### Other', '', ...other.map(line), '');
  if (commits.length === 0) out.push('_No commits since the previous release._', '');
  if (repo && previousTag) out.push(`**Full changelog:** https://github.com/${repo}/compare/${previousTag}...v${version}`, '');
  return `${out.join('\n').trim()}\n`;
}

const appJsonPath = resolve(root, 'app.json');
const pkgJsonPath = resolve(root, 'package.json');
const lockPath = resolve(root, 'package-lock.json');
const appConfig = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));

const lastTag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*') || null;
const commits = commitsSince(lastTag);
const currentVersion = appConfig.expo.version;
const currentRuntime = appConfig.expo.runtimeVersion;
const setTo = flagValue('set');
if (setTo) parseVersion(setTo);

const expoSdk = Number(String(pkg.dependencies?.expo ?? '').replace(/^[^\d]*/, '').split('.')[0]);
const runtimeSdk = appConfig.expo.extra?.runtimeSdk;
const sdkChanged = Number.isFinite(expoSdk) && runtimeSdk != null && runtimeSdk !== expoSdk;

const marks = scanMarkers(commits);
const asked = flagValue('bump') ?? 'auto';
if (!['auto', 'patch', 'minor', 'major'].includes(asked)) {
  throw new Error(`--bump must be auto, patch, minor or major (got "${asked}")`);
}
const why = [];
let bump = 'patch';
if (setTo) why.push(`--set ${setTo}`);
else if (asked === 'minor' || asked === 'major') {
  bump = asked;
  why.push(`--bump ${asked}`);
} else if (marks.major) {
  bump = 'major';
  why.push(`commit ${marks.major} contains [major]`);
} else if (marks.native) {
  bump = 'minor';
  why.push(`commit ${marks.native} contains [native]/[runtime]`);
} else if (sdkChanged) {
  bump = 'minor';
  why.push('the Expo SDK changed, so the new JS needs a fresh runtime');
}

const nativeReasons = nativeChangeReasons(lastTag, pkg, appConfig);
const autoApk = nativeReasons.length > 0 && !(marks.otaCancelled && !setTo && asked !== 'minor' && asked !== 'major');
if (autoApk && bump === 'patch' && !setTo) {
  bump = 'minor';
  why.push('native code changed, so this release starts a new runtime');
}
const forceApk = Boolean(hasFlag('apk') || marks.apk || autoApk);
if (hasFlag('apk')) why.push('--apk');
else if (marks.apk) why.push(`commit ${marks.apk} contains [apk]`);
if (autoApk) why.push(...nativeReasons);
if (marks.otaCancelled && !setTo && asked !== 'minor' && asked !== 'major') {
  why.push('newest commit has [ota]: no APK was requested by markers');
}

const keepVersion = hasFlag('keep-version');
const version = flagValue('version') || (keepVersion ? currentVersion : setTo || nextVersion(currentVersion, bump));
const runtimeVersion = runtimeFor(version);
const versionCode = versionCodeFor(version);
const kind = forceApk || currentRuntime !== runtimeVersion ? 'apk' : 'ota';
const reasonParts = [...why];
if (currentRuntime !== runtimeVersion) reasonParts.push(`the runtime changes from ${currentRuntime} to ${runtimeVersion}`);
else if (kind === 'apk') reasonParts.push(`an APK is built on runtime ${runtimeVersion}; the OTA bundle is published too`);
else reasonParts.push(`a patch release keeps runtime ${runtimeVersion}, so it ships over the air`);
const reason = reasonParts.join('; ');

if (hasFlag('apply')) {
  appConfig.expo.version = version;
  appConfig.expo.runtimeVersion = runtimeVersion;
  appConfig.expo.android = { ...appConfig.expo.android, versionCode };
  if (Number.isFinite(expoSdk)) {
    appConfig.expo.extra = { ...appConfig.expo.extra, runtimeSdk: expoSdk };
  }
  writeFileSync(appJsonPath, `${JSON.stringify(appConfig, null, 2)}\n`);
  pkg.version = version;
  writeFileSync(pkgJsonPath, `${JSON.stringify(pkg, null, 2)}\n`);
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
    lock.version = version;
    if (lock.packages && lock.packages['']) lock.packages[''].version = version;
    writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  }
}

if (hasFlag('notes')) {
  process.stdout.write(
    buildNotes(flagValue('version') || version, commits, flagValue('previous-tag') ?? lastTag, process.env.GITHUB_REPOSITORY),
  );
  process.exit(0);
}

if (hasFlag('json')) {
  process.stdout.write(
    `${JSON.stringify(
      {
        currentVersion,
        version,
        tag: `v${version}`,
        versionCode,
        runtimeVersion,
        currentRuntimeVersion: currentRuntime,
        release: kind,
        reason,
        forceApk,
        bump,
        previousTag: lastTag,
        commitCount: commits.length,
        breaking: commits.filter((c) => c.breaking).length,
      },
      null,
      2,
    )}\n`,
  );
} else {
  process.stdout.write(
    `${currentVersion} -> ${version} (${bump}, versionCode ${versionCode}, ` +
      `${commits.length} commit${commits.length === 1 ? '' : 's'} since ${lastTag ?? 'the beginning'})\n` +
      `release: ${kind === 'apk' ? 'APK' : 'OTA'} - ${reason}\n`,
  );
}
