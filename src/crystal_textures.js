// Powerup crystal styles: exactly SIX smooth environment-mapped metallic
// crystals (gold, silver, metallic blue, metallic purple, metallic red,
// metallic green).
//
// Every spawned pickup randomly picks one of these 6 crystal styles (visual
// colour/material, independent of the weapon) and independently activates a
// random weapon from #2-#156 (the 155 entries in POWERUP_TYPES, all equal
// weight). The crystal geometry is smooth and POWERUP_FS (src/shaders.js) is a
// small env-map-only metal shader: no procedural noise, no bump map and no
// normal-map texture - just the smooth geometric normal + uEnvMap reflection.

export const CRYSTAL_STYLES = [
  { index: 0, key: 'gold', name: 'Gold', color: [1.0, 0.78, 0.26] },
  { index: 1, key: 'silver', name: 'Silver', color: [0.86, 0.88, 0.92] },
  { index: 2, key: 'blue', name: 'Metallic Blue', color: [0.14, 0.42, 0.95] },
  { index: 3, key: 'purple', name: 'Metallic Purple', color: [0.58, 0.22, 0.92] },
  { index: 4, key: 'red', name: 'Metallic Red', color: [0.92, 0.12, 0.14] },
  { index: 5, key: 'green', name: 'Metallic Green', color: [0.14, 0.74, 0.32] },
];

export const POWERUP_CRYSTAL_COUNT = CRYSTAL_STYLES.length;

export function crystalStyleForIndex(i) {
  const n = CRYSTAL_STYLES.length;
  return CRYSTAL_STYLES[((Math.floor(i) % n) + n) % n];
}

export function crystalStyleByKey(key) {
  return CRYSTAL_STYLES.find((s) => s.key === key || s.name === key) || null;
}

// Uniform random choice of 1 of the 6 crystal styles. Uses the game RNG when
// supplied so spawns are reproducible in tests/seeded runs.
export function randomCrystalStyle(rng) {
  const r = rng && typeof rng.next === 'function' ? rng.next() : Math.random();
  const i = Math.max(0, Math.min(CRYSTAL_STYLES.length - 1, Math.floor(r * CRYSTAL_STYLES.length)));
  return CRYSTAL_STYLES[i];
}

// Deterministic fallback style for manually-created / legacy powerup objects
// that have no crystalStyle field: hashes the weapon key (or style name) into
// one of the 6 metallic crystals.
export function crystalStyleFor(key) {
  const named = crystalStyleByKey(key);
  if (named) return named;
  let h = 2166136261;
  const s = String(key || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return CRYSTAL_STYLES[(h >>> 0) % CRYSTAL_STYLES.length];
}
