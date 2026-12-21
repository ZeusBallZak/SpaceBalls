#!/usr/bin/env node
// SpaceBalls — patch a Bubblewrap TWA project so the built APK passes Meta
// Horizon Store upload validation (VRC.Quest.Packaging.1/3/4 + Meta manifest
// requirements for an immersive WebXR PWA).
//
//   node scripts/patch-bubblewrap-project.mjs <bubblewrap-project-dir> [--bump]
//
// Run AFTER `bubblewrap update` (which regenerates the Gradle project from
// twa-manifest.json and resets several Meta requirements) and BEFORE
// `bubblewrap build`. Safe to run repeatedly (idempotent). `--bump` increments
// appVersionCode / versionCode (every Store upload needs a higher versionCode).
//
// What it fixes:
//   twa-manifest.json : isMetaQuest=true, horizonOSAppMode="immersive", minSdkVersion=32, (+ versionCode with --bump)
//   app/build.gradle  : compileSdkVersion 34, minSdkVersion 32, targetSdkVersion 34
//                       (with //noinspection ExpiredTargetSdkVersion), jcenter() -> mavenCentral()
//   build.gradle      : jcenter() -> mavenCentral(); drops the conflicting
//                       allprojects repositories block when settings.gradle uses FAIL_ON_PROJECT_REPOS
//   AndroidManifest.xml:
//     - uses-feature android.hardware.vr.headtracking -> android:required="true" (immersive apps)
//     - <category android:name="com.oculus.intent.category.VR" /> in the LAUNCHER intent filter
//     - <meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive" /> on LauncherActivity
//     - <meta-data android:name="com.oculus.supportedDevices" android:value="quest3|quest3s" /> in <application>
//     - android:networkSecurityConfig="@xml/network_security_config" on <application>
//   app/src/main/res/xml/network_security_config.xml : cleartextTrafficPermitted="false"

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const bump = args.includes('--bump');
const dirArg = args.find((a) => !a.startsWith('--'));
if (!dirArg) {
  console.error('Usage: node scripts/patch-bubblewrap-project.mjs <bubblewrap-project-dir> [--bump]');
  process.exit(2);
}
const dir = path.resolve(dirArg);
const appDir = path.join(dir, 'app');
if (!fs.existsSync(path.join(dir, 'twa-manifest.json')) && !fs.existsSync(path.join(appDir, 'build.gradle'))) {
  console.error('Not a Bubblewrap project (no twa-manifest.json / app/build.gradle): ' + dir);
  process.exit(2);
}

let changed = 0;
const log = (ok, name, msg) => console.log((ok ? 'PATCH ' : 'SKIP  ') + name + (msg ? ' — ' + msg : ''));

// ------------------------------------------------------------- twa-manifest ---
const twaPath = path.join(dir, 'twa-manifest.json');
let twa = null;
if (fs.existsSync(twaPath)) {
  twa = JSON.parse(fs.readFileSync(twaPath, 'utf8'));
  let n = 0;
  if (twa.isMetaQuest !== true) { twa.isMetaQuest = true; n++; }
  if (twa.horizonOSAppMode !== 'immersive') { twa.horizonOSAppMode = 'immersive'; n++; }
  if (!(twa.minSdkVersion >= 29 && twa.minSdkVersion <= 34) || twa.minSdkVersion !== 32) { twa.minSdkVersion = 32; n++; }
  if (bump) {
    twa.appVersionCode = (Number(twa.appVersionCode) || 1) + 1;
    n++;
  }
  if (n > 0) {
    fs.writeFileSync(twaPath, JSON.stringify(twa, null, 2) + '\n');
    changed += n;
    log(true, 'twa-manifest.json', n + ' change(s): isMetaQuest/horizonOSAppMode/minSdkVersion' + (bump ? '/appVersionCode=' + twa.appVersionCode : ''));
  } else log(false, 'twa-manifest.json', 'already compliant');
  if (String(twa.applicationId || '0') === '0') {
    console.log('NOTE  twa-manifest.json applicationId is "0" — set it to your numeric Horizon App ID before the Store build.');
  }
}

// ------------------------------------------------------------ app/build.gradle ---
const bgPath = path.join(appDir, 'build.gradle');
if (fs.existsSync(bgPath)) {
  let s = fs.readFileSync(bgPath, 'utf8');
  let n = 0;
  s = s.replace(/compileSdkVersion\s+(\d+)/, (m, v) => { if (Number(v) < 34) { n++; return 'compileSdkVersion 34'; } return m; });
  s = s.replace(/minSdkVersion\s+(\d+)/, (m, v) => { if (Number(v) !== 32) { n++; return 'minSdkVersion 32'; } return m; });
  s = s.replace(/targetSdkVersion\s+(\d+)/, (m, v) => {
    if (Number(v) !== 34) {
      n++;
      const indent = (s.slice(0, s.indexOf(m)).split('\n').pop().match(/^\s*/) || [''])[0];
      return '//noinspection ExpiredTargetSdkVersion\n' + indent + 'targetSdkVersion 34';
    }
    return m;
  });
  if (s.includes('jcenter()')) { s = s.split('jcenter()').join('mavenCentral()'); n++; }
  if (bump) {
    s = s.replace(/versionCode\s+(\d+)/, (m, v) => { n++; return 'versionCode ' + (Number(v) + 1); });
  }
  if (n > 0) { fs.writeFileSync(bgPath, s); changed += n; log(true, 'app/build.gradle', n + ' change(s)'); }
  else log(false, 'app/build.gradle', 'already compliant');
} else log(false, 'app/build.gradle', 'not found (run bubblewrap update first)');

