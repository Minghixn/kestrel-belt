// Kestrel Belt — the autopilot.
// One job: fly the real game hands-free, for screenshots and the play-test.
// It only reads the same state the player sees and steers with the same inputs.

import { CARGO_CAPACITY, MINING, SHIP, STATION } from './config.js';
import { ORES } from './config.js';
import { nearestDerelict, nearestRock } from './world.js';
import { distance } from './random.js';
import { holdFull } from './mining.js';

const CRUISE = 230;

/** Steer toward (tx, ty) at cruise speed, braking as we arrive. Returns thrust -1..1. */
function steerTo(ship, tx, ty, arriveRadius) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return { tx: 0, ty: 0 };
  const want = Math.min(CRUISE, d * 1.1 + 30);
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 12) return { tx: 0, ty: 0 };
  const power = Math.min(1, mag / (SHIP.thrust * 0.12));
  return { tx: (dvx / mag) * power, ty: (dvy / mag) * power };
}

/** The richest rock to chase: value per unit of travel, favouring unmined ore. */
function bestRock(world, ship) {
  let best = null;
  let bestScore = 0;
  for (const rock of world.asteroids) {
    if (rock.depleted || rock.units <= 0) continue;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    const value = rock.units * ORES[rock.ore].price;
    const score = value / (d + 220);
    if (score > bestScore) {
      bestScore = score;
      best = rock;
    }
  }
  return best;
}

/**
 * One pilot decision. Returns { tx, ty, mine, scan, salvage, launch }.
 * `game` is the live game state; the pilot never writes to it directly.
 */
export function autopilot(game) {
  const { world, ship, hold, miner } = game;
  const out = { tx: 0, ty: 0, mine: false, scan: false, salvage: false, launch: false };

  if (game.screen === 'docked') {
    out.launch = true;
    return out;
  }
  if (game.screen !== 'play') return out;

  const stationDist = distance(ship.x, ship.y, world.station.x, world.station.y);
  const needHome = holdFull(hold) || (ship.fuel < 28 && stationDist > 500);

  // A wreck on the way is worth the detour.
  const wreck = nearestDerelict(world, ship.x, ship.y, 520);
  if (wreck && !needHome) {
    const d = distance(ship.x, ship.y, wreck.x, wreck.y);
    if (d < 110) {
      out.salvage = true;
      const holdStill = steerTo(ship, wreck.x, wreck.y, 60);
      out.tx = holdStill.tx;
      out.ty = holdStill.ty;
      return out;
    }
    const steer = steerTo(ship, wreck.x, wreck.y, 90);
    out.tx = steer.tx;
    out.ty = steer.ty;
    return out;
  }

  if (needHome) {
    if (stationDist < STATION.dockRadius * 0.85) {
      // Coast in slowly: docking wants a gentle approach.
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > STATION.dockSpeed * 0.8) {
        out.tx = -ship.vx / speed;
        out.ty = -ship.vy / speed;
      }
      return out;
    }
    const steer = steerTo(ship, world.station.x, world.station.y, 120);
    out.tx = steer.tx;
    out.ty = steer.ty;
    return out;
  }

  // Scan when it is ready and there is unrevealed rock nearby.
  if (miner.scanCooldown <= 0) {
    let unrevealed = false;
    for (const rock of world.asteroids) {
      if (!rock.depleted && rock.revealedUntil <= world.time && distance(ship.x, ship.y, rock.x, rock.y) < 560) {
        unrevealed = true;
        break;
      }
    }
    if (unrevealed) out.scan = true;
  }

  const rock = bestRock(world, ship);
  if (!rock) {
    // Nothing left to mine: head home and end the shift rich.
    const steer = steerTo(ship, world.station.x, world.station.y, 120);
    out.tx = steer.tx;
    out.ty = steer.ty;
    return out;
  }
  const rockDist = distance(ship.x, ship.y, rock.x, rock.y) - rock.radius;
  if (rockDist < MINING.range * 0.8) {
    out.mine = true;
    // Station-keep: cancel drift so the beam stays on the rock.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 40) {
      out.tx = (-ship.vx / speed) * 0.5;
      out.ty = (-ship.vy / speed) * 0.5;
    }
    return out;
  }
  const steer = steerTo(ship, rock.x, rock.y, rock.radius + 60);
  out.tx = steer.tx;
  out.ty = steer.ty;
  return out;
}

/** How long, in seconds, each staged screenshot plays the game forward. */
export const SHOT_SECONDS = { title: 5, play: 26, rich: 48, end: 330 };
