// APK preparation tests: `node tests/apk-prep.test.mjs`
// Exercises scripts/patch-bubblewrap-project.mjs on a template-like Bubblewrap
// fixture (SDK 32/23, jcenter, Meta manifest entries missing or stale) and
// checks the APK preflight script/tokens.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTree, parseResources } from '../scripts/lib/apk-parse.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const patchScript = path.join(root, 'scripts', 'patch-bubblewrap-project.mjs');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

function makeFixture({ appMode = '2D', supportedDevices = null, ossplash = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spaceballs-bw-'));
  fs.mkdirSync(path.join(dir, 'app', 'src', 'main'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'twa-manifest.json'), JSON.stringify({
    packageId: 'com.newearthgames.spaceballs', applicationId: '0', host: 'spaceballsballs.netlify.app',
    isMetaQuest: true, horizonOSAppMode: 'immersive', enableXRScene: true, minSdkVersion: 23,
    appVersionCode: 1, appVersionName: '1.01',
  }, null, 2));
  fs.writeFileSync(path.join(dir, 'app', 'build.gradle'), [
    'android {',
    '        compileSdkVersion 32',
    '    namespace "com.newearthgames.spaceballs"',
    '    defaultConfig {',
    '        applicationId "com.newearthgames.spaceballs"',
    '        minSdkVersion 23',
    '        targetSdkVersion 32',
    '        versionCode 1',
    '        versionName "1.01"',
    '',
    '        resValue "string", "appName", twaManifest.name',
    '        resValue "string", "horizonOSAppMode", \'' + appMode + '\'',
    '    }',
    '}',
    'dependencies {',
    "    implementation 'com.meta.androidbrowserhelper:horizonpermissions:1.0.0'",
    '}',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'build.gradle'), [
    'buildscript {',
    '    repositories {',
    '        google()',
    '        jcenter()',
    '    }',
    '}',
    '',
    'allprojects {',
    '    repositories {',
    '        mavenLocal()',
    '        google()',
    '        jcenter()',
    '    }',
    '}',
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'settings.gradle'), "dependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n}\ninclude ':app'\n");
  const extraAppMeta = (supportedDevices ? `
        <meta-data android:name="com.oculus.supportedDevices" android:value="${supportedDevices}" />` : '') + (ossplash ? `
        <meta-data android:name="com.oculus.ossplash.background" android:value="${ossplash}" />` : '');
  fs.writeFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.newearthgames.spaceballs">
    <uses-permission android:name="com.oculus.permission.USE_SCENE"/>
    <uses-feature
        android:name="android.hardware.vr.headtracking"
        android:required="false"
        android:version="1" />
    <uses-feature android:name="oculus.software.handtracking" android:required="false" />
    <application
        android:name="Application"
        android:allowBackup="true"
        android:label="@string/appName"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Translucent.NoTitleBar">${extraAppMeta}
        <activity android:name="com.meta.androidbrowserhelper.trusted.ManageDataLauncherActivity"
            android:exported="false"
            android:excludeFromRecents="true">
        </activity>
        <activity android:name="LauncherActivity"
            android:alwaysRetainTaskState="true"
            android:screenOrientation="landscape"
            android:exported="true">
            <meta-data android:name="horizonos.pwa.APP_MODE"
                android:value="@string/horizonOSAppMode" />
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
        <activity android:name="com.meta.androidbrowserhelper.horizonpermissions.PermissionRequestActivity"
            android:exported="false">
            <intent-filter>
                <action android:name="com.meta.androidbrowserhelper.horizonpermissions.permissions.REQUEST"/>
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="com.oculus.intent.category.VR" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`);
  return dir;
}

function launcherBlock(manifest) {
  const start = manifest.indexOf('android:name="LauncherActivity"');
  return start >= 0 ? manifest.slice(start, manifest.indexOf('</activity>', start)) : '';
}

test('patch-bubblewrap-project fixes SDK levels, jcenter, stale app mode and every Meta release-manifest entry', () => {
  const dir = makeFixture({ appMode: '2D' });
  try {
    const r = spawnSync(process.execPath, [patchScript, dir, '--bump'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const appGradle = fs.readFileSync(path.join(dir, 'app', 'build.gradle'), 'utf8');
    assert.ok(/compileSdkVersion 34/.test(appGradle), 'compileSdk 34');
    assert.ok(/minSdkVersion 32/.test(appGradle), 'minSdk 32');
    assert.ok(/\/\/noinspection ExpiredTargetSdkVersion\s*\n\s*targetSdkVersion 34/.test(appGradle), 'targetSdk 34 with lint suppression');
    assert.ok(/resValue "string", "horizonOSAppMode", 'immersive'/.test(appGradle), 'stale 2D horizonOSAppMode resValue switched to immersive');
    assert.ok(/versionCode 2/.test(appGradle), 'versionCode bumped');
    assert.ok(!appGradle.includes('jcenter()'), 'jcenter removed from app/build.gradle');

    const rootGradle = fs.readFileSync(path.join(dir, 'build.gradle'), 'utf8');
    assert.ok(!rootGradle.includes('jcenter()'), 'jcenter removed from build.gradle');
    assert.ok(!/allprojects\s*\{/.test(rootGradle), 'allprojects repositories block removed (FAIL_ON_PROJECT_REPOS)');
    assert.ok(rootGradle.includes('mavenCentral()'), 'mavenCentral used');

    const manifest = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    assert.ok(/<manifest\b[^>]*android:installLocation="auto"/.test(manifest), 'manifest installLocation=auto');
    assert.ok(/android:name="android\.hardware\.vr\.headtracking"[\s\S]*?android:required="true"[\s\S]*?android:version="1"/.test(manifest), 'headtracking required=true version=1');
    assert.ok(/<uses-permission android:name="com\.oculus\.permission\.HAND_TRACKING" \/>/.test(manifest), 'HAND_TRACKING permission added');
    assert.ok(manifest.includes('com.oculus.permission.USE_SCENE'), 'existing USE_SCENE permission preserved');
    assert.ok(/<application[^>]*android:networkSecurityConfig="@xml\/network_security_config"/.test(manifest), 'networkSecurityConfig attribute on <application>');
    assert.ok(/com\.oculus\.supportedDevices[\s\S]*?android:value="quest3\|quest3s"/.test(manifest), 'supportedDevices quest3|quest3s');
    assert.ok(/com\.oculus\.ossplash\.background[\s\S]*?android:value="passthrough-contextual"/.test(manifest), 'passthrough loading screen meta-data');

    const launch = launcherBlock(manifest);
    assert.ok(launch.length > 0, 'LauncherActivity block found');
    assert.ok(/LauncherActivity[\s\S]*?android:excludeFromRecents="true"/.test(manifest), 'LauncherActivity excludeFromRecents=true');
    assert.ok(/<meta-data android:name="horizonos\.pwa\.APP_MODE"\s+android:value="immersive" \/>/.test(launch), 'APP_MODE meta-data literal immersive');
    assert.ok(/android\.intent\.category\.LAUNCHER" \/>\s*\n\s*<category android:name="com\.oculus\.intent\.category\.VR" \/>/.test(launch), 'VR category added inside the LAUNCHER intent filter');
    assert.equal((manifest.match(/com\.oculus\.intent\.category\.VR/g) || []).length, 2, 'existing PermissionRequestActivity VR category kept, launcher got its own');

    const nsc = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'), 'utf8');
    assert.ok(nsc.includes('cleartextTrafficPermitted="false"') && nsc.includes('<network-security-config>'), 'network security config written');

    const twa = JSON.parse(fs.readFileSync(path.join(dir, 'twa-manifest.json'), 'utf8'));
    assert.equal(twa.isMetaQuest, true);
    assert.equal(twa.horizonOSAppMode, 'immersive');
    assert.equal(twa.enableXRScene, true);
    assert.equal(twa.minSdkVersion, 32);
    assert.equal(twa.appVersionCode, 2, 'appVersionCode bumped');

    // Idempotent: a second run (no --bump) changes nothing and adds no duplicates.
    const r2 = spawnSync(process.execPath, [patchScript, dir], { encoding: 'utf8' });
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    const manifest2 = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    assert.equal((manifest2.match(/com\.oculus\.supportedDevices/g) || []).length, 1, 'supportedDevices not duplicated');
    assert.equal((manifest2.match(/com\.oculus\.ossplash\.background/g) || []).length, 1, 'ossplash meta-data not duplicated');
    assert.equal((manifest2.match(/com\.oculus\.intent\.category\.VR/g) || []).length, 2, 'VR category not duplicated');
    assert.equal((manifest2.match(/horizonos\.pwa\.APP_MODE/g) || []).length, 1, 'APP_MODE not duplicated');
    assert.equal((manifest2.match(/android:networkSecurityConfig/g) || []).length, 1, 'networkSecurityConfig not duplicated');
    assert.equal((manifest2.match(/android:excludeFromRecents/g) || []).length, 2, 'excludeFromRecents not duplicated');
    assert.equal((manifest2.match(/android:installLocation/g) || []).length, 1, 'installLocation not duplicated');
    assert.ok(r2.stdout.includes('Nothing to change'), 'second run reports nothing to change');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('patch-bubblewrap-project normalises stale supportedDevices, black splash background and double-quoted app mode', () => {
  const dir = makeFixture({ appMode: '2D', supportedDevices: 'quest2|quest3', ossplash: 'black' });
  try {
    const gPath = path.join(dir, 'app', 'build.gradle');
    fs.writeFileSync(gPath, fs.readFileSync(gPath, 'utf8').replace("'2D'", '"2D"'));
    const r = spawnSync(process.execPath, [patchScript, dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const manifest = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    assert.ok(/com\.oculus\.supportedDevices[\s\S]*?android:value="quest2\|quest3\|quest3s"/.test(manifest), 'existing devices kept and quest3s added');
    assert.ok(/com\.oculus\.ossplash\.background[\s\S]*?android:value="passthrough-contextual"/.test(manifest), 'black splash overridden for MR app');
    const appGradle = fs.readFileSync(gPath, 'utf8');
    assert.ok(/resValue "string", "horizonOSAppMode", 'immersive'/.test(appGradle), 'double-quoted 2D resValue switched to immersive');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('APK manifest parser reads aapt xmltree + resource dumps (string refs, booleans, exact LauncherActivity)', () => {
  const xml = `N: android=http://schemas.android.com/apk/res/android
  E: manifest (line=2)
    A: android:installLocation(0x0101020e)=(type 0x10) 0x0
    E: uses-feature (line=3)
      A: android:name(0x01010003)="android.hardware.vr.headtracking" (Raw: "android.hardware.vr.headtracking")
      A: android:required(0x0101028e)=(type 0x12) 0xffffffff
      A: android:version(0x01010576)=(type 0x10) 0x1
    E: application (line=7)
      A: android:networkSecurityConfig(0x01010527)=@0x7f0d0000
      E: meta-data (line=8)
        A: android:name(0x01010003)="com.oculus.supportedDevices"
        A: android:value(0x01010024)="quest3|quest3s" (Raw: "quest3|quest3s")
      E: activity (line=10)
        A: android:name(0x01010003)="com.meta.androidbrowserhelper.trusted.ManageDataLauncherActivity"
        A: android:excludeFromRecents(0x0101000e)=(type 0x12) 0xffffffff
      E: activity (line=14)
        A: android:name(0x01010003)="LauncherActivity"
        A: android:excludeFromRecents(0x0101000e)=(type 0x12) 0xffffffff
        E: meta-data (line=16)
          A: android:name(0x01010003)="horizonos.pwa.APP_MODE"
          A: android:value(0x01010024)=(type 0x01) 0x7f0c0001
`;
  const res = `    type 12 configCount=1 entryCount=1
      spec resource 0x7f0c0001 com.newearthgames.spaceballs:string/horizonOSAppMode: flags=0x00000000
      config (default):
        resource 0x7f0c0001 com.newearthgames.spaceballs:string/horizonOSAppMode: t=0x03 d=0x00000012 (s=0x00000008 r=0x00)
          (string8) "immersive"
    type 13 configCount=1 entryCount=1
      spec resource 0x7f0d0000 com.newearthgames.spaceballs:xml/network_security_config: flags=0x00000000
      config (default):
        resource 0x7f0d0000 com.newearthgames.spaceballs:xml/network_security_config: t=0x03 d=0x00000006 (s=0x00000030) "res/xml/network_security_config.xml"
`;
  const doc = parseTree(xml);
  const manifest = doc.children.find((n) => n.name === 'manifest');
  assert.ok(manifest, 'manifest node');
  assert.equal(manifest.attrs.installLocation.num, 0n, 'installLocation 0 (auto)');
  const feat = manifest.children.find((n) => n.name === 'uses-feature');
  assert.equal(feat.attrs.name.str, 'android.hardware.vr.headtracking');
  assert.equal(feat.attrs.required.num, 0xffffffffn, 'required=true boolean');
  assert.equal(feat.attrs.version.num, 1n, 'version=1');
  const application = manifest.children.find((n) => n.name === 'application');
  assert.equal(application.attrs.networkSecurityConfig.ref, '0x7f0d0000');
  const meta = application.children.find((n) => n.name === 'meta-data');
  assert.equal(meta.attrs.name.str, 'com.oculus.supportedDevices');
  assert.equal(meta.attrs.value.str, 'quest3|quest3s');
  const activities = application.children.filter((n) => n.name === 'activity');
  const launcher = activities.find((n) => /(?:^|[./])LauncherActivity$/.test(n.attrs.name.str));
  assert.equal(launcher.attrs.name.str, 'LauncherActivity', 'ManageDataLauncherActivity is not mistaken for LauncherActivity');
  assert.equal(launcher.attrs.excludeFromRecents.num, 0xffffffffn, 'excludeFromRecents=true');
  const mode = launcher.children.find((n) => n.name === 'meta-data');
  assert.equal(mode.attrs.name.str, 'horizonos.pwa.APP_MODE');
  assert.equal(mode.attrs.value.ref, '0x7f0c0001', 'APP_MODE value is a @string resource reference');
  const resources = parseResources(res);
  assert.equal(resources.get('0x7f0c0001').str, 'immersive', 'string resource resolves to immersive');
  assert.equal(resources.get('0x7f0d0000').name, 'xml/network_security_config', 'network security config xml resource resolves');
});

test('APK preflight script covers every Meta upload-validation requirement + npm scripts wired', () => {
  const src = read('scripts/check-apk.mjs');
  for (const token of ['com.newearthgames.spaceballs', 'targetSdkVersion is 34', 'minSdk 29-34', '64-bit compatible', 'com.oculus.intent.category.VR', 'horizonos.pwa.APP_MODE', 'com.oculus.supportedDevices', 'android.hardware.vr.headtracking', 'USE_SCENE', 'HAND_TRACKING', 'networkSecurityConfig', 'network_security_config', 'excludeFromRecents', 'com.oculus.ossplash.background', 'passthrough-contextual', 'installLocation="auto"', 'debuggable', 'APK Signature Scheme v2', 'assetlinks.json', 'DEBUG keystore fingerprint', "'dump', '--values', 'resources'", 'windowsVerbatimArguments']) {
    assert.ok(src.includes(token), 'check-apk.mjs checks ' + token);
  }
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['apk:check'], 'node scripts/check-apk.mjs', 'npm run apk:check wired');
  assert.equal(pkg.scripts['bubblewrap:patch'], 'node scripts/patch-bubblewrap-project.mjs', 'npm run bubblewrap:patch wired');
  assert.ok(pkg.scripts.test.includes('node tests/apk-prep.test.mjs'), 'apk-prep test in npm test chain');
  const doc = read('STORE_RELEASE.md');
  for (const t of ['patch-bubblewrap-project.mjs', 'check-apk.mjs', 'not supported by our platform', 'horizonos.pwa.APP_MODE', 'supportedDevices', 'network_security_config', 'excludeFromRecents', 'installLocation', 'ossplash', 'passthrough-contextual', 'resValue', 'upload-quest-build', '--validate']) {
    assert.ok(doc.includes(t), 'STORE_RELEASE.md documents ' + t);
  }
});

console.log(`\n${passed} APK preparation tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
