#!/usr/bin/env node
// SpaceBalls — patch a Bubblewrap TWA project so the built APK passes Meta
// Horizon Store upload validation (VRC.Quest.Packaging.1/3/4 + Meta release
// manifest requirements for an immersive WebXR PWA).
//
//   node scripts/patch-bubblewrap-project.mjs <bubblewrap-project-dir> [--bump]
//
// Run AFTER `bubblewrap update` (which regenerates the Gradle project from
// twa-manifest.json and resets several Meta requirements) and BEFORE
// `bubblewrap build`. Safe to run repeatedly (idempotent). `--bump` increments
// appVersionCode / versionCode (every Store upload needs a higher versionCode).
//
// What it fixes (per Meta "Package a PWA" + "Application Manifests for Release
// Builds" + "Android Manifest Settings" + VRC.Quest.Packaging.1/4):
//   twa-manifest.json : isMetaQuest=true, horizonOSAppMode="immersive",
//                       enableXRScene=true, minSdkVersion=32, (+ appVersionCode with --bump)
//   app/build.gradle  : compileSdkVersion 34, minSdkVersion 32, targetSdkVersion 34
//                       (with //noinspection ExpiredTargetSdkVersion), resValue
//                       horizonOSAppMode='immersive', jcenter() -> mavenCentral()
//   build.gradle      : jcenter() -> mavenCentral(); drops the conflicting
//                       allprojects repositories block when settings.gradle uses FAIL_ON_PROJECT_REPOS
//   AndroidManifest.xml:
//     - <manifest android:installLocation="auto">
//     - uses-permission USE_SCENE (+ HAND_TRACKING for Meta Quest)
//     - uses-feature android.hardware.vr.headtracking -> required="true" version="1" (immersive apps)
//     - <application android:networkSecurityConfig="@xml/network_security_config">
//     - <meta-data android:name="com.oculus.supportedDevices" android:value="quest3|quest3s" />
//     - <meta-data android:name="com.oculus.ossplash.background" android:value="passthrough-contextual" />
//       (VRC.Quest.Functional.14 passthrough loading screen for MR apps)
//     - LauncherActivity: android:excludeFromRecents="true"
//     - LauncherActivity: <meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive" />
//     - LauncherActivity LAUNCHER intent filter: MAIN action + com.oculus.intent.category.VR category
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

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Read/write an XML attribute on an opening tag (single or multi-line).
function getAttr(tag, name) {
  const re = new RegExp('\\s' + esc(name) + '\\s*=\\s*"([^"]*)"');
  const m = tag.match(re);
  return m ? m[1] : null;
}
function setAttr(tag, name, value) {
  const re = new RegExp('(\\s)' + esc(name) + '\\s*=\\s*"([^"]*)"');
  if (re.test(tag)) return tag.replace(re, (m, ws) => ws + name + '="' + value + '"');
  // Also normalise single-quoted attributes.
  const sq = new RegExp('(\\s)' + esc(name) + "\\s*=\\s*'([^']*)'");
  if (sq.test(tag)) return tag.replace(sq, (m, ws) => ws + name + '="' + value + '"');
  const multi = tag.match(/\n([ \t]*)(\/?)>\s*$/);
  if (multi) return tag.slice(0, multi.index) + '\n' + multi[1] + name + '="' + value + '"' + (multi[2] ? ' />' : '>');
  return tag.replace(/\s*(\/?)>\s*$/, ' ' + name + '="' + value + '"' + '$1>');
}

// ------------------------------------------------------------- twa-manifest ---
const twaPath = path.join(dir, 'twa-manifest.json');
let twa = null;
if (fs.existsSync(twaPath)) {
  twa = JSON.parse(fs.readFileSync(twaPath, 'utf8'));
  let n = 0;
  if (twa.isMetaQuest !== true) { twa.isMetaQuest = true; n++; }
  if (twa.horizonOSAppMode !== 'immersive') { twa.horizonOSAppMode = 'immersive'; n++; }
  if (twa.enableXRScene !== true) { twa.enableXRScene = true; n++; }
  if (twa.minSdkVersion !== 32) { twa.minSdkVersion = 32; n++; }
  if (bump) {
    twa.appVersionCode = (Number(twa.appVersionCode) || 1) + 1;
    n++;
  }
  if (n > 0) {
    fs.writeFileSync(twaPath, JSON.stringify(twa, null, 2) + '\n');
    changed += n;
    log(true, 'twa-manifest.json', n + ' change(s): isMetaQuest/horizonOSAppMode/enableXRScene/minSdkVersion' + (bump ? '/appVersionCode=' + twa.appVersionCode : ''));
  } else log(false, 'twa-manifest.json', 'already compliant');
  if (String(twa.applicationId || '0') === '0') {
    console.log('NOTE  twa-manifest.json applicationId is "0" — fine for sideloading / no-IAP builds; set your numeric Horizon App ID for Store/IAP builds.');
  }
}

