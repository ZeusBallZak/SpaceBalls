#!/usr/bin/env node
// SpaceBalls — Meta Horizon Store APK preflight.
//
//   node scripts/check-apk.mjs app-release-signed.apk [--build-tools <dir>]
//   npm run apk:check -- app-release-signed.apk
//
// Uses Android build-tools aapt + apksigner (auto-found under
// %USERPROFILE%/.bubblewrap/android_sdk/build-tools or $ANDROID_HOME) to verify
// that the signed TWA APK satisfies Meta Horizon Store upload validation for an
// immersive WebXR PWA:
//   - package com.newearthgames.spaceballs, versionCode / versionName present
//   - minSdk 29-34 (32), targetSdk 34, compileSdk 34 (in app/build.gradle)
//   - android.hardware.vr.headtracking required=true (immersive)
//   - <category android:name="com.oculus.intent.category.VR"/> in the launcher filter
//   - <meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive"/>
//   - <meta-data android:name="com.oculus.supportedDevices" ...> lists quest3
//   - com.oculus.permission.USE_SCENE, android:networkSecurityConfig
//   - debuggable false / absent, installLocation auto (or absent)
//   - APK Signature Scheme v2 verified; signer SHA-256 matches .well-known/assetlinks.json
//   - 64-bit compatible (no 32-bit-only native libraries), APK < 1 GB
// Exit codes: 0 all pass, 1 failures, 2 usage / missing build-tools / unreadable APK.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  const r = spawnSync(cmd, a, { encoding: 'utf8', shell: isWin && cmd.endsWith('.bat'), maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
}

const badging = run(aapt, ['dump', 'badging', apk]);
if (badging.error || !/package: name=/.test(badging.out)) {
  console.error('aapt dump badging failed: ' + (badging.error ? badging.error.message : badging.out.slice(0, 300)));
  process.exit(2);
}
const tree = run(aapt, ['dump', 'xmltree', apk, 'AndroidManifest.xml']);
const sig = fs.existsSync(apksigner) ? run(apksigner, ['verify', '--verbose', '--print-certs', apk]) : { status: -1, out: 'apksigner not found' };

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
const T = tree.out || '';
check(/com\.oculus\.intent\.category\.VR/.test(T), 'launcher intent filter has com.oculus.intent.category.VR (immersive)');
{
  const m = T.match(/horizonos\.pwa\.APP_MODE[\s\S]{0,200}/);
  const ok = !!m && /immersive/.test(m[0]);
  check(ok, 'horizonos.pwa.APP_MODE = immersive meta-data', m ? m[0].split('\n').slice(1, 4).join(' ').replace(/\s+/g, ' ').slice(0, 90) : 'missing');
}
{
  const m = T.match(/com\.oculus\.supportedDevices[\s\S]{0,220}/);
  const ok = !!m && /quest3/.test(m[0]);
  check(ok, 'com.oculus.supportedDevices lists quest3 (and quest3s)', m ? m[0].split('\n').slice(1, 5).join(' ').replace(/\s+/g, ' ').slice(0, 110) : 'missing');
}
{
  const m = T.match(/android\.hardware\.vr\.headtracking[\s\S]{0,360}/);
  const ok = !!m && /required[^\n]*true|0xffffffff/.test(m[0]);
  check(ok, 'android.hardware.vr.headtracking declared required for immersive apps', m ? 'present' : 'missing');
}
check(/com\.oculus\.permission\.USE_SCENE/.test(T), 'com.oculus.permission.USE_SCENE permission (mixed reality scene)');
check(/networkSecurityConfig/.test(T), 'android:networkSecurityConfig present on <application> (VRC.Quest.Packaging.4)');
check(!/debuggable[^\n]*0xffffffff/.test(T) && !/debuggable[^\n]*true/.test(T), 'release build (android:debuggable not true)');
{
  const m = T.match(/installLocation[^\n]*/);
  const ok = !m || /auto|0x0\b|\b0\b/.test(m[0]);
  check(ok, 'installLocation auto (or default)', m ? m[0].trim() : 'default auto');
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
  check(/compileSdkVersion\s+34/.test(g), 'repo app/build.gradle compileSdkVersion 34');
  check(/minSdkVersion\s+32/.test(g), 'repo app/build.gradle minSdkVersion 32');
  check(/targetSdkVersion\s+34/.test(g), 'repo app/build.gradle targetSdkVersion 34');
  check(!/jcenter\(\)/.test(g), 'repo app/build.gradle has no jcenter()');
}
const twaPath = path.join(root, 'twa-manifest.json');
if (fs.existsSync(twaPath)) {
  try {
    const twa = JSON.parse(fs.readFileSync(twaPath, 'utf8'));
    check(twa.horizonOSAppMode === 'immersive' && twa.isMetaQuest === true, 'repo twa-manifest.json: isMetaQuest + horizonOSAppMode immersive');
    if (String(twa.applicationId || '0') === '0') console.log('NOTE  twa-manifest.json applicationId is "0" — use your numeric Horizon App ID for the Store build.');
  } catch (_) {}
}

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) console.log('Hint: run `node scripts/patch-bubblewrap-project.mjs <bubblewrap-project-dir>` after `bubblewrap update`, then rebuild.');
process.exitCode = failed > 0 ? 1 : 0;
