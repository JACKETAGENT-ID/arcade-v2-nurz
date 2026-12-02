// Ember Ascent — everything the player sees.
// One job: draw one frame of the world on the canvas, including the HUD
// (score top-centre, lives top-left, wave top-right) and the title and
// game-over screens. It never changes the world, only reads it.
import { FIELD, PALETTE, PLAYER, WORLD } from './config.js';
import { KIND_DEBRIS, KIND_GOLDEN, KIND_ORB, KIND_UPDRAFT, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFlame(ctx, x, y, size, body, core, flicker) {
  const wobble = Math.sin(flicker * 6 + x) * size * 0.06;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x + wobble, y - size);
  ctx.bezierCurveTo(x + size * 0.85, y - size * 0.35, x + size * 0.7, y + size * 0.55, x, y + size * 0.6);
  ctx.bezierCurveTo(x - size * 0.7, y + size * 0.55, x - size * 0.85, y - size * 0.35, x + wobble, y - size);
  ctx.fill();
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.45);
  ctx.bezierCurveTo(x + size * 0.42, y - size * 0.1, x + size * 0.34, y + size * 0.4, x, y + size * 0.42);
  ctx.bezierCurveTo(x - size * 0.34, y + size * 0.4, x - size * 0.42, y - size * 0.1, x, y - size * 0.45);
  ctx.fill();
}

function drawTower(ctx, state) {
  const { width, height } = state;
  const shaft = state.shaft;
  // Sky: a hot gradient with far tower silhouettes.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 5; i += 1) {
    const bx = (i * 263) % width;
    const bw = 46 + ((i * 97) % 40);
    ctx.fillRect(bx, height * 0.42 + (i % 2) * 50, bw, height);
  }
  // Warm glow rising from the furnace below: the shaft is never pitch black.
  const glow = ctx.createRadialGradient(width / 2, height * 0.85, 60, width / 2, height * 0.85, height * 0.9);
  glow.addColorStop(0, 'rgba(255,110,20,0.20)');
  glow.addColorStop(1, 'rgba(255,110,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(shaft.left, 0, shaft.width, height);
  // Brick walls left and right of the shaft.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : shaft.right;
    const w = side === 0 ? shaft.left : width - shaft.right;
    ctx.fillStyle = PALETTE.towerBrick;
    ctx.fillRect(x0, 0, w, height);
    ctx.fillStyle = PALETTE.towerBrickDark;
    const brickH = 34;
    const brickW = Math.max(46, w / 2);
    const rowOffset = Math.floor(-state.cameraY / brickH) % 2;
    for (let row = -1; row < height / brickH + 1; row += 1) {
      const y = row * brickH + ((-state.cameraY % brickH) + brickH) % brickH;
      for (let col = 0; col < 2; col += 1) {
        const stagger = (row + rowOffset) % 2 === 0 ? 0 : -brickW / 2;
        const bx = x0 + col * brickW + stagger;
        ctx.fillRect(bx + 2, y + 2, brickW - 4, brickH - 4);
      }
    }
    // Glowing inner edge: the wall is hot to the touch.
    const innerX = side === 0 ? shaft.left : shaft.right;
    const edge = side === 0
      ? ctx.createLinearGradient(innerX - 14, 0, innerX, 0)
      : ctx.createLinearGradient(innerX + 14, 0, innerX, 0);
    edge.addColorStop(0, 'rgba(255,122,26,0)');
    edge.addColorStop(1, 'rgba(255,122,26,0.55)');
    ctx.fillStyle = edge;
    ctx.fillRect(side === 0 ? innerX - 14 : innerX, 0, 14, height);
    ctx.fillStyle = PALETTE.wallEdge;
    ctx.fillRect(side === 0 ? shaft.left - 3 : shaft.right, 0, 3, height);
  }
  // Height ruler on the right wall: a tick every wave, counting up from the
  // start line (world y 0) — never below it, so no W0 or negative labels.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const wavePx = WORLD.waveHeight;
  for (let wy = 0; wy < state.cameraY + height; wy += wavePx) {
    const sy = wy - state.cameraY;
    if (sy < FIELD.hudHeight || sy > height) continue;
    ctx.fillRect(state.shaft.right + 6, sy, 10, 2);
    ctx.fillText(`W${1 + Math.floor(wy / wavePx)}`, state.shaft.right + 20, sy + 4);
  }
}

