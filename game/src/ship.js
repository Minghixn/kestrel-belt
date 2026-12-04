// Kestrel Belt — the ship: thrust, drift, fuel and hull.
// One job: fly the Kestrel like a real mass in space.

import { SHIP, WORLD } from './config.js';
import { clamp } from './random.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    onReserve: false,
    bumpCooldown: 0,
  };
}

/**
 * Fly one step. `tx, ty` is the thrust direction (-1..1 each), `dt` seconds.
 * Returns the fuel burned this step.
 */
export function shipStep(ship, tx, ty, dt) {
  const mag = Math.hypot(tx, ty);
  let power = 0;
  if (mag > 0.01) {
    const nx = tx / mag;
    const ny = ty / mag;
    const dry = ship.fuel <= 0;
    power = dry ? SHIP.reserveThrust : 1;
    ship.thrusting = true;
    ship.onReserve = dry;
    ship.vx += nx * SHIP.thrust * power * dt;
    ship.vy += ny * SHIP.thrust * power * dt;
    if (!dry) ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    // The nose follows the thrust.
    ship.angle = Math.atan2(ny, nx);
  } else {
    ship.thrusting = false;
    ship.onReserve = false;
  }
  // Gentle drag, so the ship settles instead of drifting forever.
  const keep = Math.pow(SHIP.drag, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The belt has edges: bounce softly off them.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.bumpCooldown > 0) ship.bumpCooldown -= dt;
  return power;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** A collision with a rock at `impactSpeed` hurts in proportion to the hit. Returns damage dealt. */
export function shipHitRock(ship, impactSpeed) {
  if (ship.bumpCooldown > 0 || impactSpeed < 110) return 0;
  const damage = Math.round(clamp((impactSpeed - 100) / 14, 3, 26));
  ship.hull = Math.max(0, ship.hull - damage);
  ship.bumpCooldown = 0.7;
  return damage;
}

export function shipRefuel(ship) {
  ship.fuel = SHIP.fuelMax;
}

export function shipRepair(ship) {
  ship.hull = SHIP.hullMax;
}

export function shipDestroyed(ship) {
  return ship.hull <= 0;
}