// ----------------------------------------------------------------- build.gradle ---
const rgPath = path.join(dir, 'build.gradle');
const sgPath = path.join(dir, 'settings.gradle');
if (fs.existsSync(rgPath)) {
  let s = fs.readFileSync(rgPath, 'utf8');
  let n = 0;
  if (s.includes('jcenter()')) { s = s.split('jcenter()').join('mavenCentral()'); n++; }
  const sg = fs.existsSync(sgPath) ? fs.readFileSync(sgPath, 'utf8') : '';
  if (sg.includes('FAIL_ON_PROJECT_REPOS') && /allprojects\s*\{[\s\S]*?repositories\s*\{[\s\S]*?\}\s*\}/.test(s)) {
    s = s.replace(/\r?\nallprojects\s*\{[\s\S]*?\n\}\r?\n/, '\n');
    n++;
  }
  if (n > 0) { fs.writeFileSync(rgPath, s); changed += n; log(true, 'build.gradle', n + ' change(s): mavenCentral / repositories conflict removed'); }
  else log(false, 'build.gradle', 'already compliant');
} else log(false, 'build.gradle', 'not found');

// ------------------------------------------------------ AndroidManifest.xml ---
const manifestPath = path.join(appDir, 'src', 'main', 'AndroidManifest.xml');
const immersive = !twa || twa.horizonOSAppMode === 'immersive';
if (fs.existsSync(manifestPath)) {
  let s = fs.readFileSync(manifestPath, 'utf8');
  let n = 0;
  const notes = [];
  // 1) headtracking required=true for immersive apps (Bubblewrap sets false)
  s = s.replace(/<uses-feature\b[^>]*android\.hardware\.vr\.headtracking[^>]*>/g, (tag) => {
    if (immersive && /android:required="false"/.test(tag)) { n++; return tag.replace('android:required="false"', 'android:required="true"'); }
    return tag;
  });
  // 2) LauncherActivity: horizonos.pwa.APP_MODE meta-data when missing
  if (!s.includes('horizonos.pwa.APP_MODE')) {
    const actRe = /<activity\b[^>]*android:name="[^"]*LauncherActivity"[^>]*>/;
    const m = s.match(actRe);
    if (m) {
      const insertAt = m.index + m[0].length;
      s = s.slice(0, insertAt) + '\n            <meta-data\n                android:name="horizonos.pwa.APP_MODE"\n                android:value="' + (immersive ? 'immersive' : '2D') + '" />' + s.slice(insertAt);
      n++;
    } else notes.push('LauncherActivity block not found — add horizonos.pwa.APP_MODE meta-data manually');
  }
  // 3) com.oculus.intent.category.VR next to the LAUNCHER category
  if (immersive && !s.includes('com.oculus.intent.category.VR')) {
    const m = s.match(/^([ \t]*)<category\s+android:name="android\.intent\.category\.LAUNCHER"\s*\/>/m);
    if (m) {
      const at = m.index + m[0].length;
      s = s.slice(0, at) + '\n' + m[1] + '<category android:name="com.oculus.intent.category.VR" />' + s.slice(at);
      n++;
    } else notes.push('LAUNCHER intent-filter not found — add <category android:name="com.oculus.intent.category.VR" /> manually');
  }
  // 4) <application> attributes + supportedDevices meta-data
  const appMatch = s.match(/<application\b[^>]*>/);
  if (appMatch) {
    let appTag = appMatch[0];
    if (!/android:networkSecurityConfig=/.test(appTag)) {
      appTag = appTag.replace(/\s*>$/, '\n        android:networkSecurityConfig="@xml/network_security_config">');
      n++;
    }
    let insertAfter = appTag;
    if (!s.includes('com.oculus.supportedDevices')) {
      insertAfter += '\n\n        <meta-data\n            android:name="com.oculus.supportedDevices"\n            android:value="quest3|quest3s" />';
      n++;
    }
    s = s.slice(0, appMatch.index) + insertAfter + s.slice(appMatch.index + appMatch[0].length);
  } else notes.push('<application> tag not found');
  if (n > 0) { fs.writeFileSync(manifestPath, s); changed += n; log(true, 'AndroidManifest.xml', n + ' change(s)'); }
  else log(false, 'AndroidManifest.xml', 'already compliant');
  for (const note of notes) console.log('NOTE  ' + note);
} else {
  log(false, 'AndroidManifest.xml', 'not found — run bubblewrap update first, then run this script again');
}

// ------------------------------------------- res/xml/network_security_config ---
const xmlDir = path.join(appDir, 'src', 'main', 'res', 'xml');
const nscPath = path.join(xmlDir, 'network_security_config.xml');
const nsc = '<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n    <base-config cleartextTrafficPermitted="false" />\n</network-security-config>\n';
if (!fs.existsSync(nscPath) || fs.readFileSync(nscPath, 'utf8') !== nsc) {
  fs.mkdirSync(xmlDir, { recursive: true });
  fs.writeFileSync(nscPath, nsc);
  changed++;
  log(true, 'res/xml/network_security_config.xml', 'written (cleartext refused)');
} else log(false, 'res/xml/network_security_config.xml', 'already present');

console.log('\n' + (changed > 0 ? changed + ' change(s) applied.' : 'Nothing to change — project is compliant.'));
console.log('Next: bubblewrap.cmd update is NOT needed after this script; run `bubblewrap.cmd build`, then');
console.log('      node scripts/check-apk.mjs app-release-signed.apk');