// ------------------------------------------------------------ app/build.gradle ---
const bgPath = path.join(appDir, 'build.gradle');
if (fs.existsSync(bgPath)) {
  let s = fs.readFileSync(bgPath, 'utf8');
  let n = 0;
  s = s.replace(/compileSdk(?:Version)?\s*(?:=\s*)?(\d+)/, (m, v) => { if (Number(v) < 34) { n++; return 'compileSdkVersion 34'; } return m; });
  s = s.replace(/minSdk(?:Version)?\s*(?:=\s*)?(\d+)/, (m, v) => { if (Number(v) !== 32) { n++; return 'minSdkVersion 32'; } return m; });
  s = s.replace(/targetSdk(?:Version)?\s*(?:=\s*)?(\d+)/, (m, v) => {
    if (Number(v) !== 34) {
      n++;
      const at = s.indexOf(m);
      const before = s.slice(0, at);
      const indent = (before.split('\n').pop().match(/^\s*/) || [''])[0];
      const prevLine = before.replace(/\r?\n[ \t]*$/, '').split(/\r?\n/).pop() || '';
      const suppression = /\/\/noinspection ExpiredTargetSdkVersion/.test(prevLine) ? '' : '//noinspection ExpiredTargetSdkVersion\n' + indent;
      return suppression + 'targetSdkVersion 34';
    }
    return m;
  });
  // Bubblewrap emits resValue "string", "horizonOSAppMode", '<mode>'; the
  // compiled manifest resolves horizonos.pwa.APP_MODE from this resource, so
  // an older "2D" project must be switched to immersive as well.
  const modeRe = /(resValue\s+["']string["']\s*,\s*["']horizonOSAppMode["']\s*,\s*)(['"])([^'"]*)\2/;
  const modeMatch = s.match(modeRe);
  if (modeMatch) {
    if (modeMatch[3] !== 'immersive') {
      s = s.replace(modeRe, (m, prefix) => prefix + "'immersive'");
      n++;
    }
  } else if (/defaultConfig\s*\{/.test(s)) {
    const resLine = '            resValue "string", "horizonOSAppMode", \'immersive\'';
    if (/versionName\s+(?:"[^"]*"|'[^']*')\s*\r?\n/.test(s)) {
      s = s.replace(/(versionName\s+(?:"[^"]*"|'[^']*')\s*\r?\n)/, '$1' + resLine + '\n');
    } else {
      s = s.replace(/defaultConfig\s*\{\s*\r?\n/, (m) => m + resLine + '\n');
    }
    n++;
  }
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
const isMetaQuest = !twa || twa.isMetaQuest === true;
const appModeValue = immersive ? 'immersive' : '2D';
if (fs.existsSync(manifestPath)) {
  let s = fs.readFileSync(manifestPath, 'utf8');
  let n = 0;
  const notes = [];
  const count = (before, after) => { if (before !== after) n++; return after; };

  // 0) <manifest android:installLocation="auto"> (Meta release manifest spec)
  s = s.replace(/<manifest\b[^>]*>/, (tag) => count(tag, setAttr(tag, 'android:installLocation', 'auto')));

  // 1) Permissions: USE_SCENE (enableXRScene) + HAND_TRACKING for Meta Quest.
  if (!s.includes('com.oculus.permission.USE_SCENE')) {
    s = s.replace(/<application\b/, '<uses-permission android:name="com.oculus.permission.USE_SCENE" />\n\n    <application');
    n++;
  }
  if (isMetaQuest && !s.includes('com.oculus.permission.HAND_TRACKING')) {
    s = s.replace(/<application\b/, '<uses-permission android:name="com.oculus.permission.HAND_TRACKING" />\n\n    <application');
    n++;
  }

  // 2) headtracking required=true version=1 for immersive apps (Bubblewrap sets false)
  let foundHead = false;
  s = s.replace(/<uses-feature\b[^>]*android\.hardware\.vr\.headtracking[^>]*>/g, (tag) => {
    foundHead = true;
    let t = tag;
    if (immersive) t = setAttr(t, 'android:required', 'true');
    if (!/\sandroid:version\s*=/.test(t)) t = setAttr(t, 'android:version', '1');
    return count(tag, t);
  });
  if (!foundHead && immersive) {
    s = s.replace(/<application\b/, '<uses-feature android:name="android.hardware.vr.headtracking" android:required="true" android:version="1" />\n\n    <application');
    n++;
  }

  // 3) <application> attributes + application-level meta-data.
  const appMatch = s.match(/<application\b[^>]*>/);
  if (appMatch) {
    let appTag = appMatch[0];
    if (getAttr(appTag, 'android:networkSecurityConfig') !== '@xml/network_security_config') {
      const next = setAttr(appTag, 'android:networkSecurityConfig', '@xml/network_security_config');
      if (next !== appTag) { appTag = next; n++; }
    }
    let additions = '';
    if (!s.includes('com.oculus.supportedDevices')) {
      additions += '\n\n        <meta-data\n            android:name="com.oculus.supportedDevices"\n            android:value="quest3|quest3s" />';
      n++;
    }
    if (immersive && !s.includes('com.oculus.ossplash.background')) {
      additions += '\n\n        <meta-data\n            android:name="com.oculus.ossplash.background"\n            android:value="passthrough-contextual" />';
      n++;
    }
    s = s.slice(0, appMatch.index) + appTag + additions + s.slice(appMatch.index + appMatch[0].length);
  } else notes.push('<application> tag not found');

  // 3b) Normalise existing application-level meta-data values.
  if (s.includes('com.oculus.supportedDevices')) {
    s = s.replace(/<meta-data\b[^>]*android:name="com\.oculus\.supportedDevices"[^>]*\/?>/g, (tag) => {
      const cur = getAttr(tag, 'android:value') || '';
      const tokens = cur.split('|').map((t) => t.trim()).filter(Boolean);
      for (const need of ['quest3', 'quest3s']) if (!tokens.includes(need)) tokens.push(need);
      const next = setAttr(tag, 'android:value', tokens.join('|'));
      return count(tag, next);
    });
  }
  if (immersive && s.includes('com.oculus.ossplash.background')) {
    s = s.replace(/<meta-data\b[^>]*android:name="com\.oculus\.ossplash\.background"[^>]*\/?>/g, (tag) => {
      const next = setAttr(tag, 'android:value', 'passthrough-contextual');
      return count(tag, next);
    });
  }

  // 4) LauncherActivity: excludeFromRecents, APP_MODE meta-data, VR category in
  //    its MAIN/LAUNCHER intent-filter. Scope every edit to the activity block
  //    so the VR category on PermissionRequestActivity can't mask a missing one.
  //    Exact launcher class match: do not confuse ManageDataLauncherActivity
  //    (which Bubblewrap declares first) with LauncherActivity.
  const actRe = /(<activity\b[^>]*android:name="(?:[^"]*[./])?LauncherActivity"[^>]*>)([\s\S]*?)(<\/activity>)/;
  const actMatch = s.match(actRe);
  if (actMatch) {
    let openTag = actMatch[1];
    let body = actMatch[2];
    const closeTag = actMatch[3];
    let openNext = setAttr(openTag, 'android:excludeFromRecents', 'true');
    if (openNext !== openTag) { n++; openTag = openNext; }

    // APP_MODE meta-data: use a literal immersive/2D value (overrides a stale
    // @string/horizonOSAppMode reference too).
    const modeMetaRe = /<meta-data\b[^>]*android:name="horizonos\.pwa\.APP_MODE"[^>]*\/?>/;
    if (modeMetaRe.test(body)) {
      body = body.replace(modeMetaRe, (tag) => count(tag, setAttr(tag, 'android:value', appModeValue)));
    } else {
      const indent = ((openTag.match(/\n([ \t]*)\S/) || [])[1] || '            ') + '    ';
      body = '\n' + indent + '<meta-data\n' + indent + '    android:name="horizonos.pwa.APP_MODE"\n' + indent + '    android:value="' + appModeValue + '" />' + body;
      n++;
    }

    // Intent filters inside the launcher activity.
    body = body.replace(/<intent-filter\b[^>]*>[\s\S]*?<\/intent-filter>/g, (filter) => {
      if (!/android\.intent\.category\.LAUNCHER/.test(filter)) return filter;
      let next = filter;
      const catRe = /^([ \t]*)<category\s+android:name="android\.intent\.category\.LAUNCHER"[^>]*\/>/m;
      const catM = next.match(catRe);
      if (catM) {
        const catIndent = catM[1];
        const hasMain = /android\.intent\.action\.MAIN/.test(next);
        if (!hasMain) {
          const at = catM.index;
          next = next.slice(0, at) + catIndent + '<action android:name="android.intent.action.MAIN" />\n' + next.slice(at);
          n++;
        }
        if (immersive && !/com\.oculus\.intent\.category\.VR/.test(next)) {
          const m2 = next.match(catRe);
          const at = m2.index + m2[0].length;
          next = next.slice(0, at) + '\n' + m2[1] + '<category android:name="com.oculus.intent.category.VR" />' + next.slice(at);
          n++;
        }
      } else if (immersive && !/com\.oculus\.intent\.category\.VR/.test(next)) {
        notes.push('LAUNCHER intent-filter not found — add <category android:name="com.oculus.intent.category.VR" /> manually');
      }
      return next;
    });

    s = s.slice(0, actMatch.index) + openTag + body + closeTag + s.slice(actMatch.index + actMatch[0].length);
  } else {
    notes.push('LauncherActivity block not found — add excludeFromRecents, horizonos.pwa.APP_MODE meta-data and the VR category manually');
  }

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
