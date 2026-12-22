#!/usr/bin/env node
// SpaceBalls — Meta Horizon Store APK preflight.
//
//   node scripts/check-apk.mjs app-release-signed.apk [--build-tools <dir>]
//   npm run apk:check -- app-release-signed.apk
//
// Uses Android build-tools aapt + apksigner (auto-found under
// %USERPROFILE%/.bubblewrap/android_sdk/build-tools or $ANDROID_HOME) to verify
// that the signed TWA APK satisfies Meta Horizon Store upload validation for an
// immersive WebXR PWA (VRC.Quest.Packaging.1/2/4/5/6 + "Application Manifests
// for Release Builds" + VRC.Quest.Functional.14):
//   - package com.newearthgames.spaceballs, versionCode / versionName present
//   - minSdk 29-34 (32 recommended), targetSdk 34, compileSdk 34 (app/build.gradle)
//   - <manifest android:installLocation="auto">
//   - <uses-feature android.hardware.vr.headtracking required="true" version="1">
//   - com.oculus.permission.USE_SCENE (and HAND_TRACKING)
//   - <application android:networkSecurityConfig="@xml/network_security_config">
//   - <meta-data android:name="com.oculus.supportedDevices" ...> lists quest3 + quest3s
//   - <meta-data android:name="com.oculus.ossplash.background" value="passthrough-contextual">
//   - LauncherActivity: android:excludeFromRecents="true"
//   - LauncherActivity: <meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive"/>
//     (literal or a string resource such as @string/horizonOSAppMode resolved from resources)
//   - LauncherActivity MAIN/LAUNCHER intent filter has <category android:name="com.oculus.intent.category.VR"/>
//   - debuggable false / absent
//   - APK Signature Scheme v2 verified; signer SHA-256 matches .well-known/assetlinks.json
//   - 64-bit compatible (no 32-bit-only native libraries), APK < 1 GB
// Exit codes: 0 all pass, 1 failures, 2 usage / missing build-tools / unreadable APK.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTree, parseResources } from './lib/apk-parse.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let btArg = '';
const btIdx = args.indexOf('--build-tools');
if (btIdx >= 0) { btArg = args[btIdx + 1] || ''; args.splice(btIdx, 2); }
const apkArg = args.find((a) => !a.startsWith('--'));
if (!apkArg) {
  console.error('Usage: node scripts/check-apk.mjs <app-release-signed.apk> [--build-tools <dir>]');
  process.exit(2);
}
const apk = path.resolve(apkArg);
if (!fs.existsSync(apk)) { console.error('APK not found: ' + apk); process.exit(2); }

function findBuildTools() {
  const candidates = [];
  if (btArg) candidates.push(btArg);
  const home = os.homedir();
  for (const base of [path.join(home, '.bubblewrap', 'android_sdk', 'build-tools'), process.env.ANDROID_HOME && path.join(process.env.ANDROID_HOME, 'build-tools'), process.env.ANDROID_SDK_ROOT && path.join(process.env.ANDROID_SDK_ROOT, 'build-tools')]) {
    if (!base || !fs.existsSync(base)) continue;
    for (const d of fs.readdirSync(base)) {
      const full = path.join(base, d);
      if (fs.existsSync(full) && fs.statSync(full).isDirectory()) candidates.push(full);
    }
  }
  const withTools = candidates.filter((d) => fs.existsSync(path.join(d, process.platform === 'win32' ? 'aapt.exe' : 'aapt')) || fs.existsSync(path.join(d, 'aapt')));
  withTools.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  return withTools[0] || '';
}

const bt = findBuildTools();
if (!bt) {
  console.error('Android build-tools (aapt) not found. Install via Android Studio SDK Manager or let Bubblewrap install its SDK,');
  console.error('or pass --build-tools "<path to build-tools/34.0.0>".');
  process.exit(2);
}
const isWin = process.platform === 'win32';
const aapt = path.join(bt, isWin ? 'aapt.exe' : 'aapt');
const apksigner = path.join(bt, isWin ? 'apksigner.bat' : 'apksigner');
function run(cmd, a) {
  if (isWin && /\.(bat|cmd)$/i.test(cmd)) {
    // cmd.exe batches need a command line; pass quoted paths verbatim so
    // directories with spaces (e.g. C:\Users\First Last\...) work.
    const quote = (s) => (/[\s"&|<>^]/.test(String(s)) ? '"' + String(s).replace(/"/g, '\\"') + '"' : String(s));
    const line = [cmd, ...a].map(quote).join(' ');
    const r = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"' + line + '"'], {
      encoding: 'utf8',
      windowsVerbatimArguments: true,
      maxBuffer: 32 * 1024 * 1024,
    });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
  }
  const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
}

