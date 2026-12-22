# SpaceBalls — Meta Horizon Store release guide

SpaceBalls is a WebXR `immersive-ar` (mixed-reality passthrough) site distributed to the Meta Horizon
Store as a **WebXR PWA**: a hosted HTTPS site wrapped in a signed Android Trusted Web Activity (TWA)
APK built with Meta's Bubblewrap (`@meta-quest/bubblewrap-cli`). The wrapper opens the live URL in
Meta Quest Browser's engine with no browser UI; the installed app launches **straight into mixed
reality** (no landing page, no desktop preview).

```
Netlify: https://spaceballsballs.netlify.app/ (netlify.toml stages only the static PWA) -> bubblewrap TWA APK (com.newearthgames.spaceballs, immersive) -> https://spaceballsballs.netlify.app/.well-known/assetlinks.json -> ALPHA/BETA test -> Production review
```

**Current project values:** host `spaceballsballs.netlify.app`, package id `com.newearthgames.spaceballs`, app mode `immersive`, version 1.01 (versionCode 1), no IAP / Horizon Billing. The Bubblewrap project (`twa-manifest.json`, `app/build.gradle`, `build.gradle`, `settings.gradle`, `gradle.properties`, `gradlew`, `gradlew.bat`), `store_icon.png`, `icons/icon-48-monochrome.png` and `.well-known/assetlinks.json` live in the repo root; build caches (`.gradle/`, `app/build/`) and keystores are git-ignored.

## What is already prepared in this repository

| Area | State |
| --- | --- |
| Landing / intro page | **Removed** — no `#landing` markup, no `src/landing.js`, no landing CSS. Only the compact `#launch-gate` exists (splash / unsupported / offline / error / session-end retry + privacy link). |
| Desktop preview | **Disabled** — `DESKTOP_PREVIEW_ENABLED = false`, no buttons/listeners, no `?preview=1` entry. |
| Store PWA auto-launch | **index.html** contains an inline classic bootstrap script that runs during HTML parsing - before the ES module graph (`src/main.js` + ~70 imports) loads - and, when the page is an installed TWA (Meta WebXR PWA guide: `window.getDigitalGoodsService` exposed, standalone/fullscreen display mode, or a `document.referrer` starting with `android-app://`, which also covers adb-sideloaded signed APKs without Digital Goods), calls `navigator.xr.requestSession('immersive-ar', withDepth)` synchronously (then falls back to the base options). It skips when offline or insecure; `XRSessionController.start()` in `src/xr.js` consumes that pre-requested session once (`window.__sballsXrBoot`) and attaches the WebGL layer. `src/main.js` also launches straight into `immersive-ar` (Digital Goods + immersive-ar support fallback; browser tabs get the gate with an enabled **Enter Mixed Reality** button). |
| Web App Manifest | `manifest.webmanifest`: `name`/`short_name` SpaceBalls, root `id`/`scope`/`start_url` (`/`), `display: standalone`, `orientation: landscape`, `theme_color`/`background_color` `#05030f`, icons: 192 `any`, 512 `any`, 512 `maskable`, 48 `monochrome` (opaque PNGs rendered from `icons/Designer.png`; the fallback generator `scripts/generate-icons.mjs` refuses to overwrite them without `--force`). |
| Service worker | `sw.js` (`spaceballs-v1.01-5`): precaches the shell (incl. all four manifest icons) + every `src/*.js`, network-first for shell/navigation with cached `index.html` fallback, stale-while-revalidate for `audio/**`, bypasses `/api/`, `/tests/`, `/.well-known/`, `sw.js`. **Bump `CACHE_VERSION` on every web deploy.** |
| Lifecycle / VRC readiness | No loading bar/ring overlay (asset gate holds gameplay until assets load, then launches); hidden-session pause via `XRSession.visibilitychange` (music stops, AudioContext suspended, simulation/input skipped; resumes with fresh dt); in-app Exit button + retry gate (no dead ends); offline notice + automatic retry on `online`; friendly Meta-only error copy (no developer hints off localhost); no accounts, analytics, ads, camera upload, or user data. |
| Privacy policy | `privacy.html` — no personal data collected, passthrough camera/depth processed on-device only, cache explanation, hosting logs, deletion requests, contact. Linked from the launch gate. |
| Deployment | `netlify.toml` (host `https://spaceballsballs.netlify.app/`): builds `dist/` with only the static PWA (`index.html`, `style.css`, `privacy.html`, `manifest.webmanifest`, `sw.js`, `src/`, `audio/`, the four icon PNGs, `.well-known/assetlinks.json`) and sets no-cache headers for `sw.js`/manifest/assetlinks. `.vercelignore` + `vercel.json` + `.github/workflows/pages.yml` do the same for Vercel / GitHub Pages. The Bubblewrap/Android files, `tests/`, `scripts/`, `certs/`, docs, `icons/Designer.png`, `store_icon.png` and `manifest-checksum.txt` stay off the public host. |
| Bubblewrap project | `twa-manifest.json`: package `com.newearthgames.spaceballs`, host `spaceballsballs.netlify.app`, `isMetaQuest: true`, `horizonOSAppMode: "immersive"`, `enableXRScene: true` (USE_SCENE), no Horizon Billing, `minSdkVersion: 32`, dark `#05030F` theme/background, landscape, version 1.01 (code 1), `maskableIconUrl` + `monochromeIconUrl`. `app/build.gradle`: `compileSdkVersion 34`, `minSdkVersion 32`, `targetSdkVersion 34` (with `//noinspection ExpiredTargetSdkVersion`), `resValue horizonOSAppMode 'immersive'`, AGP 8.9.1; `build.gradle` uses `mavenCentral()` (no `jcenter()`). `.well-known/assetlinks.json`: `namespace: "android_app"`, package `com.newearthgames.spaceballs`, SHA-256 fingerprint. The generated `AndroidManifest.xml` (not stored in this repo) must still get the Meta release entries from `scripts/patch-bubblewrap-project.mjs` (see section 6). |
| Preflight checker | `npm run store:check -- https://spaceballsballs.netlify.app/ com.newearthgames.spaceballs "<SHA256 fingerprint>"` runs `scripts/store-release-check.mjs` against the deployed site (HTTPS, gate/no-landing, manifest, icons incl. maskable + monochrome, sw, privacy, assetlinks package/fingerprint, dev/Bubblewrap file leak checks). |
| Tests | `npm.cmd test` (72+ suites incl. `launch-gate`, `pwa`, `store-release`). |

