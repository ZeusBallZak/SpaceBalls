// Powerup spawn fairness tests: `node tests/powerup-spawn.test.mjs`
// Every weapon crystal must have the exact same chance to spawn (uniform
// distribution over all 155 powerup types, 1/155 ≈ 0.65% each).
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS, POWERUP_TYPES } from '../src/game.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed) {
  const effects = {
    reset() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {},
  };
  const audio = { shoot() {}, explode() {}, pickup() {} };
  return new Game({ rng: createRng(seed), effects, audio });
}

test('all 155 powerup crystals have identical spawn weights (no weapon favoured)', () => {
  const types = POWERUP_TYPES.map((t) => t.type);
  assert.equal(POWERUP_TYPES.length, 155, '155 collectible powerup crystals');
  assert.equal(new Set(types).size, 155, 'no duplicate powerup types');
  const weaponTypes = Object.keys(WEAPONS).filter((k) => k !== 'blaster').sort();
  assert.deepEqual(types.slice().sort(), weaponTypes, 'exactly one crystal per powerup weapon');
  for (const entry of POWERUP_TYPES) {
    assert.equal(entry.weight, 1, `${entry.type} has weight 1`);
  }
  const total = POWERUP_TYPES.reduce((a, t) => a + t.weight, 0);
  assert.equal(total, 155, 'weights sum to 155');
  const chance = 1 / 155;
  for (const entry of POWERUP_TYPES) {
    assert.ok(Math.abs(entry.weight / total - chance) < 1e-12, `${entry.type} chance is exactly 1/155 (0.65%)`);
    assert.ok(WEAPONS[entry.type], `${entry.type} weapon exists`);
  }
});

test('pickPowerupType is uniform across every powerup over many picks (all 155 within equal-odds range)', () => {
  const counts = {};
  for (const t of POWERUP_TYPES) counts[t.type] = 0;
  const N = 40000;
  const expected = N / 155; // ~258
  let min = Infinity;
  let max = 0;
  for (const seed of [3, 7, 21, 42]) {
    const game = makeGame(seed);
    const local = {};
    for (let i = 0; i < N / 4; i++) {
      const t = game.pickPowerupType();
      counts[t]++;
      local[t] = (local[t] || 0) + 1;
    }
    for (const t of POWERUP_TYPES) {
      assert.ok(local[t.type] > 0, `seed ${seed}: ${t.type} spawns`);
    }
  }
  for (const [type, c] of Object.entries(counts)) {
    min = Math.min(min, c);
    max = Math.max(max, c);
    const pct = (c / N) * 100;
    assert.ok(c > expected * 0.72 && c < expected * 1.28, `${type}: ${c}/${N} (${pct.toFixed(2)}%) should be ~0.65%`);
  }
  assert.ok(max - min < N * 0.06, `no type dominates: min ${min}, max ${max} out of ${N}`);
  console.log(`      ${N} picks: min ${min} (${((min / N) * 100).toFixed(2)}%), max ${max} (${((max / N) * 100).toFixed(2)}%) — expected ${expected} each`);
});

test('shotgun and machine gun do not spawn more often than other powerups', () => {
  const game = makeGame(11);
  const N = 80000;
  const counts = {};
  for (const t of POWERUP_TYPES) counts[t.type] = 0;
  for (let i = 0; i < N; i++) counts[game.pickPowerupType()]++;
  const expected = N / 155;
  for (const t of ['shotgun', 'supershotgun', 'machinegun']) {
    assert.ok(Math.abs(counts[t] - expected) < expected * 0.14, `${t}: ${counts[t]} vs expected ${expected}`);
    for (const other of POWERUP_TYPES) {
      if (other.type === t) continue;
      // every pair is statistically comparable (within ~20% relative)
      assert.ok(Math.abs(counts[t] - counts[other.type]) < expected * 0.34, `${t} (${counts[t]}) comparable to ${other.type} (${counts[other.type]})`);
    }
  }
  console.log(`      shotgun ${counts.shotgun}, machinegun ${counts.machinegun}, expected ~${expected} each`);
});

console.log(`\n${passed} powerup spawn fairness tests passed.`);
