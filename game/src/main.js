// Kestrel Belt — bootstrap, game loop and the rules that tie it together.
// One job: own the game state, step it, and hand it to the renderer.

import { QUOTA_CREDITS, SHIFT_SECONDS, STATION, VIEW } from './config.js';
import { createInput, endFrame, wasPressed } from './input.js';
import { createLog, logAdd, logTick } from './log.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { createWorld, nearestDerelict, worldTick } from './world.js';
import { createShip, shipDestroyed, shipHitRock, shipRefuel, shipRepair, shipSpeed, shipStep } from './ship.js';
import { createHold, createMiner, fireScan, holdFull, minerStep, sellCargo } from './mining.js';
import { autopilot, SHOT_SECONDS } from './autopilot.js';
import {
  SCREEN_DESTROYED, SCREEN_DOCKED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHIFT_OVER, SCREEN_TITLE, SCREEN_VICTORY,
  buildPlanetSprites, createParticles, drawGame, spawnBurst, spawnSpark,
} from './render.js';
import { distance } from './random.js';

const DEFAULT_SEED = 20261204;
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || DEFAULT_SEED) || DEFAULT_SEED;
const shotName = params.get('shot');
const autoplay = params.get('autoplay') === '1' || shotName !== null;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

function loadBest() {
  try {
    return Number(window.localStorage.getItem('kestrel-belt-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('kestrel-belt-best', String(value));
  } catch {
    // Best score is garnish; a blocked store must never break the game.
  }
}

export function createGame() {
  const world = createWorld(seed);
  const ship = createShip(world.station.x + 190, world.station.y + 60);
  return {
    world,
    ship,
    hold: createHold(),
    miner: createMiner(),
    log: createLog(),
    particles: createParticles(),
    planetSprites: buildPlanetSprites(world.planets),
    camera: { x: 0, y: 0 },
    screen: SCREEN_TITLE,
    credits: 0,
    timeLeft: SHIFT_SECONDS,
    best: loadBest(),
    stats: { mined: 0, salvaged: 0, rocksDepleted: 0, scans: 0, dockings: 0 },
    lastDock: { unitsSold: 0, earned: 0, repaired: false },
    undockCooldown: 0,
    fuelWarned: false,
    time: 0,
  };
}

const game = createGame();
window.__kestrel = { game, seed, shotName };

function updateCamera() {
  const { ship, camera } = game;
  const tx = ship.x - VIEW.width / 2;
  const ty = ship.y - VIEW.height / 2;
  camera.x += (tx - camera.x) * 0.12;
  camera.y += (ty - camera.y) * 0.12;
  camera.x = Math.max(-400, Math.min(camera.x, 5200 - VIEW.width + 400));
  camera.y = Math.max(-400, Math.min(camera.y, 3600 - VIEW.height + 400));
}

function tryDock() {
  const { world, ship } = game;
  if (game.undockCooldown > 0) return;
  const d = distance(ship.x, ship.y, world.station.x, world.station.y);
  if (d < STATION.dockRadius && shipSpeed(ship) < STATION.dockSpeed) {
    const unitsSold = game.hold.units;
    const earned = sellCargo(game.hold);
    game.credits += earned;
    const damaged = ship.hull < 100;
    let repaired = false;
    if (damaged && game.credits >= STATION.repairCost) {
      game.credits -= STATION.repairCost;
      shipRepair(ship);
      repaired = true;
    }
    shipRefuel(ship);
    game.stats.dockings += 1;
    game.lastDock = { unitsSold, earned, repaired };
    game.screen = SCREEN_DOCKED;
    sfx.dockChime();
    if (earned > 0) sfx.sellCoin();
    logAdd(game.log, `Docked at Port Halcyon: sold ${unitsSold.toFixed(1)}u for ${earned} cr. Fuel full.`, 'good');
    if (game.credits >= QUOTA_CREDITS) {
      endShift(true);
    }
  }
}

function trySalvage(dt) {
  const site = nearestDerelict(game.world, game.ship.x, game.ship.y, 110);
  if (!site) return;
  site.salvageProgress += dt;
  if (site.salvageProgress > 0.2) {
    spawnSpark(game.particles, site.x + (Math.random() - 0.5) * 40, site.y + (Math.random() - 0.5) * 30, '#ffcf8a');
  }
  if (site.salvageProgress >= 1.5) {
    site.salvaged = true;
    game.stats.salvaged += 1;
    game.credits += site.reward.credits;
    game.ship.fuel = Math.min(100, game.ship.fuel + site.reward.fuel);
    sfx.discovery();
    spawnBurst(game.particles, site.x, site.y, '#ffcf8a', 26, 160);
    logAdd(game.log, site.log, 'find');
    if (game.credits >= QUOTA_CREDITS) endShift(true);
  }
}

function collideRocks() {
  const { world, ship } = game;
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.radius + 13;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const into = -(ship.vx * nx + ship.vy * ny);
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      // Bounce off, damped.
      ship.vx += nx * into * 1.4;
      ship.vy += ny * into * 1.4;
      const damage = shipHitRock(ship, into);
      if (damage > 0) {
        sfx.bump();
        spawnBurst(game.particles, ship.x, ship.y, '#ff9a7a', 10, 90);
        logAdd(game.log, `Hull scrape on rock ${rock.name}: −${damage} hull.`, 'warn');
      }
    }
  }
}

