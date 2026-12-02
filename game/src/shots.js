// LUMEN DRIFT — the screenshot scenes behind ?shot=cover|swarm|over|title.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (aim at the nearest enemy,
// move toward the nearest core, keep clear of enemies and orbs), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. The cover pilot plays well; the game-over pilot aims but
// never dodges, so it is caught out as a hurried player is.

import { HEIGHT, STEP, WIDTH, range, wavePlan } from './config.js';
import { EVENT_OVER } from './world.js';
import { KIND_CHASER, KIND_DRONE, KIND_KAMIKAZE, KIND_SHOOTER, KIND_SPLITTER, spawnCore, spawnEnemy } from './entities.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 24;
const SWARM_SECONDS = 55;
const OVER_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Danger score of standing at (x, y): enemies and orbs nearby count most. */
function dangerAt(state, x, y) {
  let danger = 0;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - x, enemy.y - y);
    if (d < 110) danger += (110 - d) / 10;
  }
  for (const orb of state.orbs) {
    const d = Math.hypot(orb.x - x, orb.y - y);
    if (d < 90) danger += (90 - d) / 8;
  }
  return danger;
}

/**
 * Steer the ship for one step. `dodge` true means keep clear of threats;
 * false means chase cores and ignore danger (the game-over pilot).
 */
function autopilot(state, dodge) {
  const player = state.player;
  // Aim at the nearest enemy; without one, aim ahead.
  let target = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      target = enemy;
    }
  }
  const aim = target
    ? { x: target.x, y: target.y }
    : { x: player.x + Math.cos(player.angle) * 200, y: player.y + Math.sin(player.angle) * 200 };

  // Move: toward the nearest core, else toward the centre; a dodging pilot
  // samples nearby spots and takes the safest one in that direction.
  let goal = { x: WIDTH / 2, y: HEIGHT / 2 };
  let coreDist = Infinity;
  for (const core of state.cores) {
    const d = Math.hypot(core.x - player.x, core.y - player.y);
    if (d < coreDist) {
      coreDist = d;
      goal = core;
    }
  }
  let move = { x: 0, y: 0 };
  if (dodge) {
    const candidates = [];
    for (let a = 0; a < 8; a += 1) {
      const angle = (a / 8) * Math.PI * 2;
      candidates.push({ x: Math.cos(angle), y: Math.sin(angle) });
    }
    candidates.push({ x: 0, y: 0 });
    let bestScore = -Infinity;
    for (const c of candidates) {
      const px = player.x + c.x * 90;
      const py = player.y + c.y * 90;
      const toward = (goal.x - player.x) * c.x + (goal.y - player.y) * c.y;
      const score = toward / 200 - dangerAt(state, px, py) * 30;
      if (score > bestScore) {
        bestScore = score;
        move = c;
      }
    }
  } else {
    const dx = goal.x - player.x;
    const dy = goal.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    move = { x: dx / len, y: dy / len };
  }
  return { move, aim, firing: true };
}

/** Play the world forward `seconds` with the autopilot; stop on game over. */
function playForward(world, seconds, dodge) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const pilot = autopilot(world.state, dodge);
    const events = world.step(STEP, pilot.move, pilot.aim, pilot.firing);
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/**
 * Fill the frame out: top the live enemies up to `enemyTarget` with a mixed
 * wave-appropriate set, and scatter `coreTarget` gold cores mid-arena, then
 * let everything drift for half a second so the frame reads as a busy
 * mid-action moment, not a lull between kills.
 */
function busyFrame(world, enemyTarget, coreTarget) {
  const state = world.state;
  const plan = wavePlan(state.wave);
  const kinds = [KIND_DRONE, KIND_DRONE, KIND_CHASER, KIND_SPLITTER, KIND_SHOOTER, KIND_KAMIKAZE];
  while (state.enemies.length < enemyTarget) {
    const enemy = spawnEnemy(world.random, kinds[Math.floor(world.random() * kinds.length)], plan.speed, state.wave);
    // Keep the staged enemies out of the HUD band so the score stays clean.
    if (enemy.y < 140) enemy.y = range(world.random, 160, 320);
    state.enemies.push(enemy);
  }
  for (let i = 0; i < coreTarget; i += 1) {
    state.cores.push(spawnCore(world.random, range(world.random, 200, WIDTH - 200), range(world.random, 200, HEIGHT - 200)));
  }
  state.player.invulnerable = 2;
  for (let i = 0; i < 0.5 / STEP; i += 1) {
    world.step(STEP, { x: 0, y: 0 }, { x: state.player.x + 200, y: state.player.y }, false);
  }
}

/**
 * Set `world` to the named scene (cover, swarm, over or title) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    // Title over a quiet drifting backdrop: a few enemies, no combat.
    const plan = wavePlan(1);
    const kinds = [KIND_DRONE, KIND_DRONE, KIND_CHASER, KIND_SPLITTER, KIND_DRONE, KIND_SHOOTER];
    for (const kind of kinds) {
      world.state.enemies.push(spawnEnemy(world.random, kind, plan.speed, 1));
    }
    for (let i = 0; i < 5 / STEP; i += 1) {
      const pilot = autopilot(world.state, true);
      world.step(STEP, pilot.move, pilot.aim, false);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'over') {
    playForward(world, OVER_LIMIT_SECONDS, false);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'swarm') {
    playForward(world, SWARM_SECONDS, true);
    if (!world.state.over) busyFrame(world, 14, 4);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  playForward(world, COVER_SECONDS, true);
  if (!world.state.over) busyFrame(world, 10, 4);
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
