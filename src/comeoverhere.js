// "Come Over Here" weapon: a Scorpion-style spear on a metal chain. A steel
// spear head shoots out from the player trailing interlocking metal chain
// links. If it hits a planet or spaceship it locks on, the chain reels the
// grabbed object smoothly toward the player, and when it reaches the player it
// explodes. A miss reaches max range and retracts back to the player.

export const COMEOVERHERE_COLOR = [0.98, 0.78, 0.08]; // Scorpion-yellow powerup crystal (distinct from every other weapon)
export const COMEOVERHERE_SPEED = 16.0; // m/s spear-head extension speed
export const COMEOVERHERE_RETRACT_SPEED = 22.0; // m/s retract speed after a miss
export const COMEOVERHERE_MAX_RANGE = 4.2; // metres the chain can extend from the player
export const COMEOVERHERE_RADIUS = 0.16; // spear-head grab collision radius
export const COMEOVERHERE_ANCHOR_OFFSET = 0.22; // chain emerges 22 cm in front of the player's eye
export const COMEOVERHERE_CAPTURE_DIST = 0.55; // grabbed object's centre is reeled to this distance from the anchor
export const COMEOVERHERE_PULL_TIME = 0.7; // seconds to yank a grabbed object to the player (smoothstep)
export const COMEOVERHERE_MAX = 4; // live spear-chains cap
export const COMEOVERHERE_LINK_SPACING = 0.054; // visual chain-link spacing along the chain (metres)

// Smooth ease-in-out 0..1 fraction of the pull after t in [0,1].
export function comeOverHerePullEase(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}