const badging = run(aapt, ['dump', 'badging', apk]);
if (badging.error || !/package: name=/.test(badging.out)) {
  console.error('aapt dump badging failed: ' + (badging.error ? badging.error.message : badging.out.slice(0, 300)));
  process.exit(2);
}
const tree = run(aapt, ['dump', 'xmltree', apk, 'AndroidManifest.xml']);
const resDump = run(aapt, ['dump', '--values', 'resources', apk]);
const sig = fs.existsSync(apksigner) ? run(apksigner, ['verify', '--verbose', '--print-certs', apk]) : { status: -1, out: 'apksigner not found' };

const doc = parseTree(tree.out || '');
const resources = parseResources(resDump.out || '');
const manifest = doc.children.find((n) => n.name === 'manifest') || null;
const application = manifest ? manifest.children.find((n) => n.name === 'application') : null;
const childrenOf = (node, name) => (node ? node.children.filter((c) => c.name === name) : []);
const allOf = (node, name, out = []) => {
  if (!node) return out;
  for (const c of node.children) {
    if (c.name === name) out.push(c);
    allOf(c, name, out);
  }
  return out;
};
const attrStr = (node, key) => { const a = node && node.attrs[key]; return a ? a.str : null; };
const attrId = (node, key) => { const a = node && node.attrs[key]; return a ? (a.ref || a.str || '') : ''; };
const attrBool = (node, key) => {
  const a = node && node.attrs[key];
  if (!a) return null;
  if (a.str != null) return /^true$/i.test(a.str);
  if (a.num != null) return a.num !== 0n;
  return null;
};
const attrInt = (node, key) => {
  const a = node && node.attrs[key];
  if (!a) return null;
  if (a.str != null && /^-?\d+$/.test(a.str)) return Number(a.str);
  if (a.num != null) return Number(a.num);
  return null;
};
const resolveStr = (node, key) => {
  const a = node && node.attrs[key];
  if (!a) return null;
  if (a.str != null) return a.str;
  if (a.ref) {
    const r = resources.get(a.ref);
    if (r && r.str != null) return r.str;
  }
  return null;
};
const resolveName = (node, key) => {
  const a = node && node.attrs[key];
  if (!a) return '';
  if (a.str != null) return a.str;
  if (a.ref) {
    const r = resources.get(a.ref);
    if (r && r.name) return r.name;
  }
  return a.ref || '';
};
const metaData = (parent, name) => childrenOf(parent, 'meta-data').find((n) => attrStr(n, 'name') === name) || null;

