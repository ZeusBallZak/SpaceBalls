# SpaceBalls — Meta Horizon Store release guide

SpaceBalls is a WebXR `immersive-ar` (mixed-reality passthrough) site distributed to the Meta Horizon
Store as a **WebXR PWA**: a hosted HTTPS site wrapped in a signed Android Trusted Web Activity (TWA)
APK built with Meta's Bubblewrap (`@meta-quest/bubblewrap-cli`). The wrapper opens the live URL in
Meta Quest Browser's engine with no browser UI; the installed app launches **straight into mixed
reality** (no landing page, no desktop preview).

```
hosted PWA (this repo) → bubblewrap TWA APK (immersive) → /.well-known/assetlinks.json → ALPHA/BETA → Production review
```

## What is already prepared in this repository

| Area | State |
| --- | --- |
| Landing / intro page | **Removed** — no `#landing` markup, no `src/landing.js`, no landing CSS. Only the compact `#launch-gate` exists (splash / unsupported / offline / error / session-end retry + privacy link). |
| Desktop preview | **Disabled** — `DESKTOP_PREVIEW_ENABLED = false`, no buttons/listeners, no `?preview=1` entry. |
| Store PWA auto-launch | In a store-installed PWA (`window.getDigitalGoodsService` is exposed **and** `immersive-ar` is supported) the game calls `enterXR()` → `requestSession('immersive-ar', …)` immediately after page load — no landing tap (Meta WebXR PWA guide; the app-icon tap counts as user activation). A regular browser tab with XR support gets the gate with an enabled **Enter Mixed Reality** button (the tap supplies user activation). |
| Web App Manifest | `manifest.webmanifest`: `name`/`short_name` SpaceBalls, relative `id`/`scope`/`start_url` (`./`), `display: standalone`, `orientation: landscape`, `theme_color`/`background_color` `#05030f`, icons: 192 `any`, 512 `any`, 512 `maskable` (all 8-bit opaque PNGs from `icons/Designer.png`; the procedural generator in `scripts/generate-icons.mjs` refuses to overwrite them without `--force`). |
| Service worker | `sw.js` (`spaceballs-v2.1.0-3`): precaches the shell + every `src/*.js`, network-first for shell/navigation with cached `index.html` fallback, stale-while-revalidate for `audio/**`, bypasses `/api/`, `/tests/`, `/.well-known/`, `sw.js`. **Bump `CACHE_VERSION` on every web deploy.** |
| Lifecycle / VRC readiness | In-VR camera-locked loading ring; hidden-session pause via `XRSession.visibilitychange` (music stops, AudioContext suspended, simulation/input skipped; resumes with fresh dt); in-app Exit button + retry gate (no dead ends); offline notice + automatic retry on `online`; friendly Meta-only error copy (no developer hints off localhost); no accounts, analytics, ads, camera upload, or user data. |
| Privacy policy | `privacy.html` — no personal data collected, passthrough camera/depth processed on-device only, cache explanation, hosting logs, deletion requests, contact. Linked from the launch gate. |
| Deployment | `.vercelignore` + `vercel.json` (serves static game only; `sw.js` no-cache, manifest content type, `assetlinks.json` header rule), `.github/workflows/pages.yml` (stages only the static game + the three published icon PNGs + optional `.well-known/` and `CNAME`). `icons/Designer.png` and all `*.md` stay off the public host. |
| Preflight checker | `npm run store:check -- https://<domain> com.zeusballzak.spaceballs "<SHA256 fingerprint>"` runs `scripts/store-release-check.mjs` against the deployed site (HTTPS, gate/no-landing, manifest, icons, sw, privacy, assetlinks, dev-file leak checks). |
| Tests | `npm.cmd test` (72+ suites incl. `launch-gate`, `pwa`, `store-release`). |

