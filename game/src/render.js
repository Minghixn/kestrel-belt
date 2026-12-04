// Kestrel Belt — everything the player sees.
// One job: draw the belt, the ship, the HUD and every screen on one canvas.

import { CARGO_CAPACITY, COLORS, MINING, ORES, QUOTA_CREDITS, SCAN, STATION, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DOCKED = 'docked';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_SHIFT_OVER = 'shift-over';
export const SCREEN_DESTROYED = 'destroyed';

// ---------------------------------------------------------------- particles

export function createParticles() {
  return [];
}

export function spawnBurst(particles, x, y, color, count, speed = 120) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.7,
      age: 0,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

export function spawnSpark(particles, x, y, color) {
  particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160,
    life: 0.35, age: 0, size: 2, color,
  });
}

function particlesTick(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  }
}

// ---------------------------------------------------------------- planet sprites

/** Pre-render each planet once to an offscreen canvas (bands + shading). */
export function buildPlanetSprites(planets) {
  const sprites = new Map();
  for (const planet of planets) {
    const size = planet.radius * 2 + 8;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const c = canvas.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;
    c.save();
    c.beginPath();
    c.arc(cx, cy, planet.radius, 0, Math.PI * 2);
    c.clip();
    for (let i = 0; i < planet.bands.length * 3; i++) {
      c.fillStyle = planet.bands[i % planet.bands.length];
      const y = cy - planet.radius + (i * planet.radius * 2) / (planet.bands.length * 3);
      c.fillRect(cx - planet.radius, y, planet.radius * 2, planet.radius / 2.2);
    }
    // Terminator shadow: night falls on the right side.
    const shade = c.createLinearGradient(cx - planet.radius, 0, cx + planet.radius, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.62, 'rgba(0,0,0,0.08)');
    shade.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = shade;
    c.fillRect(0, 0, size, size);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.10)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, planet.radius, 0, Math.PI * 2);
    c.stroke();
    if (planet.ring) {
      c.save();
      c.translate(cx, cy);
      c.rotate(-0.42);
      c.strokeStyle = 'rgba(220, 190, 140, 0.5)';
      c.lineWidth = 10;
      c.beginPath();
      c.ellipse(0, 0, planet.radius * 1.65, planet.radius * 0.34, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    sprites.set(planet.name, canvas);
  }
  return sprites;
}

// ---------------------------------------------------------------- drawing

export function drawGame(ctx, game) {
  const { world, ship, camera } = game;
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawNebulae(ctx, world, camera);
  drawStars(ctx, world, camera);
  drawPlanets(ctx, game);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawStation(ctx, game);
  drawDerelicts(ctx, game);
  drawAsteroids(ctx, game);
  drawScanPulse(ctx, game);
  drawParticlesWorld(ctx, game);
  if (game.screen !== SCREEN_DESTROYED) drawShip(ctx, game);
  drawMiningBeam(ctx, game);
  ctx.restore();
  drawHud(ctx, game);
  drawToasts(ctx, game);
  if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
  if (game.screen === SCREEN_PAUSED) drawCenterPanel(ctx, 'PAUSED', 'The belt waits. Press P to fly on.', game);
  if (game.screen === SCREEN_DOCKED) drawDocked(ctx, game);
  if (game.screen === SCREEN_VICTORY) drawEndPanel(ctx, game, true);
  if (game.screen === SCREEN_SHIFT_OVER) drawEndPanel(ctx, game, false);
  if (game.screen === SCREEN_DESTROYED) drawCenterPanel(ctx, 'KESTREL LOST', 'Hull integrity zero. The belt keeps your ore.\nPress R to take a new contract.', game);
}

function drawNebulae(ctx, world, camera) {
  for (const n of world.nebulae) {
    const sx = n.x - camera.x * 0.45;
    const sy = n.y - camera.y * 0.45;
    if (sx < -n.radius || sx > VIEW.width + n.radius || sy < -n.radius || sy > VIEW.height + n.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.radius, sy - n.radius, n.radius * 2, n.radius * 2);
  }
}

