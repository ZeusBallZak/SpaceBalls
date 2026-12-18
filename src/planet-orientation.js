// Planet orientation (rotation + Spin squash) shared by gameplay and renderer.
// This is the exact linear part of SceneRenderer.planetModel: glitch turns,
// dance rock, Spin extra spin + vertical squash, tilt, and the planet's own
// continuous spin. Mushrooms convert their impact normal into planet-local
// space with the inverse of this matrix and are then drawn through the same
// orientation, so they stay glued to the surface and spin with the planet.

import { m4rotX, m4rotY, m4rotZ, m4scale, m4mulChain } from './math.js';

export function planetOrientationMatrix(planet) {
  const glitchRX = planet.glitchRotX || 0;
  const glitchRY = planet.glitchRotY || 0;
  const glitchRZ = planet.glitchRotZ || 0;
  const danceRoll = planet.danceRoll || 0;
  const squash = planet.spinSquash ?? 1;
  const extraSpin = planet.spinAngle ?? 0;
  const tiltX = planet.tiltX || 0;
  const tiltZ = planet.tiltZ || 0;
  const spin = planet.spin || 0;
  return m4mulChain(
    m4rotX(glitchRX),
    m4rotY(glitchRY),
    m4rotZ(glitchRZ),
    m4rotZ(danceRoll),
    m4scale(1, squash, 1),
    m4rotY(extraSpin),
    m4rotX(tiltX),
    m4rotZ(tiltZ),
    m4rotY(spin)
  );
}
