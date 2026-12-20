// Controller "A" button weapon-cycling tests: `node tests/gamepad-cycle.test.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/rng.js';
import { Game, WEAPONS } from '../src/game.js';
import { EXTENDED_KEYS } from '../src/extended_defs.js';
import {
  GAMEPAD_A_BUTTON,
  XR_CYCLE_BUTTON,
  isButtonPressed,
  pollStandardGamepadsForCycle,
  pollXRControllersForCycle,
} from '../src/gamepad.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

function makeGame(seed = 1) {
  const rng = createRng(seed);
  const effects = { particles: [], beams: [], reset() {}, spawnExplosion() {}, spawnDust() {}, spawnColorBurst() {}, addBeam() {}, addParticle() {} };
  const audio = { shoot() {}, explode() {}, pickup() {}, missile() {}, hit() {} };
  const debris = { chunks: [], clear() {}, shatter() {}, shatterShip() {} };
  const explosions = { sprites: [], clear() {}, spawn() {} };
  return new Game({ rng, effects, audio, debris, explosions });
}

function pad(index, pressedA, valueA = 0) {
  const buttons = [
    { pressed: !!pressedA, value: valueA },
    { pressed: false, value: 0 },
    { pressed: false, value: 0 },
    { pressed: false, value: 0 },
  ];
  return { index, id: 'fake-pad-' + index, buttons };
}

