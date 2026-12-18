// Gamepad / XR controller button helpers for the weapon-cycle testing shortcut.
//
// Standard Gamepad API mapping: button 0 is "A" (Xbox) / Cross (PlayStation).
// WebXR "xr-standard" touch controllers: button 0 is the trigger (fire), while
// button 4 is A (right controller) / X (left controller).
//
// Edge detection: the action fires once when the button transitions from
// released to pressed, never repeatedly while it is held down.

export const GAMEPAD_A_BUTTON = 0;
export const XR_CYCLE_BUTTON = 4;

export function isButtonPressed(gamepad, index) {
  if (!gamepad || !gamepad.buttons) return false;
  const b = gamepad.buttons[index];
  return !!(b && (b.pressed || b.value > 0.5));
}

// Polls a Gamepad API list (navigator.getGamepads()) and updates `prevState`
// (Map keyed by gamepad index). Returns true once per fresh A-button press.
export function pollStandardGamepadsForCycle(pads, prevState) {
  let cycle = false;
  if (!pads) return false;
  const seen = new Set();
  for (const pad of Array.from(pads)) {
    if (!pad) continue;
    const idx = pad.index ?? 0;
    seen.add(idx);
    const pressed = isButtonPressed(pad, GAMEPAD_A_BUTTON);
    const was = prevState.get(idx) === true;
    if (pressed && !was) cycle = true;
    prevState.set(idx, pressed);
  }
  // Forget disconnected pads so reconnecting starts from a clean released state.
  for (const key of Array.from(prevState.keys())) {
    if (!seen.has(key)) prevState.delete(key);
  }
  return cycle;
}

// Polls WebXR session.inputSources for the controller A/X button (index 4).
// `prevState` is a Map keyed by input source object.
export function pollXRControllersForCycle(inputSources, prevState) {
  let cycle = false;
  if (!inputSources) return false;
  const seen = new Set();
  for (const src of Array.from(inputSources)) {
    if (!src) continue;
    seen.add(src);
    const pressed = isButtonPressed(src.gamepad, XR_CYCLE_BUTTON);
    const was = prevState.get(src) === true;
    if (pressed && !was) cycle = true;
    prevState.set(src, pressed);
  }
  for (const key of Array.from(prevState.keys())) {
    if (!seen.has(key)) prevState.delete(key);
  }
  return cycle;
}
