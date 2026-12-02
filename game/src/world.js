// LUMEN DRIFT — the world: one game state and the rules that move it.
// Waves, spawning, collisions, the core chain multiplier, graze bonuses,
// lives and death causes all live here. The renderer only paints this state
// and the input only steers the player; this file decides what happens.

import { CHAIN_WINDOW, GRAZE_RADIUS, GRAZE_SCORE, HEIGHT, LIVES, MAX_MULTIPLIER, PLAYER, SCORE, WIDTH, wavePlan } from './config.js';
import { KIND_CHASER, KIND_DRONE, KIND_KAMIKAZE, KIND_SHOOTER, KIND_SPLITTER, KIND_SPLITTER_SMALL, moveEnemy, spawnCore, spawnEnemy, spawnOrb, spawnParticle, spawnSplitterSmall } from './entities.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;

const DEATH_CAUSE = {
  [KIND_DRONE]: 'HIT BY DRONE',
  [KIND_CHASER]: 'HIT BY CHASER',
  [KIND_SPLITTER]: 'HIT BY SPLITTER',
  [KIND_SPLITTER_SMALL]: 'HIT BY SPLITTER',
  [KIND_SHOOTER]: 'HIT BY SHOOTER',
  [KIND_KAMIKAZE]: 'RAMMED BY KAMIKAZE',
};

function freshPlayer() {
  return {
    x: WIDTH / 2,
    y: HEIGHT / 2 + 80,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    angle: -Math.PI / 2,
    fireTimer: 0,
    invulnerable: 0,
  };
}