function endShift(won) {
  game.screen = won ? SCREEN_VICTORY : SCREEN_SHIFT_OVER;
  if (won) sfx.victory();
  if (game.credits > game.best) {
    game.best = game.credits;
    saveBest(game.best);
  }
  logAdd(game.log, won ? 'Contract complete. Quota met.' : 'Shift over. Quota missed.', won ? 'good' : 'warn');
}

function destroyShip() {
  game.screen = SCREEN_DESTROYED;
  spawnBurst(game.particles, game.ship.x, game.ship.y, '#ff9a7a', 60, 260);
  spawnBurst(game.particles, game.ship.x, game.ship.y, '#ffd9a0', 30, 160);
  sfx.alarm();
  if (game.credits > game.best) {
    game.best = game.credits;
    saveBest(game.best);
  }
}

/** One fixed step of the live game. `pilot` is the autopilot's decision, or null. */
function stepGame(dt, pilot) {
  const { world, ship, hold, miner } = game;
  worldTick(world, dt);
  game.time += dt;
  if (game.undockCooldown > 0) game.undockCooldown -= dt;

  // Thrust: the pilot's, or the player's keys.
  let tx = 0;
  let ty = 0;
  if (pilot) {
    tx = pilot.tx;
    ty = pilot.ty;
  } else {
    tx = input.thrustX;
    ty = input.thrustY;
  }
  const wasThrusting = ship.thrusting;
  shipStep(ship, tx, ty, dt);
  if (ship.thrusting && !wasThrusting) sfx.thrust();

  // Mining: E, mouse hold, or the pilot.
  const wantMine = pilot ? pilot.mine : input.keys.has('e') || input.mouseDown;
  const { mined, depleted } = minerStep(miner, world, ship, hold, wantMine, dt);
  if (mined > 0) {
    game.stats.mined += mined;
    if (Math.random() < 0.25 && miner.beamTarget) {
      spawnSpark(game.particles, miner.beamTarget.x, miner.beamTarget.y, '#ffffff');
    }
    if (Math.random() < 0.06) sfx.mineTick();
  }
  if (depleted) {
    game.stats.rocksDepleted += 1;
    sfx.oreFull();
    logAdd(game.log, `Mined out rock ${depleted.name} (${depleted.ore}).`, 'info');
  }
  if (holdFull(hold) && !game.holdWarned) {
    game.holdWarned = true;
    logAdd(game.log, 'Hold full — sell at Port Halcyon.', 'warn');
  }
  if (!holdFull(hold)) game.holdWarned = false;

  // Scan: Space, right-click, or the pilot.
  const wantScan = pilot ? pilot.scan : wasPressed(input, 'Space') || wasPressed(input, 'Scan');
  if (wantScan && fireScan(miner, world, ship)) {
    game.stats.scans += 1;
    sfx.scanPing();
    logAdd(game.log, 'Survey scan: ore signatures revealed.', 'info');
  }

  // Salvage: hold E near a wreck, or the pilot.
  const wantSalvage = pilot ? pilot.salvage : input.keys.has('e');
  if (wantSalvage) trySalvage(dt);
  else {
    const site = nearestDerelict(world, ship.x, ship.y, 110);
    if (site) site.salvageProgress = Math.max(0, site.salvageProgress - dt * 2);
  }

  collideRocks();

  // Fuel warnings.
  if (ship.fuel <= 0 && !game.fuelWarned) {
    game.fuelWarned = true;
    sfx.alarm();
    logAdd(game.log, 'FUEL EMPTY — reserve thrusters only. Crawl home to Port Halcyon.', 'warn');
  }
  if (ship.fuel > 5) game.fuelWarned = false;

  // Shift clock.
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    if (game.credits >= QUOTA_CREDITS) endShift(true);
    else endShift(false);
    return;
  }

  tryDock();
  if (shipDestroyed(ship)) destroyShip();
  updateCamera();
}

function launchFromTitle() {
  initAudio();
  game.screen = SCREEN_PLAY;
  logAdd(game.log, 'Contract started: earn 600 credits before the shift ends.', 'info');
  logAdd(game.log, 'Scan to find ore. The outer belt pays best.', 'info');
}