test('Game.cycleWeapon steps through every weapon in order with a full ammo refill and wraps around', () => {
  const game = makeGame(3);
  const order = Object.keys(WEAPONS);
  assert.deepEqual(order, ['blaster', 'shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'triplemissile', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'airbrush', 'imploder', 'mushroom', 'lightning', 'fart', 'beer', 'proteinbar', 'cupid', 'boomerang', 'flood', 'snow', 'rain', 'kitty', 'roodooken', 'comeoverhere', 'wind', 'rift', 'spin', 'dance', 'ascension', 'sakura', 'disco', 'glitch', 'misterfreeze', 'buzzswarm', 'roboto', 'cubeworld', 'abundance', 'ooocolors', 'slowmotion', 'annihilator', 'charlie', 'dumpling', 'nuke', ...EXTENDED_KEYS]);
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(game.weapon.ammo, Infinity);

  const seen = [];
  for (let i = 0; i < order.length; i++) {
    const next = game.cycleWeapon();
    seen.push(next);
    assert.equal(game.weapon.type, next, 'weapon switched');
    assert.equal(game.weapon.ammo, WEAPONS[next].ammo, `${next}: full ammo`);
  }
  assert.deepEqual(seen, ['shotgun', 'supershotgun', 'machinegun', 'duallasers', 'quadlaser', 'sinewavenator', 'starpower', 'fan', 'powerspray', 'homing', 'triplemissile', 'flamethrower', 'banana', 'comet', 'watermelon', 'stickybomb', 'basketball', 'airbrush', 'imploder', 'mushroom', 'lightning', 'fart', 'beer', 'proteinbar', 'cupid', 'boomerang', 'flood', 'snow', 'rain', 'kitty', 'roodooken', 'comeoverhere', 'wind', 'rift', 'spin', 'dance', 'ascension', 'sakura', 'disco', 'glitch', 'misterfreeze', 'buzzswarm', 'roboto', 'cubeworld', 'abundance', 'ooocolors', 'slowmotion', 'annihilator', 'charlie', 'dumpling', 'nuke', ...EXTENDED_KEYS, 'blaster']);
  assert.equal(game.weapon.type, 'blaster');
  assert.equal(game.weapon.ammo, Infinity, 'blaster keeps infinite ammo');
  // cycles again from blaster
  assert.equal(game.cycleWeapon(), 'shotgun');

  // ammo spent on the current weapon is refilled when cycling back to it
  game.weapon.ammo = 1; // currently shotgun with one shell left
  for (let i = 0; i < order.length; i++) game.cycleWeapon();
  assert.equal(game.weapon.type, 'shotgun', 'full cycle returns to shotgun');
  assert.equal(game.weapon.ammo, WEAPONS.shotgun.ammo, 'ammo refilled on cycling back');
  assert.equal(game.cycleWeapon(), 'supershotgun', 'next weapon after Shotgun is Super Shotgun');
  let info = game.getWeaponInfo();
  assert.equal(info.type, 'supershotgun');
  assert.equal(info.ammo, WEAPONS.supershotgun.ammo);
  assert.equal(info.active, true);
  assert.equal(game.cycleWeapon(), 'machinegun');
  info = game.getWeaponInfo();
  assert.equal(info.type, 'machinegun');
  assert.equal(info.ammo, WEAPONS.machinegun.ammo);
  assert.equal(info.active, true);
  assert.equal(game.cycleWeapon(), 'duallasers');
  assert.equal(game.weapon.ammo, WEAPONS.duallasers.ammo);
  assert.equal(game.cycleWeapon(-1), 'machinegun');
  assert.equal(game.cycleWeapon(-1), 'supershotgun');
  assert.equal(game.cycleWeapon(-1), 'shotgun');

  // optional backward direction (not used by the button, handy for tests)
  assert.equal(game.cycleWeapon(-1), 'blaster');
  assert.equal(game.weapon.type, 'blaster');
  // Backwards from Blaster wraps to the last extended weapon (Meteor Strike, #156)
  // and walks back through the appended 104 weapons to Nuke, Dumpling, Charlie...
  assert.equal(game.cycleWeapon(-1), 'meteorstrike');
  assert.equal(game.weapon.ammo, WEAPONS.meteorstrike.ammo);
  assert.equal(game.cycleWeapon(-1), 'pizzaparty');
  assert.equal(game.cycleWeapon(-1), 'purrcycat');
  assert.equal(game.cycleWeapon(-1), 'slotmachine');
  for (let i = 0; i < EXTENDED_KEYS.length - 4; i++) game.cycleWeapon(-1);
  assert.equal(game.weapon.type, 'echoblaster', 'walked back through every appended weapon');
  assert.equal(game.cycleWeapon(-1), 'nuke');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(-1), 'dumpling');
  assert.equal(game.weapon.ammo, 3);
  assert.equal(game.cycleWeapon(-1), 'charlie');
  assert.equal(game.weapon.ammo, 1);
  assert.equal(game.cycleWeapon(-1), 'annihilator');
  assert.equal(game.weapon.ammo, 1);
});

test('standard gamepad A button (index 0) triggers once per press, not while held', () => {
  assert.equal(GAMEPAD_A_BUTTON, 0, 'standard mapping: A / Cross is button 0');
  assert.equal(XR_CYCLE_BUTTON, 4, 'WebXR touch controllers: A / X is button 4');
  const state = new Map();
  // A pressed
  assert.equal(pollStandardGamepadsForCycle([pad(0, true)], state), true, 'fresh press cycles');
  // A still held on subsequent frames -> no repeat
  assert.equal(pollStandardGamepadsForCycle([pad(0, true)], state), false);
  assert.equal(pollStandardGamepadsForCycle([pad(0, true)], state), false);
  // analog value (> 0.5) counts as pressed
  assert.equal(pollStandardGamepadsForCycle([pad(0, false, 0.8)], state), false, 'still held via analog value');
  // release
  assert.equal(pollStandardGamepadsForCycle([pad(0, false, 0)], state), false);
  // press again -> cycles again
  assert.equal(pollStandardGamepadsForCycle([pad(0, true)], state), true, 'second distinct press cycles');
  assert.equal(pollStandardGamepadsForCycle([pad(0, false, 0)], state), false);
  // a non-A button does not cycle
  const other = pad(0, false);
  other.buttons[1] = { pressed: true, value: 1 };
  other.buttons[3] = { pressed: true, value: 1 };
  assert.equal(pollStandardGamepadsForCycle([other], state), false, 'only the A button cycles');
  // multiple pads: pressing A on pad 1 cycles once, holding both does not double-cycle
  assert.equal(pollStandardGamepadsForCycle([pad(0, false), pad(1, true)], state), true, 'second gamepad A works');
  assert.equal(pollStandardGamepadsForCycle([pad(0, true), pad(1, true)], state), true, 'pad 0 fresh press also counts once');
  assert.equal(pollStandardGamepadsForCycle([pad(0, true), pad(1, true)], state), false, 'both held: no repeats');
  // disconnect + reconnect: stale state is dropped, so a fresh press works
  assert.equal(pollStandardGamepadsForCycle([null, undefined], state), false);
  assert.equal(state.size, 0, 'disconnected pads forgotten');
  assert.equal(pollStandardGamepadsForCycle([pad(1, true)], state), true, 'reconnected pad pressing A cycles');
  // robustness
  assert.equal(pollStandardGamepadsForCycle(null, new Map()), false);
  assert.equal(pollStandardGamepadsForCycle([{ index: 0 }], new Map()), false, 'pad without buttons is ignored');
  assert.equal(isButtonPressed(null, 0), false);
});

test('WebXR controller A/X button (index 4) cycles; the trigger (index 0) does not', () => {
  const state = new Map();
  const left = { handedness: 'left', gamepad: { buttons: [{ pressed: false }, {}, {}, {}, { pressed: false, value: 0 }] } };
  const right = { handedness: 'right', gamepad: { buttons: [{ pressed: false }, {}, {}, {}, { pressed: false, value: 0 }] } };
  // trigger held on both controllers (firing) must never cycle weapons
  left.gamepad.buttons[0] = { pressed: true, value: 1 };
  right.gamepad.buttons[0] = { pressed: true, value: 1 };
  assert.equal(pollXRControllersForCycle([left, right], state), false, 'trigger (button 0) does not cycle');
  // A/X pressed on the right controller
  right.gamepad.buttons[4] = { pressed: true, value: 1 };
  assert.equal(pollXRControllersForCycle([left, right], state), true, 'A button (4) cycles');
  assert.equal(pollXRControllersForCycle([left, right], state), false, 'held A does not repeat');
  // release + press again
  right.gamepad.buttons[4] = { pressed: false, value: 0 };
  assert.equal(pollXRControllersForCycle([left, right], state), false);
  right.gamepad.buttons[4] = { pressed: true, value: 1 };
  assert.equal(pollXRControllersForCycle([left, right], state), true, 'next press cycles again');
  // left controller X button (index 4) also works
  left.gamepad.buttons[4] = { pressed: true, value: 1 };
  assert.equal(pollXRControllersForCycle([left, right], state), true, 'left X button cycles');
  // input source removed: state pruned
  assert.equal(pollXRControllersForCycle([], state), false);
  assert.equal(state.size, 0, 'removed input sources are pruned');
  assert.equal(pollXRControllersForCycle(null, new Map()), false);
});

test('controller cycling is wired into both desktop and XR game loops (only during live gameplay)', () => {
  const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(main.includes('pollStandardGamepadsForCycle') && main.includes('pollXRControllersForCycle'), 'main polls standard gamepads + XR controllers');
  assert.ok(main.includes('function pollControllerWeaponCycle()'), 'poll helper defined');
  assert.equal(main.split('pollControllerWeaponCycle();').length - 1, 2, 'two frame-loop calls (XR + desktop)');
  assert.ok(main.includes('game.cycleWeapon()'), 'uses Game.cycleWeapon()');
  assert.ok(main.includes('announceWeapon(type);') && main.includes('updateHud(true);'), 'refreshes HUD + weapon banner');
  assert.ok(main.includes('audio.speakWeapon(type)'), 'announceWeapon plays the pre-recorded voice line for the weapon');
  // the cycle helper calls announceWeapon(type) so A-button changes are voiced
  const cycleFn = main.slice(main.indexOf('function cycleWeaponFromController()'), main.indexOf('function pollControllerWeaponCycle()'));
  assert.ok(cycleFn.includes('announceWeapon(type);'), 'A-button weapon change triggers the voice-over announcement');
  assert.ok(main.includes("app.mode !== 'gate' && !app.loading"), 'ignores presses while the launch gate is showing / loading overlay');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('Pad A: next weapon'), 'desktop HUD hint mentions Pad A');
  const doc = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(doc.includes('Pad A') || doc.includes('"A" button') || doc.includes('cycles to the next weapon'), 'README documents the shortcut');
});