> PowerShell note: if `npm`/`bubblewrap` fail with *"running scripts is disabled"*, use `npm.cmd` /
> `bubblewrap.cmd`, or run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`
> once and open a new terminal.

---

## 1. Deploy the static site to public HTTPS

Only static files may be public: `index.html`, `style.css`, `privacy.html`, `manifest.webmanifest`,
`sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`,
`icons/icon-48-monochrome.png`, `src/*.js`, `audio/**` and `.well-known/assetlinks.json`
(+ `CNAME` if you use a custom domain).

- **Netlify (current host `https://spaceballsballs.netlify.app/`)**: connect the GitHub repo (or
  `netlify deploy --prod`) ? Netlify runs the `netlify.toml` build command, which stages only the
  static PWA into `dist/` and publishes it (including `.well-known/assetlinks.json`), and sets
  `sw.js`/manifest/assetlinks headers. If deploying manually, drag **only** the static files listed
  above onto Netlify Deploys, never the whole repo. **Re-deploy after every web change** ? the live
  site must match this repo (bump `CACHE_VERSION` in `sw.js` first).
- **Vercel** (alternative ? `.vercelignore` + `vercel.json` already configured):
  ```powershell
  npx.cmd vercel@latest deploy --prod --yes
  ```
  Use the canonical production alias (https://<project>.vercel.app or custom domain) as `<domain>`;
  per-deployment hashed URLs may be protected by Deployment Protection (401) and cannot be used.
- **GitHub Pages**: enable *Settings -> Pages -> Source: GitHub Actions*; `.github/workflows/pages.yml`
  stages the static game only. **Important:** Digital Asset Links must live at the **origin root**
  (`https://<host>/.well-known/assetlinks.json`). A project page lives at
  `https://<user>.github.io/SpaceBalls/`, so its `.well-known` would land under `/SpaceBalls/` ? use a
  custom domain (`CNAME` file) or a `<user>.github.io` user site for the store package.

Verify the deployed site (before packaging / uploading):

```powershell
curl.exe -s -o NUL -w "%{http_code} %{content_type}`n" https://spaceballsballs.netlify.app/
curl.exe -s https://spaceballsballs.netlify.app/manifest.webmanifest
curl.exe -s https://spaceballsballs.netlify.app/.well-known/assetlinks.json
node scripts/store-release-check.mjs https://spaceballsballs.netlify.app/ com.newearthgames.spaceballs "<SHA-256>"
```

All preflight checks must pass (`0 failed`). The deployed site must be re-deployed after every web
change and must stay online permanently - the TWA loads it live.

---

## 2. Create / verify the Meta developer organisation and app

1. Sign in at <https://developers.meta.com/vr/manage/>; create your organisation and verify it
   (**Admin verification** with a government ID is fastest; business verification if you have a legal
   entity). Unverified organisations cannot publish or update apps.
2. Enable **Developer Mode** on the Quest 3 / 3S and install Android Platform Tools (`adb`).
3. Create the app: **Create a New App** → name `SpaceBalls` → Platform **Meta Horizon Store** → Create.
   Note the numeric **App ID** (only needed for IAP; `"0"` is fine for non-IAP builds). The Android package id is fixed as `com.newearthgames.spaceballs` in `twa-manifest.json`.
4. An organisation admin must accept the **Developer Distribution Agreement** once
   (`.../manage/organizations/<ORG_ID>/legal-documents/`) — otherwise the first upload fails with
   *"must first agree to our Developer Distribution Agreement"*.
5. **Name check:** "SpaceBalls" is the title of a well-known film; Meta does not review IP rights, so
   confirm you can use the store name (or pick another title) before printing it on store art.

---

## 3. Package with Meta Bubblewrap (immersive WebXR PWA)

Prerequisites: Node 18+ (this PC has Node 26), `npm.cmd install --global @meta-quest/bubblewrap-cli`
(1.24.1 installed). Bubblewrap downloads its JDK 17 + Android SDK into `%USERPROFILE%\.bubblewrap`
on first interactive run (`config.json` records `jdkPath` / `androidSdkPath`). Keep the Bubblewrap
project **outside** the game repo (e.g. `C:\Users\Edward David\source\SpaceBalls-quest-pwa`).

### 3a. Signing keystore (permanent — decide before building)

- Reuse an existing keystore if you have one (required for updates to an already published app), or
  create a new one outside the web tree and back it up with its passwords:
  ```powershell
  & "$env:USERPROFILE\.bubblewrap\jdk\bin\keytool.exe" -genkeypair -v -keystore android.keystore `
    -alias android -keyalg RSA -keysize 2048 -validity 10000 -storepass <PW> -keypass <PW> `
    -dname "CN=SpaceBalls, O=<Org>, C=US"
  ```
- **Never** place the keystore in the deployed web tree. The repo `.gitignore` already ignores
  `*.keystore`, `*.jks`.

### 3b. Interactive wizard (human at a terminal)

```powershell
mkdir C:\Users\Edward David\source\SpaceBalls-quest-pwa
cd C:\Users\Edward David\source\SpaceBalls-quest-pwa
bubblewrap.cmd init --manifest=https://<domain>/manifest.webmanifest --metaquest
```

Key answers: app name `SpaceBalls`, package id `com.newearthgames.spaceballs`, **Horizon OS app mode =
`immersive`**, **Horizon Billing = No** (no IAP), create/select the signing key. See
`STORE_RELEASE.md` history / Meta docs for prompt details.

### 3c. Scripted path (agents / non-TTY)

`bubblewrap init` needs a real TTY. Instead author `twa-manifest.json` in the project folder:

```json
{
  "packageId": "com.newearthgames.spaceballs",
  "applicationId": "0",
  "host": "<domain>",
  "name": "SpaceBalls",
  "launcherName": "SpaceBalls",
  "display": "standalone",
  "orientation": "landscape",
  "themeColor": "#05030f",
  "navigationColor": "#05030f",
  "backgroundColor": "#05030f",
  "startUrl": "/",
  "enableNotifications": false,
  "splashScreenFadeOutDuration": 300,
  "iconUrl": "https://<domain>/icons/icon-512.png",
  "maskableIconUrl": "https://<domain>/icons/icon-512-maskable.png",
  "webManifestUrl": "https://<domain>/manifest.webmanifest",
  "signingKey": { "path": "C:/Users/Edward David/source/SpaceBalls-quest-pwa/android.keystore", "alias": "android" },
  "appVersion": "1.01",
  "appVersionName": "1.01",
  "appVersionCode": 1,
  "fallbackType": "customtabs",
  "features": {},
  "isMetaQuest": true,
  "horizonOSAppMode": "immersive",
  "fingerprints": [],
  "minSdkVersion": 32
}
```

- `horizonOSAppMode` must be `"immersive"` (a `"2D"` package shows a URL bar / never enters XR
  properly; an `"immersive"` package set to 2D hangs).
- `enableNotifications: false` and `splashScreenFadeOutDuration` must be present (the generator does
  not default them). Leave Horizon Billing unset (`features: {}`) — SpaceBalls has no IAP.
  If IAP is ever added: `enableNotifications: true`, `alphaDependencies.enabled: true`,
  `features.horizonBilling = { enabled: true, horizonOSAppMode: "immersive" }`, real `applicationId`,
  Digital Goods API + Data Use Checkup + Add-ons setup.
- Then:
  ```powershell
  $env:BUBBLEWRAP_KEYSTORE_PASSWORD = "<PW>"; $env:BUBBLEWRAP_KEY_PASSWORD = "<PW>"
  bubblewrap.cmd update
  bubblewrap.cmd build
  ```
  Outputs `app-release-signed.apk` (+ `.aab`). Passwords are passed via env vars only.

### 3d. Generated Gradle project checks (Meta release manifest / VRC packaging)

Already applied in this repo: `app/build.gradle` has `compileSdkVersion 34`, `minSdkVersion 32`,
`targetSdkVersion 34` (with `//noinspection ExpiredTargetSdkVersion`), `twa-manifest.json` has
`minSdkVersion: 32`, and `build.gradle` uses `mavenCentral()` (no `jcenter()`). **Caveat:**
`bubblewrap update` regenerates the Gradle project from Bubblewrap's template, which resets Meta
Quest builds to `compileSdkVersion 32` / `targetSdkVersion 32` ? re-apply the SDK 34 + minSdk 32
edits after running `update` and before `build`. The repo holds only part of the Bubblewrap project
(`twa-manifest.json`, `app/build.gradle`, `build.gradle`, `settings.gradle`, `gradle.properties`,
`gradlew`, `gradlew.bat`); on the build machine run `bubblewrap update` in the full project folder
(it regenerates `app/src/main/AndroidManifest.xml`, the Gradle wrapper and resources from
`twa-manifest.json`) before `bubblewrap build`. Verify the APK:

```powershell
$BT = Get-ChildItem "$env:USERPROFILE\.bubblewrap\android_sdk\build-tools" -Directory | Sort-Object Name | Select-Object -Last 1
& "$($BT.FullName)\aapt.exe" dump badging app-release-signed.apk | Select-String "package:|OCULUS_APP_ID|APP_MODE"
& "$($BT.FullName)\apksigner.bat" verify --print-certs app-release-signed.apk | Select-String "SHA-256"
```

The `apksigner` SHA-256 must match the signing certificate used for `assetlinks.json`.

### 3e. Digital Asset Links (required for an immersive TWA to launch)

> **Fingerprint check!** `.well-known/assetlinks.json` is set to the SHA-256 of the certificate that
> signed ALPHA build 1 (version code 1):
> `1E:53:FB:50:4C:BC:E0:F8:E5:0D:C8:48:9B:74:F6:CD:75:F1:D1:4F:A4:99:47:61:30:27:6A:D5:0D:61:54:54`
> (CN=Edward Chyrek, OU=Engineering Dept, O=New Earth Games, C=AU). Every update must be signed with that
> same keystore. Confirm with `apksigner.bat verify --print-certs app-release-signed.apk` /
> `keytool -list -v -keystore android.keystore -alias android`; check `signingKey.path` in `twa-manifest.json`
> points at the keystore on the build machine. A mismatched fingerprint blocks the immersive TWA from launching.

```powershell
bubblewrap.cmd fingerprint generateAssetLinks
```

Publish the generated file at `https://spaceballsballs.netlify.app/.well-known/assetlinks.json` (already tracked in this repo at `.well-known/assetlinks.json` ? update the fingerprint, commit, redeploy):

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.newearthgames.spaceballs",
    "sha256_cert_fingerprints": ["<SHA-256 from the signing keystore>"]
  }
}]
```

Redeploy and verify (the file must be at the origin root, HTTPS, no auth, no redirect):

```powershell
curl.exe -s https://<domain>/.well-known/assetlinks.json
node scripts/store-release-check.mjs https://<domain> com.newearthgames.spaceballs "<SHA-256>"
```

All checks must pass (`0 failed`). Without valid assetlinks an immersive PWA does not launch.

### 3f. Sideload test on the headset

```powershell
adb devices
adb install -r app-release-signed.apk
```

Launch from **Library → Unknown Sources → SpaceBalls**. Expected: no URL bar, short *"Starting mixed
reality…"* gate → camera/spatial permission prompt → asset loading gate (no loading bar) -> passthrough MR gameplay.
Check Meta-button pause (audio stops, resumes on visible), **Exit** → gate with **Enter Mixed Reality**
retry, relaunch, controllers (trigger fire, A cycles weapons). Debug with `chrome://inspect` and
`adb logcat | Select-String "TWA|assetlinks|chromium|SpaceBalls"`.

---

## 4. Upload to the Meta Horizon Store

```powershell
ovr-platform-util upload-quest-build `
  --app-id <HORIZON_APP_ID> --app-secret <APP_SECRET> `
  --apk app-release-signed.apk `
  --channel ALPHA --age-group TEENS_AND_ADULTS `
  --notes "SpaceBalls 1.01 — direct mixed-reality launch" --disable-progress-bar
```

- Channels: `ALPHA` / `BETA` / `RC` (invite testers by email/alias/URL) → `STORE` (Production) when
  ready. Auth uses the app's **App Secret** (Dashboard → app → API tab) or a user token — never commit
  it. Alternative: Meta Quest Developer Hub → App Distribution → Release Channels → Upload.
- `--age-group`: `TEENS_AND_ADULTS | MIXED_AGES | CHILDREN`. SpaceBalls does **not** implement the Get
  Age Category API, so choose a single non-mixed group that honestly matches the content (cartoon
  violence, crude humour, alcohol references → typically Teens & Adults). If you later target
  `MIXED_AGES`, you must call `getUserAccountAgeCategory()` from the Digital Goods service on every
  launch and request the User Age Group feature in the Data Use Checkup.
- **Data Use Checkup (DUC):** not needed for the base game (no platform SDK features, no IAP, no
  login, no analytics). Required only if you add IAP/age group/user data features.
- Test the **store-channel install** (not just the sideload) on a Quest 3 / 3S.

### Store listing (Dashboard → App Submissions → App Metadata)

- **Name** ≤ 40 chars (`SpaceBalls`), **Short description** ≤ 500, **Long description** ≤ 1500,
  search keywords. Do not use "VR" in the title or other-platform hardware names.
- **Category / Genres:** Games → Arcade / Shooter. **Specs:** Single User; Touch controllers (only
  claim hand tracking if you test it); Roomscale; Comfort: Comfortable (mixed reality passthrough,
  no artificial locomotion); Internet Connection: Required; Subscription: No; Social Features: None;
  Languages: English.
- **Details:** Publisher name, Website URL, **Privacy Policy** = `https://<domain>/privacy.html`,
  optional support/ToS links. Website URL must be a valid live page.
- **Content rating:** complete the IARC questionnaire (developer contact email); answer honestly
  (cartoon explosions/violence, crude humour, alcohol references). Confirm the age group matches
  the upload `--age-group`.
- **Assets** (exact title `SpaceBalls` on branded art, consistent design, safe areas, no badges/
  taglines/other-platform hardware; screenshots must be real in-headset captures with no text/logos):
  Hero 3000×900, Cover Landscape 2560×1440, Cover Square 1440×1440, Cover Portrait 1008×1440,
  Mini Landscape 1080×360, Logo 32-bit PNG (optional), Store Icon 512×512 opaque 24-bit PNG (use
  `icons/icon-512.png`), **5 unique screenshots** 2560×1440 24-bit PNG, optional trailer MP4 H.264/AAC
  1080p 30 s–2 min + trailer cover 2560×1440, optional spatialized icon layers / 360° preview.
- Copy the tested build to **Production**, make sure every submission step shows a green checkmark,
  and **Submit for Review** (plan ≥ 2 weeks). During review Meta verifies the VRCs (packaging, launch
  straight into MR, performance/refresh rate, pause/focus, no dead ends, privacy policy, asset rules).

---

## 5. Updating after release

- **Web/game changes:** deploy the site (bump `CACHE_VERSION` in `sw.js`) — the TWA loads the live URL
  on next launch; no new APK or store review required.
- **Wrapper changes** (name, icon, app mode, trusted origins, billing, applicationId): bump
  `appVersionCode`, run `bubblewrap update && bubblewrap build` with the **same keystore**, verify
  `apksigner`, upload the new APK. Changing `applicationId` or `horizonOSAppMode` does not change
  assetlinks.
- Keep the keystore, passwords, domain and TLS certificate safe; the site must stay online.

## Security checks

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" https://<domain>/android.keystore   # expect 404
curl.exe -s -o NUL -w "%{http_code}`n" https://<domain>/icons/Designer.png # expect 404
curl.exe -s -o NUL -w "%{http_code}`n" https://<domain>/tests/extended.test.mjs # expect 404
```

`scripts/store-release-check.mjs` checks all of these automatically.

## Troubleshooting the signed APK (logcat checklist)

Run on the PC with the headset connected (Developer Mode on):

```powershell
adb logcat -c
# launch SpaceBalls from Library -> Unknown Sources (or: adb shell monkey -p com.newearthgames.spaceballs 1)
adb logcat | Select-String -Pattern "TWA|assetlinks|WebXR|vr_shell|OpenXR|chromium|SpaceBalls|AndroidRuntime|cr_VrShellDelegate"
```

| Symptom | Cause | Fix |
| --- | --- | --- |
| `TWA verification was unsuccessful!` / app never launches | `/.well-known/assetlinks.json` mismatch or not live. For an **immersive** PWA failed verification blocks launch entirely (a 2D PWA would show Custom Tabs UI instead). The browser fetches assetlinks on **every** launch. | Publish `.well-known/assetlinks.json` at the origin root with `"namespace": "android_app"`, `"package_name": "com.newearthgames.spaceballs"` and the **release keystore's** SHA-256 (currently `1E:53:FB:50:...:54:54`, the ALPHA build 1 signing certificate). Compare with `apksigner verify --print-certs app-release-signed.apk`. Redeploy the site after editing. |
| App opens on the old landing page / never enters XR | The live Netlify site is still the old build (it served `src/landing.js` and the old `main.js` without auto-enter), or the APK points to an old URL. | Redeploy this repo to Netlify (`netlify.toml` stages only `dist/`), confirm `node scripts/store-release-check.mjs https://spaceballsballs.netlify.app/ com.newearthgames.spaceballs "<SHA-256>"` passes, then rebuild/reinstall. |
| APK opens but closes/crashes after a few seconds before the game loads | The TWA launched in `immersive` app mode but no WebXR session started quickly enough (the old module-only auto-enter waited for the ES module graph and the live site may have been an older deploy). | Deploy this repo (v1.01-4) ? index.html now requests `immersive-ar` from the inline bootstrap during HTML parsing, before main.js loads. Confirm the live root contains `__sballsXrBoot` (`curl https://spaceballsballs.netlify.app/ | findstr __sballsXrBoot`) and the SW cache is `spaceballs-v1.01-5`. Check logcat for `TWA verification` / `cr_WebXRCustomTabActivity` (see next rows). |
| Gate says *"Ready for mixed reality. Tap Enter Mixed Reality to start."* inside the APK | The page did not detect the installed app (e.g. a sideloaded build where `getDigitalGoodsService` is undefined, or an older deployed `main.js`). | Deploy the current site: installed TWA is now detected via standalone display mode / `android-app://` referrer, not only Digital Goods. |
| `SecurityError: The requested session requires user activation` | `requestSession` called from a normal browser tab without a tap, or from a non-TWA WebView/Custom Tab. | Open the HTTPS URL in Quest Browser to test (tap the button), or install the real Bubblewrap TWA. In immersive app mode the launch counts as user activation. |
| Session starts then closes after ~5 ms; logcat shows `xrBeginSession` ? `RequestExitSession` / `cr_WebXRCustomTabActivity: finish!` | Known Quest Browser **v150** regression for immersive TWAs (reported Aug 2026; works on Browser 146 and 157). The gate shows *"The mixed-reality session closed right after starting. Update Meta Quest Browser?"*. | Update **Meta Quest Browser** (Settings ? Software Update) and/or Horizon OS to the latest version. Workaround on an affected build: roll back browser updates (`adb shell pm uninstall-system-updates com.oculus.browser`) or ship a 2D PWA with an in-app **Enter Mixed Reality** button. |
| App opens with an address bar / 2D panel | `horizonOSAppMode` is not `"immersive"` or the APK is stale. | `twa-manifest.json` ? `"horizonOSAppMode": "immersive"`, `bubblewrap update && bubblewrap build`; re-apply `compileSdkVersion 34` / `targetSdkVersion 34` if `update` reset them. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` / signature mismatch | A previous build was signed with a different key. | Uninstall the old package (`adb uninstall com.newearthgames.spaceballs`) or always sign with the same keystore. |
| Manifest served as `application/octet-stream` | Netlify's MIME table does not know `.webmanifest`. | `netlify.toml` sets `Content-Type: application/manifest+json` (already included). |
| Session ends ? app closes | Horizon OS closes the TWA task when the XR session ends (`finishAndRemoveTask`), so Exit = quit. | Expected behaviour; relaunch from the app library. |

### App Submission failed an automated test (VRC)

After a build is uploaded to Production and submitted, Meta's App Submission page runs the automated tests
(VRC.Quest.*). Open the failed test row to read its name/ID and description. Typical fixes for this Bubblewrap TWA:

- **VRC.Quest.Packaging.4 / Packaging.1 (SDK + manifest):** the uploaded APK must have `targetSdkVersion 34`, `compileSdkVersion 34` and `minSdkVersion` 29-34 (32 recommended), `android:installLocation="auto"`, `android:excludeFromRecents="true"` on LauncherActivity, `android.hardware.vr.headtracking required="true" version="1"`, a valid `android:networkSecurityConfig`, and `com.oculus.supportedDevices`. The repo's Gradle files were updated to 34/32; an APK built before that (32/23) fails. `bubblewrap update` resets them to 32 - run `node scripts/patch-bubblewrap-project.mjs <project-dir> --bump` after `update` and before `build` (it also bumps `appVersionCode`/`versionCode`; every upload needs a higher integer versionCode).
- **Immersive PWA manifest markers:** for `horizonOSAppMode: "immersive"` the launcher activity must contain `<meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive"/>` and `<category android:name="com.oculus.intent.category.VR"/>` in its MAIN/LAUNCHER intent filter (Meta's Bubblewrap 1.24.1 template adds both when `isMetaQuest: true`; regenerate with `bubblewrap update`). The dashboard refuses/uploads fail on an APK that looks like a plain Android app.
- **`com.oculus.supportedDevices`:** Meta's release-manifest spec expects `<meta-data android:name="com.oculus.supportedDevices" android:value="quest3|quest3s"/>` in `<application>` (Bubblewrap's template does not add it; patch `app/src/main/AndroidManifest.xml` after `bubblewrap update`).
- **Network security config (VRC.Quest.Packaging.4):** add `android:networkSecurityConfig="@xml/network_security_config"` to `<application>` and create `app/src/main/res/xml/network_security_config.xml` with `<network-security-config><base-config cleartextTrafficPermitted="false"/></network-security-config>`.
- **`android:installLocation="auto"` on `<manifest>`:** required by Meta's "Application Manifests for Release Builds" (Bubblewrap's template omits it).
- **LauncherActivity `android:excludeFromRecents="true"`:** required on the activity that launches the app by the same spec (Bubblewrap only sets it on ManageDataLauncherActivity).
- **Passthrough loading screen (VRC.Quest.Functional.14):** `<meta-data android:name="com.oculus.ossplash.background" android:value="passthrough-contextual"/>` in `<application>` (Bubblewrap adds it only when the project is generated with `horizonOSAppMode: "immersive"`).
- **`horizonOSAppMode` resource:** `app/build.gradle` must contain `resValue "string", "horizonOSAppMode", 'immersive'`; `horizonos.pwa.APP_MODE` resolves to it, so a stale `2D` value makes an immersive app launch as a panel.
- **Permissions:** `com.oculus.permission.USE_SCENE` (`enableXRScene: true`) and `com.oculus.permission.HAND_TRACKING` (`isMetaQuest: true`) must be present.
- **Signature / ABI / size:** APK signed with scheme v2+ using the release keystore whose SHA-256 is in `.well-known/assetlinks.json`; upload the APK (not the .aab); no required camera/unsupported permissions.
- **`applicationId`:** the numeric Horizon Application ID is required for IAP (Horizon Billing); `"0"` builds and sideloads without IAP, but set the real id in `twa-manifest.json` before Store/IAP work.
- Check the uploaded APK's manifest locally:
  ```powershell
  & "$BT\aapt.exe" dump xmltree app-release-signed.apk AndroidManifest.xml | Select-String "horizonos.pwa.APP_MODE|category.VR|horizonOSAppMode|supportedDevices|headtracking|USE_SCENE|networkSecurityConfig|debuggable|installLocation|uses-sdk"
  ```

### Upload validation: "The build you are trying to upload is not supported by our platform"

> **RESOLVED ROOT CAUSE (Dec 23, 2026): wrong Bubblewrap CLI — Google's instead of Meta's.**
> This exact error came from building the APK with **Google's Bubblewrap** (`@bubblewrap/cli` /
> PWABuilder-style template) instead of **Meta's `@meta-quest/bubblewrap-cli`**. Google's template
> produces a legacy TWA (`com.google.androidbrowserhelper.*`, legacy `com.oculus.pwa.*` metadata,
> `targetSdkVersion 36`, and **no** `horizonos.pwa.APP_MODE`, **no** `com.oculus.intent.category.VR`,
> no `USE_SCENE`), which Meta's validator rejects as `UPLOADED_BUILD_NOT_SUPPORTED` ("The build that
> you are trying to upload is not supported by our platform."). Switching to Meta's Bubblewrap CLI
> (`npm.cmd install --global @meta-quest/bubblewrap-cli`, project generated with `--metaquest` /
> `isMetaQuest: true` + `horizonOSAppMode: "immersive"`, then `patch-bubblewrap-project.mjs` +
> `check-apk.mjs`) made the APK validate on Meta Horizon. **Never use `@bubblewrap/cli` or PWABuilder
> for a Meta Horizon Store APK.** Quick fingerprint of the wrong APK: `com.google.androidbrowserhelper`
> classes, `com.oculus.pwa.NAME/START_URL/SCOPE` metadata, and missing `horizonos.pwa.APP_MODE`.

This is a generic Dashboard message for a file it cannot accept as a build for the app/platform. It is
**not** a VRC manifest message. Verified against app `1541295329062888` with `ovr-platform-util 211.0.0`
(`upload-quest-build --validate`, which calls Meta's server prevalidation without uploading):

- ALPHA build 1 (`1542285748963846`, version code 1) is the raw Bubblewrap APK (minSdk 23, targetSdk 32,
  headtracking `required="false"`, no `supportedDevices`, no `networkSecurityConfig`). Re-validating it today
  returns only the *Quest 1 is no longer supported* warning plus the duplicate-versionCode error - no platform
  or manifest error. `horizonos.pwa.APP_MODE` resolves from `@string/horizonOSAppMode` to `immersive`.
- A patched APK (all of the items below + versionCode 2) also passes prevalidation; the only error was the
  test signing certificate differing from ALPHA build 1's signer.

For real problems the validator returns specific bullets (observed from Meta's server):
- `An APK has already been uploaded with version code 1. Please update ... version code to 2 or higher ...`
- `The APK is signed with a different certificate. Make sure that you use the same key store and key ...`
- `The APK is signed with a different certificate ...` + `new package name ... must not change between versions`
- `Android Target SDK version is 35, but should be 34 or lower (targetSdkVersion in AndroidManifest.xml).`
- `The APK manifest for this uploaded PWA build contains IMMERSIVE app mode, but is missing the required launch category com.oculus.intent.category.VR ...`
- `The APK manifest for this uploaded PWA build contains ANDROID_2D app mode, but is missing the required launch category com.oculus.intent.category.2D ...`
- `APK is not signed with signature scheme v2. All APKs must be signed with v2 signature scheme.`

So when the Dashboard shows the generic "not supported by our platform" message:

1. **Upload `app-release-signed.apk`, not `app-release-bundle.aab`.** Meta Horizon Store only accepts APKs;
   an Android App Bundle (.aab) is the usual cause of this generic validation failure. Confirm the file is a
   real APK with `aapt dump badging app-release-signed.apk` (package `com.newearthgames.spaceballs`, not 0
   bytes, not an HTML page/renamed ZIP), and that it is not `app-release-unsigned.apk`.
2. **Upload it on the SpaceBalls app page** (App ID `1541295329062888`, platform **Meta Horizon Store**
   / `ANDROID_6DOF`), channel ALPHA/BETA/RC. Do not use the RECON 2 app page (App ID `1147787581747000`).
3. **Sign with the same keystore as ALPHA build 1** (certificate SHA-256 `1E:53:FB:50:...:54:54`). A new or
   different keystore is rejected with the certificate-changed error; bump `versionCode` (`--bump`) every time.
4. **Get Meta's exact reason** with the CLI validator on the build machine (does not upload):
   ```powershell
   # app secret from Dashboard -> app -> API, or user token from get-access-token
   & "$env:APPDATA\metavr\tools\platform-utils\ovr-platform-util.exe" upload-quest-build `
     --app-id 1541295329062888 --app-secret "<APP_SECRET>" --apk app-release-signed.apk `
     --channel ALPHA --validate --output-format json
   ```
   JSON line `type=upload_error` lists the exact `error_types` and `errors`. If the tool is missing:
   `metavr tools install platform-utils` (or `metavr store dist upload --app-id 1541295329062888 --channel ALPHA --apk app-release-signed.apk --notes "test"`,
   which uses your `metavr auth login` session; uploads are drafts unless `--publish` is supplied).
5. **If a specific manifest error is reported**, these fields are the Meta Store release requirements /
   VRCs that Bubblewrap's template omits or resets on every `bubblewrap update`, and that
   `scripts/patch-bubblewrap-project.mjs` fixes after `update` and before `build`:
   - `compileSdkVersion 34` / `targetSdkVersion 34` / `minSdkVersion 32` (Bubblewrap template emits 32/32/23).
   - `<uses-feature android:name="android.hardware.vr.headtracking" android:required="true" android:version="1">`
     for immersive apps.
   - LauncherActivity: `android:excludeFromRecents="true"`, `horizonos.pwa.APP_MODE="immersive"` (literal),
     and `com.oculus.intent.category.VR` inside its MAIN/LAUNCHER intent filter; plus `resValue "string",
     "horizonOSAppMode", 'immersive'` in `app/build.gradle` so the template's `@string/horizonOSAppMode` resolves
     to immersive.
   - `<manifest android:installLocation="auto">`, `android:networkSecurityConfig="@xml/network_security_config"`
     (with `res/xml/network_security_config.xml`), `com.oculus.supportedDevices="quest3|quest3s"`,
     `com.oculus.ossplash.background="passthrough-contextual"` (VRC.Quest.Functional.14), and
     `com.oculus.permission.USE_SCENE` / `HAND_TRACKING`.
   - `jcenter()` replaced with `mavenCentral()`; conflicting `allprojects { repositories }` block removed when
     `settings.gradle` uses `FAIL_ON_PROJECT_REPOS`.

```powershell
# 1) regenerate the Gradle project from twa-manifest.json (also pulls the live web manifest)
bubblewrap.cmd update
# 2) patch the items above; --bump increments appVersionCode / versionCode (required for every upload)
node scripts/patch-bubblewrap-project.mjs C:\Users\Edward David\source\SpaceBalls-quest-pwa --bump
# 3) build and sign with the SAME keystore as build 1
$env:BUBBLEWRAP_KEYSTORE_PASSWORD="<pw>"; $env:BUBBLEWRAP_KEY_PASSWORD="<pw>"
bubblewrap.cmd build
# 4) verify the APK before uploading (aapt + apksigner; auto-finds ~/.bubblewrap or ANDROID_HOME build-tools)
node scripts/check-apk.mjs app-release-signed.apk
```

> **Do not use `bubblewrap validate` for the Store build.** That legacy command only runs Google
> PageSpeed Insights/Lighthouse on a URL (`bubblewrap.cmd validate https://spaceballsballs.netlify.app/` -
> the URL must be a positional argument with `https://`; `--url`, a bare domain or a missing argument gives
> `Invalid URL`). It does not inspect the APK, needs the PSI API (frequently returns HTTP 429), and is not
> required for packaging or the Meta upload validator. Use `ovr-platform-util upload-quest-build --validate` +
> `check-apk.mjs` and `scripts/store-release-check.mjs` instead.

`check-apk.mjs` parses `aapt dump xmltree` + `aapt dump --values resources` (including string values printed
on the following `(string8)` line) and prints PASS/FAIL for: package `com.newearthgames.spaceballs`, versionCode,
minSdk 32, targetSdk 34, 64-bit compatible, APK < 1 GB, `installLocation="auto"`,
`headtracking required=true version=1`, `USE_SCENE` + `HAND_TRACKING`, `networkSecurityConfig` ->
`@xml/network_security_config`, `supportedDevices` (quest3 + quest3s), `ossplash.background =
passthrough-contextual`, LauncherActivity `excludeFromRecents="true"`, `horizonos.pwa.APP_MODE=immersive`
(literal or resolved from `@string/horizonOSAppMode`), VR category in the LauncherActivity MAIN/LAUNCHER
filter, non-debuggable, APK Signature Scheme v2, and that the signing certificate SHA-256 matches
`.well-known/assetlinks.json`. Upload only when it reports `0 failed` (or all remaining FAILs are addressed).
The numeric `applicationId` in `twa-manifest.json` is required for IAP; set it before Store/IAP work and
confirm the app page platform is **Meta Horizon Store**.


Sources: Meta - *Getting Started with WebXR PWAs* (<https://developers.meta.com/vr/documentation/web/pwa-webxr/>); Meta - *Package a PWA* (<https://developers.meta.com/vr/documentation/web/pwa-packaging/>); Meta - *Application Manifests for Release Builds* (<https://developers.meta.com/vr/resources/publish-mobile-manifest/>); Meta - *Android Manifest Settings* (<https://developers.meta.com/vr/documentation/native/android/mobile-native-manifest/>); Meta - *Passthrough Loading Screen* (<https://developers.meta.com/vr/documentation/native/android/mobile-passthrough-loading-screens/>); Meta - *VRC guidelines* (<https://developers.meta.com/vr/resources/publish-quest-req/>); Meta - *In-app purchases in WebXR PWAs* (Digital Goods only for store-installed PWAs incl. ALPHA/BETA, <https://developers.meta.com/vr/documentation/web/ps-iap/>); Meta community - *Browser version 150 breaks WebXR Immersive PWA* (<https://communityforums.atmeta.com/discussions/Questions_Discussions/browser-version-150-breaks-webxr-immersive-pwa/1381028>); real-Quest 3 test on Quest Browser 157 (<https://github.com/VisIVOLab/VisIVOVisualAnalytics/issues/254>); Meta agentic-tools *hz-store-pwa* (SKILL.md + references/app-modes.md, bubblewrap-packaging.md, troubleshooting.md) (<https://github.com/meta-quest/agentic-tools/tree/main/skills/hz-store-pwa>); web.dev TWA detection (`document.referrer` `android-app://`, `display-mode: standalone`).

## References

- Meta — Progressive Web Apps: <https://developers.meta.com/vr/documentation/web/pwa-overview/>
- Meta — Get started with PWA packaging: <https://developers.meta.com/vr/documentation/web/pwa-overview-gs/>
- Meta — Package a PWA: <https://developers.meta.com/vr/documentation/web/pwa-packaging/>
- Meta — Getting Started with WebXR PWAs: <https://developers.meta.com/vr/documentation/web/pwa-webxr/>
- Meta - Browser specifications / WebXR overview: <https://developers.meta.com/vr/documentation/web/browser-specs/>
- Meta - Android Manifest Settings: <https://developers.meta.com/vr/documentation/native/android/mobile-native-manifest/>
- Meta - Passthrough Loading Screen: <https://developers.meta.com/vr/documentation/native/android/mobile-passthrough-loading-screens/>
- Meta - Android Application Signing: <https://developers.meta.com/vr/resources/publish-mobile-app-signing/>
- Meta — Host your web experience: <https://developers.meta.com/vr/documentation/web/web-hosting/>
- Meta — VRC guidelines: <https://developers.meta.com/vr/resources/publish-quest-req/>
- Meta — Asset design guidelines: <https://developers.meta.com/vr/resources/asset-guidelines/>
- Meta — In-app purchases in WebXR PWAs: <https://developers.meta.com/vr/documentation/web/ps-iap/>
- Meta — Verify your organization: <https://developers.meta.com/vr/resources/publish-organization-verification/>
- Meta — Data Use Checkup: <https://developers.meta.com/vr/resources/publish-data-use/>
- Meta — Application Manifests for Release Builds: <https://developers.meta.com/vr/resources/publish-mobile-manifest/>
- Meta agentic tools (store PWA skill): <https://github.com/meta-quest/agentic-tools/tree/main/skills/hz-store-pwa>
