// LUMEN DRIFT — the things that fly: enemies, bullets, cores and particles.
// Each enemy kind is one factory plus one movement rule, so a silhouette and
// a colour always mean the same behaviour. Nothing here knows about score,
// waves or the HUD; the world owns those.

export const KIND_DRONE = 'drone';
export const KIND_CHASER = 'chaser';
export const KIND_SPLITTER = 'splitter';
export const KIND_SPLITTER_SMALL = 'splitter-small';
export const KIND_SHOOTER = 'shooter';
export const KIND_KAMIKAZE = 'kamikaze';

/** Colour and size each kind is drawn with, in one place for render.js. */
export const KIND_STYLE = {
  [KIND_DRONE]: { color: '#ff2fd6', radius: 20, hp: 1 },
  [KIND_CHASER]: { color: '#ff7a1a', radius: 18, hp: 2 },
  [KIND_SPLITTER]: { color: '#ffe600', radius: 26, hp: 2 },
  [KIND_SPLITTER_SMALL]: { color: '#ffe600', radius: 12, hp: 1 },
  [KIND_SHOOTER]: { color: '#b44dff', radius: 22, hp: 3 },
  [KIND_KAMIKAZE]: { color: '#ff2a2a', radius: 16, hp: 1 },
};

import { HEIGHT, WIDTH, range } from './config.js';

/** Spawn one enemy of `kind` just inside a random arena edge. */
export function spawnEnemy(random, kind, speedScale, wave) {
  const style = KIND_STYLE[kind];
  const edge = Math.floor(random() * 4);
  let x;
  let y;
  if (edge === 0) { x = range(random, 60, WIDTH - 60); y = 70; }
  else if (edge === 1) { x = range(random, 60, WIDTH - 60); y = HEIGHT - 70; }
  else if (edge === 2) { x = 60; y = range(random, 90, HEIGHT - 90); }
  else { x = WIDTH - 60; y = range(random, 90, HEIGHT - 90); }
  const angle = random() * Math.PI * 2;
  return {
    kind,
    x,
    y,
    vx: Math.cos(angle) * 40,
    vy: Math.sin(angle) * 40,
    radius: style.radius,
    hp: style.hp,
    speed: range(random, 90, 150) * speedScale * (1 + wave * 0.02),
    angle,
    spin: range(random, -2.4, 2.4),
    fireTimer: range(random, 1.2, 2.4),
    flashTimer: 0,
    grazed: false,
    dead: false,
    t: 0,
  };
}

/** A small splitter born when a big one dies, bursting away from `from`. */
export function spawnSplitterSmall(random, from, speedScale) {
  const angle = random() * Math.PI * 2;
  return {
    kind: KIND_SPLITTER_SMALL,
    x: from.x,
    y: from.y,
    vx: Math.cos(angle) * 170,
    vy: Math.sin(angle) * 170,
    radius: KIND_STYLE[KIND_SPLITTER_SMALL].radius,
    hp: 1,
    speed: 200 * speedScale,
    angle,
    spin: range(random, -4, 4),
    fireTimer: 0,
    flashTimer: 0,
    grazed: false,
    dead: false,
    t: 0,
  };
}

/**
 * Move one enemy for `dt` seconds. The player position steers chasers and
 * kamikazes; shooters get their fire timer counted down. Returns 'shoot'
 * when a shooter should fire an orb this step.
 */
export function moveEnemy(enemy, dt, player, random) {
  enemy.t += dt;
  if (enemy.flashTimer > 0) enemy.flashTimer -= dt;
  switch (enemy.kind) {
    case KIND_DRONE: {
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.angle += enemy.spin * dt;
      if (enemy.x < 40 || enemy.x > WIDTH - 40) enemy.vx *= -1;
      if (enemy.y < 80 || enemy.y > HEIGHT - 40) enemy.vy *= -1;
      break;
    }
    case KIND_CHASER:
    case KIND_SPLITTER_SMALL: {
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const len = Math.hypot(dx, dy) || 1;
      enemy.vx += (dx / len) * enemy.speed * 2.2 * dt;
      enemy.vy += (dy / len) * enemy.speed * 2.2 * dt;
      const vlen = Math.hypot(enemy.vx, enemy.vy) || 1;
      const cap = enemy.speed;
      enemy.vx = (enemy.vx / vlen) * Math.min(vlen, cap);
      enemy.vy = (enemy.vy / vlen) * Math.min(vlen, cap);
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      break;
    }
    case KIND_SPLITTER: {
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.angle += enemy.spin * dt;
      if (enemy.x < 40 || enemy.x > WIDTH - 40) enemy.vx *= -1;
      if (enemy.y < 80 || enemy.y > HEIGHT - 40) enemy.vy *= -1;
      break;
    }
    case KIND_SHOOTER: {
      // Drift slowly toward mid-range, then hold and fire.
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 340) {
        enemy.x += (dx / dist) * enemy.speed * 0.5 * dt;
        enemy.y += (dy / dist) * enemy.speed * 0.5 * dt;
      }
      enemy.angle += dt * 1.5;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = range(random, 1.6, 2.4);
        return 'shoot';
      }
      break;
    }
    case KIND_KAMIKAZE: {
      // Lock on, flash white, then charge at full speed.
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const len = Math.hypot(dx, dy) || 1;
      if (enemy.t < 0.8) {
        enemy.angle = Math.atan2(dy, dx);
        enemy.flashTimer = 0.12;
      } else {
        enemy.vx = (dx / len) * enemy.speed * 2.6;
        enemy.vy = (dy / len) * enemy.speed * 2.6;
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      }
      break;
    }
    default:
      break;
  }
  enemy.x = Math.max(20, Math.min(WIDTH - 20, enemy.x));
  enemy.y = Math.max(60, Math.min(HEIGHT - 20, enemy.y));
  return null;
}

/** One enemy orb: slow, purple, and the only thing that can kill at range. */
export function spawnOrb(from, player) {
  const dx = player.x - from.x;
  const dy = player.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: from.x,
    y: from.y,
    vx: (dx / len) * 150,
    vy: (dy / len) * 150,
    radius: 9,
    grazed: false,
    dead: false,
  };
}

/** One gold core: drifts, magnetises toward the player when close, expires. */
export function spawnCore(random, x, y) {
  const angle = random() * Math.PI * 2;
  return {
    x,
    y,
    vx: Math.cos(angle) * 60,
    vy: Math.sin(angle) * 60,
    radius: 10,
    life: 9,
    dead: false,
  };
}

/** One spark of an explosion or a pickup burst. */
export function spawnParticle(random, x, y, color, speed) {
  const angle = random() * Math.PI * 2;
  const v = range(random, speed * 0.3, speed);
  return {
    x,
    y,
    vx: Math.cos(angle) * v,
    vy: Math.sin(angle) * v,
    radius: range(random, 2, 5),
    color,
    life: range(random, 0.3, 0.7),
    maxLife: 0.7,
    dead: false,
  };
}