> PowerShell note: if `npm`/`bubblewrap` fail with *"running scripts is disabled"*, use `npm.cmd` /
> `bubblewrap.cmd`, or run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`
> once and open a new terminal.

---

## 1. Deploy the static site to public HTTPS

Only static files may be public: `index.html`, `style.css`, `privacy.html`, `manifest.webmanifest`,
`sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`, `src/*.js`,
`audio/**`, and later `/.well-known/assetlinks.json` (+ `CNAME` if you use a custom domain).

- **Vercel** (root domain, recommended — `.vercelignore` + `vercel.json` already configured):
  ```powershell
  npx.cmd vercel@latest deploy --prod --yes
  ```
  Use the canonical production alias (`https://<project>.vercel.app` or custom domain) as `<domain>`;
  per-deployment hashed URLs may be protected by Deployment Protection (401) and cannot be used.
- **GitHub Pages**: enable *Settings → Pages → Source: GitHub Actions*; `.github/workflows/pages.yml`
  stages the static game only. **Important:** Digital Asset Links must live at the **origin root**
  (`https://<host>/.well-known/assetlinks.json`). A project page lives at
  `https://<user>.github.io/SpaceBalls/`, so its `.well-known` would land under `/SpaceBalls/` — use a
  custom domain (`CNAME` file) or a `<user>.github.io` user site for the store package.
- **Cloudflare Pages / Netlify**: publish directory = repo root; exclude `tests/`, `certs/`,
  `scripts/`, `server.js`, `package.json`, `README.md`, `STORE_RELEASE.md`, `icons/Designer.png`.

Verify the deployed site (before packaging):

```powershell
curl.exe -s -o NUL -w "%{http_code} %{content_type}`n" https://<domain>/
curl.exe -s https://<domain>/manifest.webmanifest
node scripts/store-release-check.mjs https://<domain>      # exits 0 when structure is OK (assetlinks pending)
```

The deployed site must stay online permanently — the TWA loads it live.

---

## 2. Create / verify the Meta developer organisation and app

1. Sign in at <https://developers.meta.com/horizon/manage/>; create your organisation and verify it
   (**Admin verification** with a government ID is fastest; business verification if you have a legal
   entity). Unverified organisations cannot publish or update apps.
2. Enable **Developer Mode** on the Quest 3 / 3S and install Android Platform Tools (`adb`).
3. Create the app: **Create a New App** → name `SpaceBalls` → Platform **Meta Horizon Store** → Create.
   Note the numeric **App ID** (only needed for IAP; `"0"` is fine for non-IAP builds).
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

Key answers: app name `SpaceBalls`, package id `com.zeusballzak.spaceballs`, **Horizon OS app mode =
`immersive`**, **Horizon Billing = No** (no IAP), create/select the signing key. See
`STORE_RELEASE.md` history / Meta docs for prompt details.

### 3c. Scripted path (agents / non-TTY)

`bubblewrap init` needs a real TTY. Instead author `twa-manifest.json` in the project folder:

```json
{
  "packageId": "com.zeusballzak.spaceballs",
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
  "appVersion": "2.1.0",
  "appVersionName": "2.1.0",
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

In `app/build.gradle`: `targetSdk = 34` (Meta accepts 34 for immersive apps; add
`//noinspection ExpiredTargetSdkVersion` above it if Gradle warns), `minSdkVersion` 29–34 (32
recommended), replace any `jcenter()` with `mavenCentral()`. Bubblewrap generates `AndroidManifest.xml`
with TWA intent filters and Meta Quest flags; the upload validator reports any missing release
fields. Verify the APK:

```powershell
$BT = Get-ChildItem "$env:USERPROFILE\.bubblewrap\android_sdk\build-tools" -Directory | Sort-Object Name | Select-Object -Last 1
& "$($BT.FullName)\aapt.exe" dump badging app-release-signed.apk | Select-String "package:|OCULUS_APP_ID|APP_MODE"
& "$($BT.FullName)\apksigner.bat" verify --print-certs app-release-signed.apk | Select-String "SHA-256"
```

The `apksigner` SHA-256 must match the signing certificate used for `assetlinks.json`.

### 3e. Digital Asset Links (required for an immersive TWA to launch)

```powershell
bubblewrap.cmd fingerprint generateAssetLinks
```

Publish the generated file at `https://<domain>/.well-known/assetlinks.json`:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.zeusballzak.spaceballs",
    "sha256_cert_fingerprints": ["<SHA-256 from the signing keystore>"]
  }
}]
```

Redeploy and verify (the file must be at the origin root, HTTPS, no auth, no redirect):

```powershell
curl.exe -s https://<domain>/.well-known/assetlinks.json
node scripts/store-release-check.mjs https://<domain> com.zeusballzak.spaceballs "<SHA-256>"
```

All checks must pass (`0 failed`). Without valid assetlinks an immersive PWA does not launch.

### 3f. Sideload test on the headset

```powershell
adb devices
adb install -r app-release-signed.apk
```

Launch from **Library → Unknown Sources → SpaceBalls**. Expected: no URL bar, short *"Starting mixed
reality…"* gate → camera/spatial permission prompt → in-VR loading ring → passthrough MR gameplay.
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
  --notes "SpaceBalls 2.1.0 — direct mixed-reality launch" --disable-progress-bar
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

## References

- Meta — Progressive Web Apps: <https://developers.meta.com/horizon/documentation/web/pwa-overview/>
- Meta — Get started with PWA packaging: <https://developers.meta.com/horizon/documentation/web/pwa-overview-gs/>
- Meta — Package a PWA: <https://developers.meta.com/horizon/documentation/web/pwa-packaging/>
- Meta — Getting Started with WebXR PWAs: <https://developers.meta.com/horizon/documentation/web/pwa-webxr/>
- Meta — Host your web experience: <https://developers.meta.com/vr/documentation/web/web-hosting/>
- Meta — VRC guidelines: <https://developers.meta.com/horizon/resources/publish-quest-req/>
- Meta — Asset design guidelines: <https://developers.meta.com/vr/resources/asset-guidelines/>
- Meta — In-app purchases in WebXR PWAs: <https://developers.meta.com/horizon/documentation/web/ps-iap/>
- Meta — Verify your organization: <https://developers.meta.com/vr/resources/publish-organization-verification/>
- Meta — Data Use Checkup: <https://developers.meta.com/vr/resources/publish-data-use/>
- Meta — Application Manifests for Release Builds: <https://developers.meta.com/vr/resources/publish-mobile-manifest/>
- Meta agentic tools (store PWA skill): <https://github.com/meta-quest/agentic-tools/tree/main/skills/hz-store-pwa>