function launchFromDock() {
  game.screen = SCREEN_PLAY;
  game.undockCooldown = 3;
  // Nudge out of the ring so it does not re-dock at once.
  const { ship, world } = game;
  const dx = ship.x - world.station.x;
  const dy = ship.y - world.station.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.x = world.station.x + (dx / d) * (STATION.dockRadius + 50);
  ship.y = world.station.y + (dy / d) * (STATION.dockRadius + 50);
  ship.vx = (dx / d) * 70;
  ship.vy = (dy / d) * 70;
}

function restart() {
  const fresh = createGame();
  Object.assign(game, fresh);
  game.screen = SCREEN_PLAY;
  logAdd(game.log, 'New contract started: earn 600 credits before the shift ends.', 'info');
}

function handleScreens(pilot) {
  if (game.screen === SCREEN_TITLE) {
    if (wasPressed(input, 'Enter') || input.mouseDown || (pilot && pilot.launch)) {
      launchFromTitle();
    }
    return;
  }
  if (game.screen === SCREEN_DOCKED) {
    if (wasPressed(input, 'Enter') || (pilot && pilot.launch)) launchFromDock();
    return;
  }
  if (game.screen === SCREEN_VICTORY || game.screen === SCREEN_SHIFT_OVER || game.screen === SCREEN_DESTROYED) {
    if (wasPressed(input, 'r') || wasPressed(input, 'R') || wasPressed(input, 'Enter')) restart();
    return;
  }
  if (game.screen === SCREEN_PLAY) {
    if (wasPressed(input, 'p') || wasPressed(input, 'Escape')) {
      game.screen = SCREEN_PAUSED;
      return;
    }
  }
  if (game.screen === SCREEN_PAUSED) {
    if (wasPressed(input, 'p') || wasPressed(input, 'Escape') || wasPressed(input, 'Enter')) {
      game.screen = SCREEN_PLAY;
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 30, (now - (frame.last || now)) / 1000 || STEP);
  frame.last = now;
  logTick(game.log, now);
  if (autoplay && game.screen === SCREEN_TITLE) launchFromTitle();
  const pilot = autoplay && game.screen !== SCREEN_TITLE && game.screen !== SCREEN_PAUSED ? autopilot(game) : null;
  if (wasPressed(input, 'm')) {
    const muted = toggleMute();
    logAdd(game.log, muted ? 'Sound muted.' : 'Sound on.', 'info');
  }
  handleScreens(pilot);
  if (game.screen === SCREEN_PLAY) {
    stepGame(dt, pilot);
  } else if (game.screen === SCREEN_TITLE) {
    // Ambient drift behind the title.
    worldTick(game.world, dt);
    game.time += dt;
    updateCamera();
  } else if (game.screen === SCREEN_DOCKED || game.screen === SCREEN_VICTORY || game.screen === SCREEN_SHIFT_OVER || game.screen === SCREEN_DESTROYED) {
    worldTick(game.world, dt);
    game.time += dt;
  }
  // Particles always animate.
  const parts = game.particles;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    if (p.age >= p.life) parts.splice(i, 1);
    else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  drawGame(ctx, game);
  endFrame(input);
}

// ---------------------------------------------------------------- screenshot staging

/** Play the real game forward from a fresh world, for a screenshot scene. */
function stageShot(name) {
  const seconds = SHOT_SECONDS[name] ?? SHOT_SECONDS.title;
  if (name === 'title') {
    game.screen = SCREEN_TITLE;
    for (let i = 0; i < seconds / STEP; i++) {
      worldTick(game.world, STEP);
      game.time += STEP;
      updateCamera();
    }
    return;
  }
  game.screen = SCREEN_PLAY;
  logAdd(game.log, 'Contract started: earn 600 credits before the shift ends.', 'info');
  for (let i = 0; i < seconds / STEP; i++) {
    const pilot = autopilot(game);
    if (game.screen === SCREEN_DOCKED) {
      if (pilot.launch) launchFromDock();
      continue;
    }
    if (game.screen !== SCREEN_PLAY) break;
    stepGame(STEP, pilot);
  }
  // The end scene keeps flying until the shift resolves, up to its cap.
  if (name === 'end') {
    while (game.screen === SCREEN_PLAY || game.screen === SCREEN_DOCKED) {
      if (game.time > 400) break;
      const pilot = autopilot(game);
      if (game.screen === SCREEN_DOCKED) {
        if (pilot.launch) launchFromDock();
        continue;
      }
      stepGame(STEP, pilot);
    }
  }
  updateCamera();
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName !== null) {
  stageShot(shotName);
  drawGame(ctx, game);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
  window.__shotReady = true;
}
