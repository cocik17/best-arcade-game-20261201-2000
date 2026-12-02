// LUMEN DRIFT — the renderer: one canvas, neon glow, big readable HUD.
// The HUD is the contract: score big at the top centre, hearts in the top
// left corner, wave in the top right, multiplier under the score, and a game
// over screen that shows the final score. Every sprite is a bold flat shape
// with a glow, readable when the frame is shrunk to a contact-sheet cell.

import { HEIGHT, LIVES, WIDTH } from './config.js';
import { KIND_CHASER, KIND_DRONE, KIND_KAMIKAZE, KIND_SHOOTER, KIND_SPLITTER, KIND_SPLITTER_SMALL, KIND_STYLE } from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = "'Arial Black', 'Helvetica Neue', Arial, sans-serif";

/** Create the renderer for `canvas` (a fixed 1280x900 drawing surface). */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawBackground(state) {
    ctx.fillStyle = '#050514';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // Faint grid.
    ctx.strokeStyle = 'rgba(64, 224, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < WIDTH; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
    }
    for (let y = 80; y < HEIGHT; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
    }
    ctx.stroke();
    // Twinkling stars.
    for (const star of state.stars) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(star.twinkle));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#aef4ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // Arena border.
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 66, WIDTH - 12, HEIGHT - 72);
  }

  function drawHearts(lives) {
    for (let i = 0; i < LIVES; i += 1) {
      const x = 44 + i * 44;
      const y = 38;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < lives ? '#ff2a5e' : 'rgba(255, 42, 94, 0.22)';
      glow('#ff2a5e', i < lives ? 14 : 0);
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.bezierCurveTo(-16, -4, -11, -16, 0, -7);
      ctx.bezierCurveTo(11, -16, 16, -4, 0, 10);
      ctx.fill();
      ctx.restore();
    }
    noGlow();
  }

  function drawHud(state) {
    // Score, big, top centre.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    glow('#00f0ff', 18);
    ctx.font = `44px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), WIDTH / 2, 34);
    noGlow();
    // Multiplier under the score.
    if (state.multiplier > 1) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = `26px ${FONT}`;
      ctx.fillText(`x${state.multiplier} CHAIN`, WIDTH / 2, 68);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.font = `20px ${FONT}`;
      ctx.fillText('GRAB CORES TO CHAIN x8', WIDTH / 2, 66);
    }
    drawHearts(state.lives);
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7df9ff';
    glow('#00f0ff', 12);
    ctx.font = `34px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, WIDTH - 30, 36);
    noGlow();
  }

  function drawPlayer(player, time) {
    const blink = player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) return;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    glow('#00f0ff', 22);
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-16, -14);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-16, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    // Engine flame.
    const flame = 10 + Math.sin(time * 30) * 4;
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    noGlow();
  }

  function drawEnemy(enemy) {
    const style = KIND_STYLE[enemy.kind];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const flashing = enemy.kind === KIND_KAMIKAZE && enemy.flashTimer > 0;
    const color = flashing ? '#ffffff' : style.color;
    glow(color, 18);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    switch (enemy.kind) {
      case KIND_DRONE: {
        ctx.rotate(enemy.angle);
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const r = i % 2 === 0 ? enemy.radius : enemy.radius * 0.55;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#050514';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case KIND_CHASER: {
        ctx.rotate(enemy.angle);
        ctx.beginPath();
        ctx.moveTo(enemy.radius + 6, 0);
        ctx.lineTo(-enemy.radius, -enemy.radius * 0.8);
        ctx.lineTo(-enemy.radius * 0.4, 0);
        ctx.lineTo(-enemy.radius, enemy.radius * 0.8);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case KIND_SPLITTER:
      case KIND_SPLITTER_SMALL: {
        ctx.rotate(enemy.angle);
        ctx.fillRect(-enemy.radius, -enemy.radius, enemy.radius * 2, enemy.radius * 2);
        ctx.fillStyle = '#050514';
        ctx.fillRect(-enemy.radius * 0.45, -enemy.radius * 0.45, enemy.radius * 0.9, enemy.radius * 0.9);
        break;
      }
      case KIND_SHOOTER: {
        ctx.rotate(enemy.angle);
        ctx.beginPath();
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          const px = Math.cos(a) * enemy.radius;
          const py = Math.sin(a) * enemy.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case KIND_KAMIKAZE: {
        ctx.rotate(enemy.angle);
        ctx.beginPath();
        ctx.moveTo(enemy.radius + 4, 0);
        ctx.lineTo(-enemy.radius * 0.7, -enemy.radius * 0.9);
        ctx.lineTo(-enemy.radius * 0.2, 0);
        ctx.lineTo(-enemy.radius * 0.7, enemy.radius * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(2, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default:
        break;
    }
    ctx.restore();
    noGlow();
  }

  function drawCores(state, time) {
    for (const core of state.cores) {
      const pulse = 1 + Math.sin(time * 6 + core.x) * 0.15;
      const r = core.radius * pulse;
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.rotate(time * 2);
      glow('#ffd75e', 16);
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.7, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff6c9';
      ctx.fillRect(-r * 0.25, -r * 0.25, r * 0.5, r * 0.5);
      ctx.restore();
    }
    noGlow();
  }

  function drawFloaters(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = `22px ${FONT}`;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawWaveBanner(state) {
    if (state.waveBanner <= 0) return;
    const a = Math.min(1, state.waveBanner);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    glow('#00f0ff', 26);
    ctx.font = `72px ${FONT}`;
    ctx.fillText(state.waveBannerText, WIDTH / 2, HEIGHT / 2 - 60);
    ctx.globalAlpha = 1;
    noGlow();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5, 5, 20, 0.82)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Dark backing so drifting backdrop enemies never sit on the text.
    ctx.fillStyle = 'rgba(5, 5, 20, 0.62)';
    ctx.beginPath();
    ctx.roundRect(WIDTH / 2 - 480, 210, 960, 540, 24);
    ctx.fill();
    glow('#00f0ff', 30);
    ctx.fillStyle = '#00f0ff';
    ctx.font = `96px ${FONT}`;
    ctx.fillText('LUMEN', WIDTH / 2, 300);
    ctx.fillStyle = '#ff2fd6';
    glow('#ff2fd6', 30);
    ctx.fillText('DRIFT', WIDTH / 2, 400);
    noGlow();
    ctx.fillStyle = '#ffffff';
    ctx.font = `30px ${FONT}`;
    ctx.fillText('SHOOT THE DRONES. GRAB THE CORES. CHAIN x8.', WIDTH / 2, 500);
    ctx.fillStyle = '#ffd75e';
    ctx.font = `26px ${FONT}`;
    ctx.fillText('WASD MOVE  •  MOUSE AIM  •  CLICK / SPACE FIRE', WIDTH / 2, 552);
    ctx.fillStyle = '#7df9ff';
    ctx.font = `24px ${FONT}`;
    ctx.fillText('P PAUSE  •  R RESTART  •  M MUTE', WIDTH / 2, 596);
    if (best > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `26px ${FONT}`;
      ctx.fillText(`BEST  ${best}`, WIDTH / 2, 652);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = `28px ${FONT}`;
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('CLICK OR PRESS ENTER TO START', WIDTH / 2, 730);
  }

  function drawPaused() {
    panel(WIDTH / 2 - 300, HEIGHT / 2 - 110, 600, 220);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    glow('#00f0ff', 16);
    ctx.font = `56px ${FONT}`;
    ctx.fillText('PAUSED', WIDTH / 2, HEIGHT / 2 - 40);
    noGlow();
    ctx.fillStyle = '#7df9ff';
    ctx.font = `26px ${FONT}`;
    ctx.fillText('P TO RESUME  •  R TO RESTART', WIDTH / 2, HEIGHT / 2 + 40);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 0, 8, 0.55)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    panel(WIDTH / 2 - 360, 210, 720, 480);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff2a5e';
    glow('#ff2a5e', 24);
    ctx.font = `76px ${FONT}`;
    ctx.fillText('GAME OVER', WIDTH / 2, 300);
    noGlow();
    ctx.fillStyle = '#ffd75e';
    ctx.font = `30px ${FONT}`;
    ctx.fillText(state.deathCause || 'SHIP DESTROYED', WIDTH / 2, 380);
    ctx.fillStyle = '#ffffff';
    ctx.font = `34px ${FONT}`;
    ctx.fillText('FINAL SCORE', WIDTH / 2, 452);
    glow('#00f0ff', 20);
    ctx.font = `64px ${FONT}`;
    ctx.fillText(String(state.score), WIDTH / 2, 516);
    noGlow();
    ctx.fillStyle = '#7df9ff';
    ctx.font = `28px ${FONT}`;
    ctx.fillText(`BEST  ${best}    •    WAVE ${state.wave}    •    KILLS ${state.kills}`, WIDTH / 2, 586);
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `28px ${FONT}`;
      ctx.fillText('PRESS R TO RESTART', WIDTH / 2, 646);
    }
  }

  /** Paint one frame: `state` from the world, `screen` one of the SCREEN_* names. */
  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      for (const enemy of state.enemies) drawEnemy(enemy);
      drawTitle(state, best);
      ctx.restore();
      return;
    }
    drawHud(state);
    // Player bullets.
    for (const bullet of state.bullets) {
      glow('#7df9ff', 14);
      ctx.fillStyle = '#bffaff';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    noGlow();
    // Enemy orbs.
    for (const orb of state.orbs) {
      glow('#b44dff', 18);
      ctx.fillStyle = '#d9a0ff';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    noGlow();
    drawCores(state, state.time);
    for (const enemy of state.enemies) drawEnemy(enemy);
    if (!state.over) drawPlayer(state.player, state.time);
    // Particles.
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawFloaters(state);
    drawWaveBanner(state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 42, 42, ${Math.min(0.45, state.flash)})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw };
}
