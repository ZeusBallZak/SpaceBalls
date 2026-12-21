// APK preparation tests: `node tests/apk-prep.test.mjs`
// Exercises scripts/patch-bubblewrap-project.mjs on a template-like Bubblewrap
// fixture (SDK 32/23, jcenter, missing Meta manifest entries) and checks the
// APK preflight script/tokens.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const patchScript = path.join(root, 'scripts', 'patch-bubblewrap-project.mjs');
const checkScript = path.join(root, 'scripts', 'check-apk.mjs');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failures.push(name + ': ' + (err && err.stack || err)); console.log('  ✗ ' + name + '\n    ' + (err && err.message || err)); }
}

function makeFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spaceballs-bw-'));
  fs.mkdirSync(path.join(dir, 'app', 'src', 'main'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'twa-manifest.json'), JSON.stringify({
    packageId: 'com.newearthgames.spaceballs', applicationId: '0', host: 'spaceballsballs.netlify.app',
    isMetaQuest: true, horizonOSAppMode: 'immersive', minSdkVersion: 23, appVersionCode: 1, appVersionName: '1.01',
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
  fs.writeFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.newearthgames.spaceballs">
    <uses-permission android:name="com.oculus.permission.USE_SCENE"/>
    <uses-feature
        android:name="android.hardware.vr.headtracking"
        android:required="false"
        android:version="1" />
    <application
        android:name="Application"
        android:allowBackup="true"
        android:label="@string/appName"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Translucent.NoTitleBar">
        <activity android:name="LauncherActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`);
  return dir;
}

test('patch-bubblewrap-project fixes SDK levels, jcenter, Meta immersive manifest entries and network security config', () => {
  const dir = makeFixture();
  try {
    const r = spawnSync(process.execPath, [patchScript, dir, '--bump'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const appGradle = fs.readFileSync(path.join(dir, 'app', 'build.gradle'), 'utf8');
    assert.ok(/compileSdkVersion 34/.test(appGradle), 'compileSdk 34');
    assert.ok(/minSdkVersion 32/.test(appGradle), 'minSdk 32');
    assert.ok(/\/\/noinspection ExpiredTargetSdkVersion\s*\n\s*targetSdkVersion 34/.test(appGradle), 'targetSdk 34 with lint suppression');
    assert.ok(/versionCode 2/.test(appGradle), 'versionCode bumped');
    assert.ok(!appGradle.includes('jcenter()'), 'jcenter removed from app/build.gradle');

    const rootGradle = fs.readFileSync(path.join(dir, 'build.gradle'), 'utf8');
    assert.ok(!rootGradle.includes('jcenter()'), 'jcenter removed from build.gradle');
    assert.ok(!/allprojects\s*\{/.test(rootGradle), 'allprojects repositories block removed (FAIL_ON_PROJECT_REPOS)');
    assert.ok(rootGradle.includes('mavenCentral()'), 'mavenCentral used');

    const manifest = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    assert.ok(/android:name="android\.hardware\.vr\.headtracking"[\s\S]*?android:required="true"/.test(manifest), 'headtracking required=true');
    assert.ok(manifest.includes('<category android:name="com.oculus.intent.category.VR" />'), 'VR launcher category added');
    assert.ok(/android\.intent\.category\.LAUNCHER" \/>\s*\n\s*<category android:name="com\.oculus\.intent\.category\.VR"/.test(manifest), 'VR category sits in the LAUNCHER intent filter');
    assert.ok(/<activity android:name="LauncherActivity"[\s\S]*?<meta-data\s+android:name="horizonos\.pwa\.APP_MODE"\s+android:value="immersive" \/>/.test(manifest), 'horizonos.pwa.APP_MODE=immersive on LauncherActivity');
    assert.ok(/<application[\s\S]*?android:networkSecurityConfig="@xml\/network_security_config"/.test(manifest), 'networkSecurityConfig attribute');
    assert.ok(/com\.oculus\.supportedDevices[\s\S]*?android:value="quest3\|quest3s"/.test(manifest), 'supportedDevices quest3|quest3s');
    assert.ok(manifest.includes('com.oculus.permission.USE_SCENE'), 'existing permissions preserved');

    const nsc = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'), 'utf8');
    assert.ok(nsc.includes('cleartextTrafficPermitted="false"') && nsc.includes('<network-security-config>'), 'network security config written');

    const twa = JSON.parse(fs.readFileSync(path.join(dir, 'twa-manifest.json'), 'utf8'));
    assert.equal(twa.isMetaQuest, true);
    assert.equal(twa.horizonOSAppMode, 'immersive');
    assert.equal(twa.minSdkVersion, 32);
    assert.equal(twa.appVersionCode, 2, 'appVersionCode bumped');

    // Idempotent: a second run (no --bump) changes nothing and adds no duplicates.
    const r2 = spawnSync(process.execPath, [patchScript, dir], { encoding: 'utf8' });
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    const manifest2 = fs.readFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    assert.equal((manifest2.match(/com\.oculus\.supportedDevices/g) || []).length, 1, 'supportedDevices not duplicated');
    assert.equal((manifest2.match(/com\.oculus\.intent\.category\.VR/g) || []).length, 1, 'VR category not duplicated');
    assert.equal((manifest2.match(/horizonos\.pwa\.APP_MODE/g) || []).length, 1, 'APP_MODE not duplicated');
    assert.equal((manifest2.match(/android:networkSecurityConfig/g) || []).length, 1, 'networkSecurityConfig not duplicated');
    assert.ok(r2.stdout.includes('Nothing to change'), 'second run reports nothing to change');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('APK preflight script covers every Meta upload-validation requirement + npm scripts wired', () => {
  const src = read('scripts/check-apk.mjs');
  for (const token of ['com.newearthgames.spaceballs', "targetSdkVersion is 34", 'minSdk 29-34', '64-bit compatible', 'com.oculus.intent.category.VR', 'horizonos.pwa.APP_MODE', 'com.oculus.supportedDevices', 'android.hardware.vr.headtracking', 'USE_SCENE', 'networkSecurityConfig', 'debuggable', 'installLocation', 'APK Signature Scheme v2', 'assetlinks.json', 'DEBUG keystore fingerprint']) {
    assert.ok(src.includes(token), 'check-apk.mjs checks ' + token);
  }
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['apk:check'], 'node scripts/check-apk.mjs', 'npm run apk:check wired');
  assert.equal(pkg.scripts['bubblewrap:patch'], 'node scripts/patch-bubblewrap-project.mjs', 'npm run bubblewrap:patch wired');
  assert.ok(pkg.scripts.test.includes('node tests/apk-prep.test.mjs'), 'apk-prep test in npm test chain');
  const doc = read('STORE_RELEASE.md');
  for (const t of ['patch-bubblewrap-project.mjs', 'check-apk.mjs', 'not supported by our platform', 'horizonos.pwa.APP_MODE', 'supportedDevices', 'network_security_config']) {
    assert.ok(doc.includes(t), 'STORE_RELEASE.md documents ' + t);
  }
});

console.log(`\n${passed} APK preparation tests passed.`);
if (failures.length > 0) {
  console.error('\nFAILURES:\n' + failures.join('\n\n'));
  process.exitCode = 1;
}
