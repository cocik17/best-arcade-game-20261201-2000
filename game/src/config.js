// LUMEN DRIFT — tuning constants and the seeded random number generator.
// Every number that shapes how the game feels lives here so the other files
// only say what happens, never how fast or how much.

export const WIDTH = 1280;
export const HEIGHT = 900;
export const STEP = 1 / 60;
export const BEST_KEY = 'lumen-drift-best';

export const PLAYER = {
  radius: 16,
  speed: 420,
  accel: 2600,
  fireInterval: 0.14,
  bulletSpeed: 780,
  bulletRadius: 5,
  bulletDamage: 1,
  invulnerableSeconds: 2,
};

export const LIVES = 3;
export const GRAZE_RADIUS = 52;
export const GRAZE_SCORE = 25;
export const CHAIN_WINDOW = 2.5;
export const MAX_MULTIPLIER = 8;

export const SCORE = {
  drone: 100,
  chaser: 150,
  splitter: 120,
  splitterSmall: 50,
  shooter: 200,
  kamikaze: 150,
  core: 50,
};

// Wave n spawns this many drones plus the listed extras; speed and density
// grow with n so later waves read as a different, denser fight.
export function wavePlan(n) {
  return {
    drones: 5 + n,
    chasers: n >= 2 ? 1 + Math.floor(n / 2) : 0,
    splitters: n >= 3 ? Math.floor(n / 2) : 0,
    shooters: n >= 4 ? Math.floor((n - 2) / 2) : 0,
    kamikazes: n >= 3 ? Math.floor((n - 1) / 2) : 0,
    speed: 1 + (n - 1) * 0.07,
    spawnGap: Math.max(0.3, 0.75 - n * 0.05),
  };
}

/** mulberry32: small deterministic RNG; the same seed always deals the same game. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array with a seeded random function. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
