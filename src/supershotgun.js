// Super Shotgun weapon constants.
//
// Just like the regular Shotgun (same cone of 7 pellets, 22 m/s, 0.55 s life,
// 0.5 s cooldown, 8 ammo, same spread) except every trigger pull fires FOUR
// shotgun shots at once — 4 × 7 = 28 pellets for a single ammo.

export const SUPER_SHOTGUN_COLOR = [0.95, 0.32, 0.52]; // super-rose crystal (distinct from every other weapon)
export const SUPER_SHOTGUN_AMMO = 8; // trigger pulls per crystal (each = 4 shots = 28 pellets)
export const SUPER_SHOTGUN_COOLDOWN = 0.5; // same cadence as the regular Shotgun
export const SUPER_SHOTGUN_SHOTS = 4; // four shotgun shots fired per trigger pull
export const SUPER_SHOTGUN_PELLETS = 7; // pellets per shot (same as the regular Shotgun)
export const SUPER_SHOTGUN_TOTAL_PELLETS = SUPER_SHOTGUN_SHOTS * SUPER_SHOTGUN_PELLETS; // 28 pellets per ammo
export const SUPER_SHOTGUN_SPREAD = 0.115; // radians, cone half-angle (same as the regular Shotgun)
export const SUPER_SHOTGUN_SPEED = 22; // m/s (same as the regular Shotgun)
export const SUPER_SHOTGUN_LIFE = 0.55; // seconds (same as the regular Shotgun)