/** A fresh world: title-ready, nothing spawned, wave 1 queued. */
export function createWorld(random) {
  const state = {
    player: freshPlayer(),
    bullets: [],
    orbs: [],
    enemies: [],
    cores: [],
    particles: [],
    floaters: [],
    stars: [],
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    chain: 0,
    chainTimer: 0,
    multiplier: 1,
    kills: 0,
    grazeCount: 0,
    shake: 0,
    hitstop: 0,
    flash: 0,
    deathCause: '',
    waveBanner: 0,
    waveBannerText: '',
    spawnQueue: [],
    spawnTimer: 0,
    time: 0,
    over: false,
  };
  for (let i = 0; i < 90; i += 1) {
    state.stars.push({
      x: random() * WIDTH,
      y: random() * HEIGHT,
      size: 1 + random() * 2,
      twinkle: random() * Math.PI * 2,
    });
  }

  function queueWave(n) {
    const plan = wavePlan(n);
    const queue = [];
    for (let i = 0; i < plan.drones; i += 1) queue.push(KIND_DRONE);
    for (let i = 0; i < plan.chasers; i += 1) queue.push(KIND_CHASER);
    for (let i = 0; i < plan.splitters; i += 1) queue.push(KIND_SPLITTER);
    for (let i = 0; i < plan.shooters; i += 1) queue.push(KIND_SHOOTER);
    for (let i = 0; i < plan.kamikazes; i += 1) queue.push(KIND_KAMIKAZE);
    // Shuffle so the wave never arrives in kind order.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    state.spawnQueue = queue;
    state.spawnTimer = 0.4;
    state.waveBanner = 2.2;
    state.waveBannerText = `WAVE ${n}`;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) state.particles.push(spawnParticle(random, x, y, color, speed));
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1 });
  }

  function award(base, x, y, label) {
    const points = base * state.multiplier;
    state.score += points;
    if (label) addFloater(x, y, `+${points}`, '#ffffff');
    return points;
  }

  function killEnemy(enemy, events) {
    enemy.dead = true;
    state.kills += 1;
    const color = enemy.kind === KIND_KAMIKAZE ? '#ff2a2a' : '#ffd75e';
    burst(enemy.x, enemy.y, color, 18, 260);
    burst(enemy.x, enemy.y, '#ffffff', 6, 160);
    if (enemy.kind === KIND_SPLITTER) {
      state.enemies.push(spawnSplitterSmall(random, enemy, 1));
      state.enemies.push(spawnSplitterSmall(random, enemy, 1));
    }
    const base = SCORE[enemy.kind] ?? 100;
    award(base, enemy.x, enemy.y, true);
    const cores = enemy.kind === KIND_SHOOTER ? 2 : 1;
    for (let i = 0; i < cores; i += 1) {
      state.cores.push(spawnCore(random, enemy.x + (random() - 0.5) * 30, enemy.y + (random() - 0.5) * 30));
    }
    return events;
  }

  function hitPlayer(cause, events) {
    if (state.player.invulnerable > 0 || state.over) return events;
    state.lives -= 1;
    state.deathCause = cause;
    state.chain = 0;
    state.multiplier = 1;
    state.chainTimer = 0;
    state.shake = 14;
    state.hitstop = 0.09;
    state.flash = 0.35;
    burst(state.player.x, state.player.y, '#00f0ff', 26, 340);
    burst(state.player.x, state.player.y, '#ff2a2a', 14, 220);
    state.player.invulnerable = PLAYER.invulnerableSeconds;
    state.player.x = WIDTH / 2;
    state.player.y = HEIGHT / 2 + 80;
    state.player.vx = 0;
    state.player.vy = 0;
    state.orbs.length = 0;
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function reset() {
    state.player = freshPlayer();
    state.bullets.length = 0;
    state.orbs.length = 0;
    state.enemies.length = 0;
    state.cores.length = 0;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.chain = 0;
    state.chainTimer = 0;
    state.multiplier = 1;
    state.kills = 0;
    state.grazeCount = 0;
    state.shake = 0;
    state.hitstop = 0;
    state.flash = 0;
    state.deathCause = '';
    state.time = 0;
    state.over = false;
    queueWave(1);
  }

  /**
   * Advance the world `dt` seconds. `move` is a normalised vector, `aim` a
   * canvas point, `firing` whether the trigger is held. Returns a bitmask of
   * EVENT_HIT / EVENT_OVER / EVENT_WAVE for sounds and screen changes.
   */
  function step(dt, move, aim, firing) {
    let events = EVENT_NONE;
    state.time += dt;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return events;
    }
    const player = state.player;
    if (state.flash > 0) state.flash -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.waveBanner > 0) state.waveBanner -= dt;

    // Chain multiplier: each core collected inside the window raises it.
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) {
        state.chain = 0;
        state.multiplier = 1;
      }
    }

    // Player movement: accelerate toward the held direction, clamp to arena.
    player.vx += move.x * PLAYER.accel * dt;
    player.vy += move.y * PLAYER.accel * dt;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.speed) {
      player.vx = (player.vx / speed) * PLAYER.speed;
      player.vy = (player.vy / speed) * PLAYER.speed;
    }
    if (move.x === 0 && move.y === 0) {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
    }
    player.x = Math.max(24, Math.min(WIDTH - 24, player.x + player.vx * dt));
    player.y = Math.max(84, Math.min(HEIGHT - 24, player.y + player.vy * dt));
    player.angle = Math.atan2(aim.y - player.y, aim.x - player.x);
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // Firing: a steady stream toward the aim point.
    player.fireTimer -= dt;
    if (firing && player.fireTimer <= 0 && !state.over) {
      player.fireTimer = PLAYER.fireInterval;
      const spread = (random() - 0.5) * 0.05;
      const a = player.angle + spread;
      state.bullets.push({
        x: player.x + Math.cos(a) * 24,
        y: player.y + Math.sin(a) * 24,
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
        dead: false,
      });
    }

    // Wave spawning: one enemy at a time from the queue (two at a time from
    // wave 4, so later waves read as a swarm, not a trickle).
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const plan = wavePlan(state.wave);
        const batch = state.wave >= 4 ? 2 : 1;
        for (let i = 0; i < batch && state.spawnQueue.length > 0; i += 1) {
          const kind = state.spawnQueue.shift();
          state.enemies.push(spawnEnemy(random, kind, plan.speed, state.wave));
        }
        state.spawnTimer = plan.spawnGap;
      }
    } else if (state.enemies.length === 0 && !state.over) {
      state.wave += 1;
      queueWave(state.wave);
      events |= EVENT_WAVE;
    }

    // Enemies move; shooters fire orbs.
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      if (moveEnemy(enemy, dt, player, random) === 'shoot') {
        state.orbs.push(spawnOrb(enemy, player));
      }
    }

    // Bullets fly and hit enemies.
    for (const bullet of state.bullets) {
      if (bullet.dead) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.x < 0 || bullet.x > WIDTH || bullet.y < 0 || bullet.y > HEIGHT) {
        bullet.dead = true;
        continue;
      }
      for (const enemy of state.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.x - bullet.x;
        const dy = enemy.y - bullet.y;
        if (dx * dx + dy * dy < (enemy.radius + bullet.radius) ** 2) {
          bullet.dead = true;
          enemy.hp -= PLAYER.bulletDamage;
          burst(bullet.x, bullet.y, '#ffffff', 3, 120);
          if (enemy.hp <= 0) killEnemy(enemy, events);
          break;
        }
      }
    }

    // Orbs drift; a close pass that does not hit is a graze bonus.
    for (const orb of state.orbs) {
      if (orb.dead) continue;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.x < -20 || orb.x > WIDTH + 20 || orb.y < -20 || orb.y > HEIGHT + 20) {
        orb.dead = true;
        continue;
      }
      const dx = player.x - orb.x;
      const dy = player.y - orb.y;
      const dist = Math.hypot(dx, dy);
      if (!orb.grazed && dist < GRAZE_RADIUS && dist > player.radius + orb.radius) {
        orb.grazed = true;
        state.grazeCount += 1;
        state.score += GRAZE_SCORE;
        addFloater(player.x, player.y - 30, `GRAZE +${GRAZE_SCORE}`, '#7df9ff');
      }
      if (dist < player.radius + orb.radius && player.invulnerable <= 0) {
        orb.dead = true;
        events = hitPlayer('CAUGHT BY ORB', events);
      }
    }

    // Enemies collide with the player; a near miss is a graze bonus.
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (!enemy.grazed && dist < GRAZE_RADIUS && dist > player.radius + enemy.radius) {
        enemy.grazed = true;
        state.grazeCount += 1;
        state.score += GRAZE_SCORE;
        addFloater(player.x, player.y - 30, `GRAZE +${GRAZE_SCORE}`, '#7df9ff');
      }
      if (dist < player.radius + enemy.radius && player.invulnerable <= 0) {
        if (enemy.kind === KIND_KAMIKAZE) enemy.dead = true;
        events = hitPlayer(DEATH_CAUSE[enemy.kind] ?? 'HIT BY DRONE', events);
        if (state.over) break;
      }
    }

    // Cores drift, magnetise, expire, and chain the multiplier when eaten.
    for (const core of state.cores) {
      if (core.dead) continue;
      core.life -= dt;
      if (core.life <= 0) {
        core.dead = true;
        continue;
      }
      const dx = player.x - core.x;
      const dy = player.y - core.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 150) {
        core.vx += (dx / dist) * 900 * dt;
        core.vy += (dy / dist) * 900 * dt;
      }
      core.x += core.vx * dt;
      core.y += core.vy * dt;
      core.vx *= Math.max(0, 1 - 2 * dt);
      core.vy *= Math.max(0, 1 - 2 * dt);
      if (dist < player.radius + core.radius + 6) {
        core.dead = true;
        state.chain += 1;
        state.chainTimer = CHAIN_WINDOW;
        state.multiplier = Math.min(MAX_MULTIPLIER, state.chain);
        state.score += SCORE.core * state.multiplier;
        burst(core.x, core.y, '#ffd75e', 8, 180);
        addFloater(core.x, core.y - 14, `+${SCORE.core * state.multiplier}`, '#ffd75e');
      }
    }

    // Particles and floating score text fade out.
    for (const p of state.particles) {
      p.life -= dt;
      if (p.life <= 0) p.dead = true;
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.max(0, 1 - 3 * dt);
        p.vy *= Math.max(0, 1 - 3 * dt);
      }
    }
    for (const f of state.floaters) {
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) f.dead = true;
    }
    for (const star of state.stars) star.twinkle += dt * 2;

    state.bullets = state.bullets.filter((b) => !b.dead);
    state.orbs = state.orbs.filter((o) => !o.dead);
    state.enemies = state.enemies.filter((e) => !e.dead);
    state.cores = state.cores.filter((c) => !c.dead);
    state.particles = state.particles.filter((p) => !p.dead);
    state.floaters = state.floaters.filter((f) => f.life > 0);
    return events;
  }

  return { state, reset, step, queueWave, random };
}