test('desktop preview right mouse click cycles weapons through the same path as the A button and suppresses the context menu', () => {
  const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  // context menu suppressed only in the desktop preview
  const ctxStart = main.indexOf("canvas.addEventListener('contextmenu'");
  assert.ok(ctxStart >= 0, 'contextmenu listener present');
  const ctxEnd = main.indexOf("canvas.addEventListener('mousedown'", ctxStart);
  const ctxBlock = main.slice(ctxStart, ctxEnd);
  assert.ok(ctxBlock.includes("if (app.mode === 'desktop') e.preventDefault();"), 'suppresses the browser context menu only in the desktop preview');
  // mousedown handler: right button handled before the pointer-lock gate
  const mdStart = main.indexOf("canvas.addEventListener('mousedown'");
  const mdEnd = main.indexOf("window.addEventListener('mouseup'", mdStart);
  const md = main.slice(mdStart, mdEnd);
  assert.ok(md.includes("if (app.mode !== 'desktop') return;"), 'right-click shortcut only in the desktop preview');
  const rightIdx = md.indexOf('if (e.button === 2)');
  const lockIdx = md.indexOf('if (!desktop.locked) return;');
  assert.ok(rightIdx >= 0 && lockIdx > rightIdx, 'right button handled before the pointer-lock check (works locked or unlocked)');
  const rightBlock = md.slice(rightIdx, lockIdx);
  assert.ok(rightBlock.includes('e.preventDefault();'), 'right-click prevents default handling');
  assert.ok(rightBlock.includes('if (!app.loading) cycleWeaponFromController();'), 'right-click cycles via the shared controller helper and ignores loading');
  assert.ok(!rightBlock.includes('desktop.firing = true') && !rightBlock.includes('requestPointerLock'), 'right-click does not fire or request pointer lock');
  // left button unchanged: only fires when pointer is locked
  const leftBlock = md.slice(lockIdx);
  assert.ok(leftBlock.includes('if (e.button === 0)') && leftBlock.includes('desktop.firing = true') && leftBlock.includes('desktop.lastShot = -10;'), 'left-button firing unchanged');
  // same helper as A button: cycle + unlock + voice line + HUD refresh
  const helper = main.slice(main.indexOf('function cycleWeaponFromController()'), main.indexOf('function pollControllerWeaponCycle()'));
  assert.ok(helper.includes('game.cycleWeapon()') && helper.includes('audio.unlock()') && helper.includes('announceWeapon(type);') && helper.includes('updateHud(true);'), 'right-click uses the exact same cycle / voice / HUD path as A');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('Right-click / Pad A: next weapon'), 'desktop HUD hint mentions right-click cycling alongside Pad A');
  const doc = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(doc.includes('right-click') && doc.includes('context menu'), 'README documents desktop right-click cycling');
});

console.log(`\n${passed} gamepad weapon-cycle tests passed.`);
