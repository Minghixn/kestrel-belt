// Kestrel Belt — mining, cargo, selling and the survey scan.
// One job: turn rock into credits.

import { CARGO_CAPACITY, MINING, ORES, SCAN } from './config.js';
import { nearestRock } from './world.js';

export function createHold() {
  return {
    ore: { ferrite: 0, aurum: 0, glacite: 0, voidcrystal: 0 },
    units: 0,
  };
}

export function holdUnits(hold) {
  return hold.units;
}

export function holdFull(hold) {
  return hold.units >= CARGO_CAPACITY;
}

export function holdValue(hold) {
  let value = 0;
  for (const key of Object.keys(hold.ore)) value += hold.ore[key] * ORES[key].price;
  return value;
}

export function createMiner() {
  return {
    beamTarget: null, // the rock the beam is cutting, or null
    beamHeat: 0, // 0..1, drives the beam glow
    scanCooldown: 0,
    scanPulse: null, // {x, y, radius} while a ping is expanding
    minedTotal: 0,
  };
}

/**
 * Run the mining beam for one step. Holding the beam on a rock cuts ore into the hold.
 * Returns { mined, depleted } for this step.
 */
export function minerStep(miner, world, ship, hold, wantMine, dt) {
  miner.beamTarget = null;
  if (miner.scanCooldown > 0) miner.scanCooldown -= dt;
  if (miner.scanPulse) {
    miner.scanPulse.radius += 900 * dt;
    if (miner.scanPulse.radius > SCAN.radius * 1.6) miner.scanPulse = null;
  }
  let mined = 0;
  let depleted = null;
  if (wantMine && !holdFull(hold)) {
    const rock = nearestRock(world, ship.x, ship.y, MINING.range);
    if (rock) {
      miner.beamTarget = rock;
      miner.beamHeat = Math.min(1, miner.beamHeat + dt * 4);
      const cut = Math.min(MINING.rate * dt, rock.units, CARGO_CAPACITY - hold.units);
      if (cut > 0) {
        rock.units -= cut;
        hold.ore[rock.ore] += cut;
        hold.units += cut;
        miner.minedTotal += cut;
        mined = cut;
        if (rock.units <= 0) {
          rock.depleted = true;
          depleted = rock;
        }
      }
    }
  }
  if (!miner.beamTarget) miner.beamHeat = Math.max(0, miner.beamHeat - dt * 3);
  return { mined, depleted };
}

/** Fire the survey scan: reveals ore types nearby. Returns true when it fired. */
export function fireScan(miner, world, ship) {
  if (miner.scanCooldown > 0) return false;
  miner.scanCooldown = SCAN.cooldownSeconds;
  miner.scanPulse = { x: ship.x, y: ship.y, radius: 0 };
  const until = world.time + SCAN.revealSeconds;
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < SCAN.radius) rock.revealedUntil = until;
  }
  return true;
}

/** Sell everything in the hold at Port Halcyon prices. Returns the whole credits earned. */
export function sellCargo(hold) {
  const value = Math.round(holdValue(hold));
  for (const key of Object.keys(hold.ore)) hold.ore[key] = 0;
  hold.units = 0;
  return value;
}

/** Whole units of each ore in the hold, for the HUD. */
export function holdBreakdown(hold) {
  const out = {};
  for (const key of Object.keys(hold.ore)) out[key] = Math.floor(hold.ore[key]);
  return out;
}