function drawStars(ctx, world, camera) {
  for (const s of world.stars) {
    const sx = s.x - camera.x * s.layer;
    const sy = s.y - camera.y * s.layer;
    const wrappedX = ((sx % (WORLD.width * s.layer)) + WORLD.width * s.layer) % (WORLD.width * s.layer);
    const wrappedY = ((sy % (WORLD.height * s.layer)) + WORLD.height * s.layer) % (WORLD.height * s.layer);
    if (wrappedX > VIEW.width || wrappedY > VIEW.height) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.color;
    ctx.fillRect(wrappedX, wrappedY, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanets(ctx, game) {
  const { world, camera, planetSprites } = game;
  for (const planet of world.planets) {
    const parallax = 0.85;
    const sx = planet.x - camera.x * parallax - planet.radius;
    const sy = planet.y - camera.y * parallax - planet.radius;
    const sprite = planetSprites.get(planet.name);
    if (!sprite) continue;
    if (sx > VIEW.width || sy > VIEW.height || sx + sprite.width < 0 || sy + sprite.height < 0) continue;
    ctx.drawImage(sprite, sx, sy);
    ctx.fillStyle = 'rgba(215, 236, 245, 0.75)';
    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(planet.name.toUpperCase(), sx + 14, sy + sprite.height - 10);
  }
}

function drawStation(ctx, game) {
  const { world, ship } = game;
  const st = world.station;
  const near = Math.hypot(ship.x - st.x, ship.y - st.y) < STATION.dockRadius + 260;
  // Dock ring.
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = near ? 'rgba(125, 212, 232, 0.85)' : 'rgba(125, 212, 232, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(st.x, st.y, STATION.dockRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Spokes and hub.
  ctx.strokeStyle = '#9fb4c0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(st.x, st.y, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + world.time * 0.08;
    ctx.moveTo(st.x + Math.cos(a) * 52, st.y + Math.sin(a) * 52);
    ctx.lineTo(st.x + Math.cos(a) * 92, st.y + Math.sin(a) * 92);
  }
  ctx.stroke();
  ctx.fillStyle = '#d7ecf5';
  ctx.beginPath();
  ctx.arc(st.x, st.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12303f';
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('H', st.x, st.y + 4);
  // Blinking dock lights.
  const blink = Math.sin(world.time * 4) > 0;
  ctx.fillStyle = blink ? '#7de89a' : '#2c5c40';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(st.x + Math.cos(a) * STATION.dockRadius, st.y + Math.sin(a) * STATION.dockRadius, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('PORT HALCYON', st.x, st.y - STATION.dockRadius - 14);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('dock · sell · refuel · repair', st.x, st.y - STATION.dockRadius + 4);
}

function drawDerelicts(ctx, game) {
  const { world } = game;
  for (const site of world.derelicts) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(site.angle);
    ctx.globalAlpha = site.salvaged ? 0.35 : 1;
    ctx.fillStyle = '#5d4a33';
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(10, -14);
    ctx.lineTo(38, -4);
    ctx.lineTo(30, 6);
    ctx.lineTo(-6, 12);
    ctx.lineTo(-38, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a7a5e';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cracked hull scar.
    ctx.strokeStyle = '#2e2418';
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(4, 2);
    ctx.lineTo(-2, 10);
    ctx.stroke();
    ctx.restore();
    // Beacon.
    if (!site.salvaged) {
      const blink = 0.5 + 0.5 * Math.sin(world.time * 5 + site.x);
      ctx.fillStyle = `rgba(255, 180, 84, ${0.4 + 0.6 * blink})`;
      ctx.beginPath();
      ctx.arc(site.x, site.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = site.salvaged ? COLORS.hudDim : '#ffcf8a';
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(site.salvaged ? `✓ ${site.name}` : `◆ ${site.name}`, site.x, site.y - 48);
    if (!site.salvaged) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText('fly close · hold E to salvage', site.x, site.y - 32);
    }
  }
}

function drawAsteroids(ctx, game) {
  const { world, camera } = game;
  for (const rock of world.asteroids) {
    const sx = rock.x - camera.x;
    const sy = rock.y - camera.y;
    if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
    const ore = ORES[rock.ore];
    const revealed = rock.revealedUntil > world.time;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rotation);
    ctx.beginPath();
    rock.vertices.forEach((v, i) => {
      const px = Math.cos(v.a) * v.r;
      const py = Math.sin(v.a) * v.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = rock.depleted ? '#23262e' : '#3a3f4a';
    ctx.fill();
    ctx.strokeStyle = revealed ? ore.glow : '#5a6270';
    ctx.lineWidth = revealed ? 2.5 : 1.5;
    ctx.stroke();
    if (!rock.depleted) {
      // Ore veins glow through the rock when scanned — or when the beam bites.
      ctx.fillStyle = ore.color;
      ctx.globalAlpha = revealed ? 0.95 : 0.35;
      for (let i = 0; i < 3; i++) {
        const v = rock.vertices[(i * 3 + 1) % rock.vertices.length];
        ctx.beginPath();
        ctx.arc(Math.cos(v.a) * v.r * 0.45, Math.sin(v.a) * v.r * 0.45, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (revealed && !rock.depleted) {
      ctx.fillStyle = ore.color;
      ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${ore.name.toUpperCase()} · ${Math.ceil(rock.units)}u · ${ore.price}cr`, rock.x, rock.y - rock.radius - 10);
    }
    if (rock.depleted) {
      ctx.fillStyle = 'rgba(127, 163, 181, 0.7)';
      ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MINED OUT', rock.x, rock.y - rock.radius - 8);
    }
  }
}

function drawScanPulse(ctx, game) {
  const { miner } = game;
  if (!miner.scanPulse) return;
  const p = miner.scanPulse;
  const fade = clamp(1 - p.radius / (SCAN.radius * 1.6), 0, 1);
  ctx.strokeStyle = `rgba(127, 212, 232, ${0.7 * fade})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127, 212, 232, ${0.25 * fade})`;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 0.92, 0, Math.PI * 2);
  ctx.stroke();
}

function drawParticlesWorld(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, game) {
  const { ship } = game;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + flick + 14);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    grad.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 14);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept dart silhouette.
  ctx.fillStyle = '#dfe9ef';
  ctx.strokeStyle = '#5f7d8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(7, 4);
  ctx.lineTo(15, 12);
  ctx.lineTo(6, 10);
  ctx.lineTo(0, 6);
  ctx.lineTo(-6, 10);
  ctx.lineTo(-15, 12);
  ctx.lineTo(-7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.arc(0, -7, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Reserve-fuel warning ring.
  if (ship.onReserve) {
    ctx.strokeStyle = `rgba(255, 180, 84, ${0.5 + 0.5 * Math.sin(game.world.time * 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMiningBeam(ctx, game) {
  const { miner, ship } = game;
  const rock = miner.beamTarget;
  if (!rock) return;
  const ore = ORES[rock.ore];
  ctx.save();
  ctx.strokeStyle = ore.glow;
  ctx.globalAlpha = 0.55 + 0.45 * miner.beamHeat;
  ctx.lineWidth = MINING.beamWidth + miner.beamHeat * 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(rock.x, rock.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(rock.x, rock.y, 4 + miner.beamHeat * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 3);
  ctx.fill();
}

function drawHud(ctx, game) {
  const { ship, hold, miner, credits, timeLeft, world } = game;
  // Top bar.
  panel(ctx, 12, 10, VIEW.width - 24, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('KESTREL BELT', 26, 32);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('ore-runner contract · Vireo Belt', 26, 48);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`${credits} cr`, 300, 35);
  // Quota progress.
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`QUOTA ${QUOTA_CREDITS} cr`, 470, 26);
  bar(ctx, 470, 32, 260, 10, credits / QUOTA_CREDITS, COLORS.good);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`${Math.min(100, Math.floor((credits / QUOTA_CREDITS) * 100))}%`, 738, 41);
  // Timer.
  const mins = Math.floor(Math.max(0, timeLeft) / 60);
  const secs = Math.floor(Math.max(0, timeLeft) % 60);
  const lowTime = timeLeft < 60;
  ctx.fillStyle = lowTime ? COLORS.danger : COLORS.hudText;
  ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, VIEW.width - 26, 36);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('SHIFT LEFT', VIEW.width - 26, 50);
  ctx.textAlign = 'left';

  // Left gauges: fuel, hull, cargo.
  panel(ctx, 12, 66, 208, 144);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('FUEL', 24, 86);
  bar(ctx, 24, 92, 184, 10, ship.fuel / 100, ship.fuel < 25 ? COLORS.danger : COLORS.accent);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`${Math.ceil(ship.fuel)}${ship.onReserve ? ' · RESERVE' : ''}`, 24, 118);
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('HULL', 24, 136);
  bar(ctx, 24, 142, 184, 10, ship.hull / 100, ship.hull < 30 ? COLORS.danger : COLORS.good);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`${Math.ceil(ship.hull)}%`, 24, 168);
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`CARGO ${hold.units.toFixed(1)} / ${CARGO_CAPACITY}u`, 24, 186);
  const breakdown = [];
  for (const key of Object.keys(hold.ore)) {
    const n = Math.floor(hold.ore[key]);
    if (n > 0) breakdown.push({ key, n });
  }
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  if (breakdown.length === 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('hold empty — mine a rock', 24, 202);
  } else {
    let x = 24;
    for (const item of breakdown) {
      ctx.fillStyle = ORES[item.key].color;
      ctx.fillText(`${ORES[item.key].name} ${item.n}`, x, 202);
      x += 62;
    }
  }

  // Scan status.
  panel(ctx, 12, 218, 208, 34);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('SCAN [SPACE]', 24, 232);
  if (miner.scanCooldown > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(`recharging ${miner.scanCooldown.toFixed(1)}s`, 24, 247);
  } else {
    ctx.fillStyle = COLORS.good;
    ctx.fillText('READY — reveals ore nearby', 24, 247);
  }

  // Discovery log, right side.
  panel(ctx, VIEW.width - 292, 66, 280, 168);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('DISCOVERY LOG', VIEW.width - 280, 86);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  const entries = game.log.entries.slice(-6);
  if (entries.length === 0) {
    ctx.fillText('Nothing found yet.', VIEW.width - 280, 108);
    ctx.fillText('Mine rock, scan, salvage wrecks.', VIEW.width - 280, 124);
  }
  entries.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'find' ? '#ffd9a0' : entry.kind === 'good' ? COLORS.good : entry.kind === 'warn' ? COLORS.warn : COLORS.hudText;
    ctx.fillText(wrapLine(entry.text, 34), VIEW.width - 280, 108 + i * 19);
  });
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`sites left: ${world.derelicts.filter((d) => !d.salvaged).length} · rocks left: ${world.asteroids.filter((r) => !r.depleted).length}`, VIEW.width - 280, 224);

  drawMinimap(ctx, game);

  // Bottom hint.
  ctx.fillStyle = 'rgba(215, 236, 245, 0.6)';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WASD / arrows thrust · hold E or mouse to mine · SPACE scan · P pause · M mute', 14, VIEW.height - 12);
}

function wrapLine(text, maxChars) {
  return text.length > maxChars ? text.slice(0, maxChars - 1) + '…' : text;
}

function drawMinimap(ctx, game) {
  const { world, ship, camera } = game;
  const mw = 200;
  const mh = 140;
  const mx = VIEW.width - mw - 12;
  const my = VIEW.height - mh - 12;
  panel(ctx, mx, my, mw, mh);
  const sx = (x) => mx + (x / WORLD.width) * mw;
  const sy = (y) => my + (y / WORLD.height) * mh;
  // Station.
  ctx.fillStyle = COLORS.good;
  ctx.beginPath();
  ctx.arc(sx(world.station.x), sy(world.station.y), 4, 0, Math.PI * 2);
  ctx.fill();
  // Derelicts.
  for (const site of world.derelicts) {
    ctx.fillStyle = site.salvaged ? COLORS.hudDim : COLORS.warn;
    ctx.fillRect(sx(site.x) - 2, sy(site.y) - 2, 4, 4);
  }
  // Asteroids.
  for (const rock of world.asteroids) {
    if (rock.depleted) continue;
    ctx.fillStyle = rock.revealedUntil > world.time ? ORES[rock.ore].color : 'rgba(160,170,180,0.55)';
    ctx.fillRect(sx(rock.x) - 1, sy(rock.y) - 1, 2, 2);
  }
  // Viewport.
  ctx.strokeStyle = 'rgba(127, 212, 232, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx(camera.x), sy(camera.y), (VIEW.width / WORLD.width) * mw, (VIEW.height / WORLD.height) * mh);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(ship.x), sy(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('BELT MAP', mx + 6, my + 12);
}

function drawToasts(ctx, game) {
  const now = performance.now();
  const toasts = game.log.toasts.filter((t) => t.until > now).slice(-3);
  toasts.forEach((toast, i) => {
    const alpha = clamp((toast.until - now) / 800, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    const w = ctx.measureText(toast.text).width + 28;
    panel(ctx, (VIEW.width - w) / 2, 66 + i * 34, w, 26);
    ctx.fillStyle = toast.kind === 'find' ? '#ffd9a0' : toast.kind === 'good' ? COLORS.good : COLORS.hudText;
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, VIEW.width / 2, 84 + i * 34);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------- screens

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, game) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 64px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('KESTREL BELT', VIEW.width / 2, 168);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('An ore-runner contract in the Vireo Belt', VIEW.width / 2, 204);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Mine the belt. Sell at Port Halcyon. Hit 600 credits before the 6-minute shift ends.', VIEW.width / 2, 240);
  ctx.fillText('The further you fly, the richer the rock — and the thinner your fuel.', VIEW.width / 2, 262);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WASD / ARROWS — thrust      E or MOUSE — mine      SPACE — scan ore', VIEW.width / 2, 320);
  ctx.fillText('Fly into the green ring to dock, sell and refuel', VIEW.width / 2, 346);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
  const blink = 0.6 + 0.4 * Math.sin(game.world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', VIEW.width / 2, 420);
  ctx.globalAlpha = 1;
  if (game.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`best contract so far: ${game.best} credits`, VIEW.width / 2, 452);
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Ferrite 6cr · Glacite 11cr · Aurum 14cr · Void Crystal 40cr — salvage the three wrecks for bonuses', VIEW.width / 2, 500);
  ctx.textAlign = 'left';
}

function drawCenterPanel(ctx, title, body, game) {
  dimScreen(ctx);
  const w = 620;
  const h = 210;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 30px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(title, VIEW.width / 2, y + 62);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  body.split('\n').forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 106 + i * 26);
  });
  ctx.textAlign = 'left';
}

function drawDocked(ctx, game) {
  dimScreen(ctx);
  const w = 560;
  const h = 300;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 28px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('DOCKED — PORT HALCYON', VIEW.width / 2, y + 54);
  const d = game.lastDock;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`Sold ${d.unitsSold.toFixed(1)}u of ore for ${d.earned} credits`, VIEW.width / 2, y + 96);
  ctx.fillText(`Fuel refilled to full · Hull ${d.repaired ? 'repaired (−15 cr)' : 'intact'}`, VIEW.width / 2, y + 124);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`Credits: ${game.credits} / ${QUOTA_CREDITS} quota`, VIEW.width / 2, y + 162);
  const mins = Math.floor(Math.max(0, game.timeLeft) / 60);
  const secs = Math.floor(Math.max(0, game.timeLeft) % 60);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`Shift time left: ${mins}:${String(secs).padStart(2, '0')}`, VIEW.width / 2, y + 192);
  const blink = 0.6 + 0.4 * Math.sin(game.world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW.width / 2, y + 240);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEndPanel(ctx, game, won) {
  dimScreen(ctx);
  const w = 640;
  const h = 380;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.good : COLORS.warn;
  ctx.font = 'bold 34px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(won ? 'CONTRACT COMPLETE' : 'SHIFT OVER', VIEW.width / 2, y + 64);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(
    won
      ? `Quota met with ${Math.floor(game.timeLeft)}s to spare. The Kestrel flies home rich.`
      : `Quota missed: ${game.credits} of ${QUOTA_CREDITS} credits. The belt keeps its secrets — for now.`,
    VIEW.width / 2,
    y + 100,
  );
  const rows = [
    ['Credits earned', `${game.credits} cr`],
    ['Ore mined', `${game.stats.mined.toFixed(1)} units`],
    ['Wrecks salvaged', `${game.stats.salvaged} of 3`],
    ['Rocks mined out', `${game.stats.rocksDepleted}`],
    ['Scans fired', `${game.stats.scans}`],
    ['Dockings', `${game.stats.dockings}`],
  ];
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  rows.forEach((row, i) => {
    const ry = y + 142 + i * 26;
    ctx.fillStyle = COLORS.hudDim;
    ctx.textAlign = 'left';
    ctx.fillText(row[0], x + 90, ry);
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'right';
    ctx.fillText(row[1], x + w - 90, ry);
  });
  ctx.textAlign = 'center';
  const blink = 0.6 + 0.4 * Math.sin(game.world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('— PRESS R FOR A NEW CONTRACT —', VIEW.width / 2, y + h - 30);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