function drawUpdraft(ctx, item, state) {
  const sy = item.y - state.cameraY;
  ctx.fillStyle = PALETTE.updraft;
  ctx.fillRect(item.x - item.size / 2, sy, item.size, item.height);
  ctx.strokeStyle = 'rgba(255,190,80,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.lineDashOffset = -state.time * 60;
  ctx.strokeRect(item.x - item.size / 2, sy, item.size, item.height);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,220,140,0.85)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UPDRAFT', item.x, sy + 18);
}

function drawDebris(ctx, item, state) {
  const sy = item.y - state.cameraY;
  ctx.save();
  ctx.translate(item.x, sy);
  ctx.rotate(item.angle);
  ctx.fillStyle = PALETTE.debris;
  ctx.strokeStyle = PALETTE.debrisEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const s = item.size;
  ctx.moveTo(-s * 0.7, -s * 0.4);
  ctx.lineTo(-s * 0.1, -s * 0.75);
  ctx.lineTo(s * 0.65, -s * 0.45);
  ctx.lineTo(s * 0.8, s * 0.25);
  ctx.lineTo(s * 0.3, s * 0.7);
  ctx.lineTo(-s * 0.5, s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // A hot crack: this rock is falling from a burning floor.
  ctx.strokeStyle = PALETTE.mortarGlow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.2);
  ctx.lineTo(0, s * 0.1);
  ctx.lineTo(s * 0.3, -s * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawOrb(ctx, item, state) {
  const bob = Math.sin(state.time * 2.4 + item.bobPhase) * 5;
  const sy = item.y + bob - state.cameraY;
  const golden = item.kind === KIND_GOLDEN;
  const glow = ctx.createRadialGradient(item.x, sy, 2, item.x, sy, item.size * 2.4);
  glow.addColorStop(0, golden ? 'rgba(255,228,94,0.75)' : 'rgba(255,179,71,0.7)');
  glow.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(item.x, sy, item.size * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = golden ? PALETTE.goldenOrb : PALETTE.orb;
  ctx.beginPath();
  ctx.arc(item.x, sy, item.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.orbCore;
  ctx.beginPath();
  ctx.arc(item.x, sy, item.size * 0.45, 0, Math.PI * 2);
  ctx.fill();
  if (golden) {
    ctx.strokeStyle = '#fff8c9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(item.x, sy, item.size + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlayer(ctx, state) {
  const player = state.player;
  const sy = player.y - state.cameraY;
  const blink = state.time < player.invulnerableUntil && Math.floor(state.time * 12) % 2 === 0;
  if (blink) return; // invulnerability flicker
  const flicker = state.time;
  ctx.save();
  ctx.translate(player.x, sy);
  // Burst flame underneath while bursting.
  drawFlame(ctx, 0, 6, 20, PALETTE.playerBody, PALETTE.playerCore, flicker);
  // Eyes: two dark dots that look where the climber steers.
  ctx.fillStyle = PALETTE.playerEye;
  ctx.beginPath();
  ctx.arc(-6, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(6, -4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Burst meter: a small ember bar under the climber.
  const meterW = 44;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, player.x - meterW / 2, sy + 28, meterW, 6, 3);
  ctx.fill();
  ctx.fillStyle = player.burstMeter > 0.25 ? '#ffb347' : '#ff3b1f';
  roundRect(ctx, player.x - meterW / 2, sy + 28, meterW * player.burstMeter, 6, 3);
  ctx.fill();
}

function drawHud(ctx, state) {
  const { width } = state;
  ctx.fillStyle = 'rgba(12,5,2,0.72)';
  ctx.fillRect(0, 0, width, FIELD.hudHeight);
  ctx.fillStyle = PALETTE.mortarGlow;
  ctx.fillRect(0, FIELD.hudHeight - 2, width, 2);

  // Lives, top-left: flame icons, one per life, dimmed when spent.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('LIVES', 18, 20);
  for (let i = 0; i < WORLD.lives; i += 1) {
    const alive = i < state.lives;
    drawFlame(ctx, 30 + i * 30, 46, alive ? 11 : 9, alive ? PALETTE.playerBody : '#5a3a28', alive ? PALETTE.playerCore : '#7a5a40', state.time + i);
  }

  // Score, top-centre, big and unmissable.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SCORE', width / 2, 20);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(Math.floor(state.score).toLocaleString('en-US'), width / 2, 48);

  // Chain multiplier, right under the score when it is alive.
  if (state.chain > 1) {
    ctx.fillStyle = state.chain >= 5 ? '#ffe45e' : '#ffb347';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`CHAIN x${state.chain}  ·  ${Math.ceil(state.chainTimer)}s`, width / 2, 68);
  }

  // Wave, top-right, with height climbed.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('WAVE', width - 18, 20);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(state.wave), width - 18, 48);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(state.climbed)}m climbed`, width - 18, 68);

  // Best score, small, bottom-left of the HUD bar's shadow.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  if (state.best > 0) ctx.fillText(`BEST ${Math.floor(state.best)}`, 18, 68);
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  for (const floater of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, floater.life));
    ctx.fillStyle = floater.kind === 'bad' ? PALETTE.danger : floater.kind === 'gold' ? PALETTE.goldenOrb : '#9dff8a';
    ctx.fillText(floater.text, floater.x, floater.y - state.cameraY);
  }
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, state) {
  if (state.time > state.messageUntil || state.message === '') return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 5;
  const y = FIELD.hudHeight + 34;
  ctx.strokeText(state.message, state.width / 2, y);
  ctx.fillText(state.message, state.width / 2, y);
}

function drawEmbers(ctx, state) {
  for (const ember of state.embers) {
    const x = ember.x + Math.sin(ember.sway) * 8;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(ember.sway * 2);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x, ember.y, ember.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,4,2,0.62)';
  ctx.fillRect(0, 0, state.width, state.height);
  const cx = state.width / 2;
  drawFlame(ctx, cx, 190, 64, PALETTE.playerBody, PALETTE.playerCore, state.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER ASCENT', cx, 300);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Climb the burning tower. Grab embers. Never touch the walls.', cx, 338);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('← → or mouse to steer   ·   SPACE / CLICK to burst upward', cx, 400);
  ctx.fillText('Ride UPDRAFTS  ·  Chain orbs without touching a wall for x8', cx, 432);
  ctx.fillText('Falling debris costs a life  ·  3 lives  ·  Every 800m a new wave', cx, 464);
  ctx.fillStyle = '#ff9a3c';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO CLIMB', cx, 540);
  if (state.best > 0) {
    ctx.fillStyle = '#c98a4b';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`BEST SCORE ${Math.floor(state.best)}`, cx, 580);
  }
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,4,2,0.72)';
  ctx.fillRect(0, 0, state.width, state.height);
  const cx = state.width / 2;
  const cy = state.height / 2;
  ctx.fillStyle = 'rgba(26,10,5,0.92)';
  roundRect(ctx, cx - 300, cy - 190, 600, 380, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.mortarGlow;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 300, cy - 190, 600, 380, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a2a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GAME OVER', cx, cy - 118);
  ctx.fillStyle = '#c98a4b';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('THE TOWER CLAIMS ANOTHER CLIMBER', cx, cy - 84);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', cx, cy - 40);
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23c';
  ctx.fillText(Math.floor(state.score).toLocaleString('en-US'), cx, cy + 24);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`WAVE ${state.wave}  ·  ${Math.floor(state.climbed)}m climbed  ·  ${state.orbsGrabbed} orbs  ·  ${state.goldenGrabbed} golden`, cx, cy + 66);
  ctx.fillStyle = state.score >= state.best && state.score > 0 ? '#9dff8a' : '#c98a4b';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(state.score >= state.best && state.score > 0 ? '★ NEW BEST! ★' : `BEST ${Math.floor(state.best)}`, cx, cy + 100);
  ctx.fillStyle = '#ff9a3c';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS R TO CLIMB AGAIN', cx, cy + 150);
}

/** Draw one frame. `screen` overrides which overlay shows (shots use it). */
export function render(ctx, state, screen) {
  const active = screen ?? state.screen;
  ctx.clearRect(0, 0, state.width, state.height);
  drawTower(ctx, state);
  for (const item of state.items) {
    if (!item.active) continue;
    const sy = item.y - state.cameraY;
    if (sy < -420 || sy > state.height + 120) continue;
    if (item.kind === KIND_UPDRAFT) drawUpdraft(ctx, item, state);
    else if (item.kind === KIND_DEBRIS) drawDebris(ctx, item, state);
    else drawOrb(ctx, item, state);
  }
  drawEmbers(ctx, state);
  if (active === SCREEN_PLAY || active === SCREEN_OVER) drawPlayer(ctx, state);
  drawFloaters(ctx, state);
  drawHud(ctx, state);
  drawMessage(ctx, state);
  if (active === SCREEN_TITLE) drawTitle(ctx, state);
  if (active === SCREEN_OVER) drawGameOver(ctx, state);
  // Controls reminder, bottom centre, during play only.
  if (active === SCREEN_PLAY) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,233,201,0.55)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('SPACE burst  ·  ← → steer  ·  M mute  ·  P pause', state.width / 2, state.height - 12);
  }
}