let passed = 0, failed = 0;
const check = (ok, name, detail) => {
  if (ok) { passed++; console.log('PASS  ' + name + (detail ? ' — ' + detail : '')); }
  else { failed++; console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
};

// ---- badging ----
const pkg = (badging.out.match(/package: name='([^']+)'/) || [])[1];
const vc = (badging.out.match(/versionCode='([^']+)'/) || [])[1];
const vn = (badging.out.match(/versionName='([^']*)'/) || [])[1];
const minSdk = Number((badging.out.match(/sdkVersion:'(\d+)'/) || [])[1] || 0);
const targetSdk = Number((badging.out.match(/targetSdkVersion:'(\d+)'/) || [])[1] || 0);
const nativeCode = (badging.out.match(/native-code: (.+)/) || [])[1] || '';
check(pkg === 'com.newearthgames.spaceballs', 'package name is com.newearthgames.spaceballs', pkg || 'missing');
check(Number.isInteger(Number(vc)) && Number(vc) >= 1, 'versionCode present', 'versionCode=' + vc + ' versionName=' + vn);
check(minSdk >= 29 && minSdk <= 34, 'minSdkVersion in Meta accepted range 29-34 (32 recommended)', String(minSdk));
check(targetSdk === 34, 'targetSdkVersion is 34 (required for new immersive apps)', String(targetSdk));
{
  const abis = nativeCode.split(/[',\s]+/).filter((x) => /^(arm64-v8a|armeabi-v7a|x86|x86_64)$/.test(x));
  const ok = abis.length === 0 || abis.includes('arm64-v8a');
  check(ok, '64-bit compatible (no 32-bit-only native code)', abis.length ? abis.join(', ') : 'no native libraries');
}
{
  const size = fs.statSync(apk).size;
  check(size < 1024 * 1024 * 1024, 'APK under 1 GB', (size / 1024 / 1024).toFixed(1) + ' MB');
}

// ---- AndroidManifest.xml ----
if (!manifest) {
  check(false, 'AndroidManifest.xml parsed from aapt dump xmltree');
} else {
  // <manifest android:installLocation="auto">
  {
    const loc = manifest.attrs.installLocation;
    const ok = !!loc && (loc.str === 'auto' || (loc.str == null && attrInt(manifest, 'installLocation') === 0));
    check(ok, 'android:installLocation="auto" on <manifest>', loc ? (loc.str || String(attrInt(manifest, 'installLocation'))) : 'missing');
  }

  // headtracking uses-feature: required=true + version=1
  {
    const feat = childrenOf(manifest, 'uses-feature').find((n) => /android\.hardware\.vr\.headtracking/.test(attrStr(n, 'name') || ''));
    const req = feat ? attrBool(feat, 'required') : null;
    const ver = feat ? attrInt(feat, 'version') : null;
    check(!!feat && req === true && ver === 1, 'android.hardware.vr.headtracking required=true version=1 (immersive)', feat ? ('required=' + req + ' version=' + ver) : 'missing');
  }

  // permissions
  {
    const perms = childrenOf(manifest, 'uses-permission').map((n) => attrStr(n, 'name') || '');
    check(perms.includes('com.oculus.permission.USE_SCENE'), 'com.oculus.permission.USE_SCENE permission (mixed reality scene)', perms.includes('com.oculus.permission.USE_SCENE') ? 'present' : 'missing');
    check(perms.includes('com.oculus.permission.HAND_TRACKING'), 'com.oculus.permission.HAND_TRACKING permission (hand tracking)', perms.includes('com.oculus.permission.HAND_TRACKING') ? 'present' : 'missing');
  }

  if (!application) {
    check(false, '<application> element present in AndroidManifest.xml');
  } else {
    // networkSecurityConfig="@xml/network_security_config"
    {
      const nsc = application.attrs.networkSecurityConfig;
      const target = nsc ? resolveName(application, 'networkSecurityConfig') : '';
      const ok = !!nsc && (/network_security_config/.test(target) || (nsc.str || '').includes('network_security_config'));
      const shown = nsc ? (nsc.str || target || nsc.ref || 'present') : 'missing';
      check(ok, 'android:networkSecurityConfig points to @xml/network_security_config (VRC.Quest.Packaging.4)', shown);
    }

    // supportedDevices: quest3 + quest3s
    {
      const md = metaData(application, 'com.oculus.supportedDevices');
      const val = md ? (resolveStr(md, 'value') || attrStr(md, 'value') || '') : '';
      const tokens = val.split('|').map((s) => s.trim()).filter(Boolean);
      const ok = tokens.includes('quest3') && tokens.includes('quest3s');
      check(ok, 'com.oculus.supportedDevices lists quest3 and quest3s', val || 'missing');
    }

    // passthrough loading screen (VRC.Quest.Functional.14)
    {
      const md = metaData(application, 'com.oculus.ossplash.background');
      const val = md ? (resolveStr(md, 'value') || attrStr(md, 'value') || '') : '';
      check(val === 'passthrough-contextual', 'com.oculus.ossplash.background = passthrough-contextual (passthrough loading screen)', val || 'missing');
    }

    // debuggable false / absent
    {
      const dbg = application.attrs.debuggable;
      const ok = !dbg || attrBool(application, 'debuggable') === false;
      check(ok, 'release build (android:debuggable not true)', dbg ? (attrBool(application, 'debuggable') ? 'debuggable=true' : 'debuggable=false') : 'absent');
    }

    // LauncherActivity: excludeFromRecents, APP_MODE, MAIN/LAUNCHER/VR filter
    const launcher = childrenOf(application, 'activity').find((n) => /(?:^|[./])LauncherActivity$/.test(attrStr(n, 'name') || ''));
    if (!launcher) {
      check(false, 'LauncherActivity declared in AndroidManifest.xml');
    } else {
      const excl = attrBool(launcher, 'excludeFromRecents');
      check(excl === true, 'LauncherActivity android:excludeFromRecents="true"', excl === null ? 'missing' : String(excl));

      const modeMd = metaData(launcher, 'horizonos.pwa.APP_MODE');
      const modeVal = modeMd ? resolveStr(modeMd, 'value') : null;
      const modeRaw = modeMd ? ((modeMd.attrs.value && modeMd.attrs.value.raw) || '') : '';
      check(modeVal === 'immersive', 'horizonos.pwa.APP_MODE = immersive meta-data', modeMd ? (modeVal || modeRaw || 'unresolved') : 'missing');

      const filters = childrenOf(launcher, 'intent-filter');
      const launcherFilter = filters.find((f) => childrenOf(f, 'category').some((c) => attrStr(c, 'name') === 'android.intent.category.LAUNCHER'));
      const hasMain = !!launcherFilter && childrenOf(launcherFilter, 'action').some((a) => attrStr(a, 'name') === 'android.intent.action.MAIN');
      const hasVr = !!launcherFilter && childrenOf(launcherFilter, 'category').some((c) => attrStr(c, 'name') === 'com.oculus.intent.category.VR');
      check(hasMain && hasVr, 'LauncherActivity MAIN/LAUNCHER intent filter has com.oculus.intent.category.VR (immersive)', !launcherFilter ? 'no LAUNCHER filter' : ('MAIN=' + hasMain + ' VR=' + hasVr));
    }
  }
}

// ---- signature + assetlinks ----
const sha = ((sig.out.match(/certificate SHA-256 digest:\s*([0-9a-fA-F:]+)/) || [])[1] || '').toUpperCase().replace(/[^0-9A-F]/g, '');
check(sig.status === 0 && /Verified using v2 scheme[^:]*:\s*true/.test(sig.out), 'APK Signature Scheme v2 verified', sig.status === 0 ? 'apksigner ok' : sig.out.split('\n')[0]);
{
  let links = null;
  try { links = JSON.parse(fs.readFileSync(path.join(root, '.well-known', 'assetlinks.json'), 'utf8')); } catch (_) {}
  const fps = [];
  if (Array.isArray(links)) for (const l of links) {
    if (l && l.target && l.target.package_name === pkg && Array.isArray(l.target.sha256_cert_fingerprints)) {
      for (const f of l.target.sha256_cert_fingerprints) fps.push(String(f).toUpperCase().replace(/[^0-9A-F]/g, ''));
    }
  }
  const ok = !!sha && fps.includes(sha);
  check(ok, 'signing certificate SHA-256 matches .well-known/assetlinks.json', 'APK ' + (sha ? sha.match(/../g).join(':').slice(0, 23) + '…' : 'unknown') + ' | assetlinks ' + (fps.length ? fps[0].slice(0, 23) + '…' : 'none'));
  if (sha && /^146DE983C5730650/.test(sha)) console.log('NOTE  this is the Android DEBUG keystore fingerprint (14:6D:E9:83:C5:73:06:50…) — make sure you really signed with the debug key or use your release keystore.');
}

// ---- source project sanity (when run inside the repo with app/build.gradle) ----
const gradlePath = path.join(root, 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  const g = fs.readFileSync(gradlePath, 'utf8');
  check(/compileSdk(?:Version)?\s*(?:=\s*)?34/.test(g), 'repo app/build.gradle compileSdkVersion 34');
  check(/minSdk(?:Version)?\s*(?:=\s*)?32/.test(g), 'repo app/build.gradle minSdkVersion 32');
  check(/targetSdk(?:Version)?\s*(?:=\s*)?34/.test(g), 'repo app/build.gradle targetSdkVersion 34');
  check(/resValue\s+["']string["']\s*,\s*["']horizonOSAppMode["']\s*,\s*["']immersive["']/.test(g), "repo app/build.gradle resValue horizonOSAppMode 'immersive'");
  check(!/jcenter\(\)/.test(g), 'repo app/build.gradle has no jcenter()');
}
const twaPath = path.join(root, 'twa-manifest.json');
if (fs.existsSync(twaPath)) {
  try {
    const twa = JSON.parse(fs.readFileSync(twaPath, 'utf8'));
    check(twa.horizonOSAppMode === 'immersive' && twa.isMetaQuest === true, 'repo twa-manifest.json: isMetaQuest + horizonOSAppMode immersive');
    if (String(twa.applicationId || '0') === '0') console.log('NOTE  twa-manifest.json applicationId is "0" — fine for sideloading / no-IAP builds; set your numeric Horizon App ID for Store/IAP builds.');
  } catch (_) {}
}

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) console.log('Hint: run `node scripts/patch-bubblewrap-project.mjs <bubblewrap-project-dir>` after `bubblewrap update`, then rebuild.');
process.exitCode = failed > 0 ? 1 : 0;
