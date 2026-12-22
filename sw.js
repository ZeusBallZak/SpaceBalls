// SpaceBalls service worker — caches the app shell + audio for the installed
// WebXR PWA (Meta Horizon Store TWA) and repeat browser visits.
//
// Strategy:
//   - install:  precache SHELL (HTML, CSS, manifest, icons, privacy page, all
//               src/*.js) in a versioned cache, then skipWaiting().
//   - activate: delete caches from older versions, then clients.claim().
//   - fetch:    same-origin GET only. Navigations and shell files are
//               network-first (so a deploy is picked up immediately) with a
//               cached fallback when offline. Audio (audio/**) is
//               stale-while-revalidate: served from cache instantly once heard
//               and refreshed in the background. /api/, /tests/, /.well-known/
//               and sw.js itself are never intercepted.
//
// BUMP CACHE_VERSION on every deploy so old caches are purged.
const CACHE_PREFIX = 'spaceballs-';
const CACHE_VERSION = 'v7-2';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const SHELL = [
  './', './index.html', './style.css', './privacy.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/icon-48-monochrome.png',
  './src/abundance.js', './src/ascension.js', './src/audio.js', './src/beer.js', './src/boomerang.js', './src/buzzswarm.js',
  './src/cert-gen.js', './src/charlie.js', './src/comeoverhere.js', './src/comets.js', './src/crystal_textures.js', './src/cubeworld.js', './src/cupid.js',
  './src/dance.js', './src/debris.js', './src/depth.js', './src/disco.js', './src/duallasers.js', './src/dumpling.js',
  './src/effects.js', './src/env-map.js', './src/explosions.js', './src/ext_animals.js', './src/ext_objects.js', './src/ext_plants.js',
  './src/ext_render.js', './src/ext_shaders.js', './src/extended.js', './src/extended_defs.js', './src/extended_update.js', './src/extended_world.js',
  './src/fan.js', './src/fireball.js', './src/flames.js', './src/fracture.js', './src/game.js', './src/gamepad.js',
  './src/geometry.js', './src/gl.js', './src/glitch.js', './src/imploder.js', './src/kitty.js',
  './src/lightning.js', './src/loader.js', './src/main.js', './src/math.js', './src/misterfreeze.js', './src/music.js',
  './src/nuke.js', './src/ooocolors.js', './src/planet-orientation.js', './src/powerspray.js', './src/projectile_textures.js', './src/projectiles.js', './src/proteinbar.js', './src/slot_machine.js',
  './src/quadlaser.js', './src/rift.js', './src/rng.js', './src/roboto.js', './src/roodooken.js', './src/room-map.js',
  './src/sakura.js', './src/scene.js', './src/shaders.js', './src/ship-fracture.js', './src/ship-geometry.js', './src/ships.js',
  './src/sinewavenator.js', './src/slowmotion.js', './src/smoke.js', './src/spin.js', './src/starpower.js', './src/stars.js',
  './src/supershotgun.js', './src/wave.js', './src/weather.js', './src/wind.js', './src/xr.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Never intercept the dev-server API, test pages, Digital Asset Links or the
// service worker script itself.
function isBypassed(url) {
  const p = url.pathname;
  return p.indexOf('/api/') !== -1 || p.indexOf('/tests/') !== -1 || p.indexOf('/.well-known/') !== -1 || p.endsWith('/sw.js');
}

async function putInCache(request, response) {
  if (!response || response.status !== 200) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response);
  } catch (_) {
    /* quota errors / non-cacheable responses must never break the request */
  }
}

// Network-first: always tries the network so a fresh deploy is used at once;
// falls back to the cache (optionally a fixed shell URL) when offline.
async function networkFirst(request, fallbackUrl) {
  try {
    const res = await fetch(request);
    if (res && res.status === 200) await putInCache(request, res.clone());
    return res;
  } catch (_) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = (await cache.match(request, { ignoreSearch: true })) ||
        (fallbackUrl ? await cache.match(fallbackUrl) : undefined);
      if (cached) return cached;
    } catch (_) {
      /* fall through to an error response */
    }
    return Response.error();
  }
}

// Stale-while-revalidate: audio files are served from cache instantly once
// they have been heard, while a background fetch refreshes the cache copy.
async function staleWhileRevalidate(request) {
  let cached = null;
  let cache = null;
  try {
    cache = await caches.open(CACHE_NAME);
    cached = await cache.match(request);
  } catch (_) {
    cached = null;
  }
  const refresh = fetch(request).then(async (res) => {
    if (res && res.status === 200 && res.type !== 'opaque' && cache) {
      try { await cache.put(request, res.clone()); } catch (_) { /* ignore */ }
    }
    return res;
  });
  if (cached) {
    refresh.catch(() => {});
    return cached;
  }
  try {
    return await refresh;
  } catch (_) {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!request || request.method !== 'GET') return;
  let url;
  try {
    url = new URL(request.url, self.location.href);
  } catch (_) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (isBypassed(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
  } else if (url.pathname.indexOf('/audio/') !== -1) {
    event.respondWith(staleWhileRevalidate(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
