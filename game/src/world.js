// Kestrel Belt — the world: asteroids, station, derelicts, planets, stars.
// One job: build the belt from a seed and keep it moving.

import { BELTS, DERELICTS, ORES, ORE_KEYS, PLANETS, STATION, WORLD } from './config.js';
import { clamp, distance, mulberry32, pick, range, rangeInt, weightedPick } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    time: 0,
    asteroids: [],
    derelicts: [],
    stars: [],
    nebulae: [],
    planets: PLANETS,
    station: { ...STATION },
  };

  // Starfield: three parallax layers, denser toward the galactic band.
  for (let i = 0; i < 420; i++) {
    world.stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      layer: pick(rng, [0.25, 0.4, 0.6]),
      size: range(rng, 0.6, 2.1),
      twinkle: range(rng, 0, Math.PI * 2),
      color: pick(rng, ['#ffffff', '#cfe8ff', '#ffe9c4', '#ffd9d9']),
    });
  }
  for (let i = 0; i < 9; i++) {
    world.nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      radius: range(rng, 320, 700),
      color: pick(rng, ['rgba(64, 80, 160, 0.10)', 'rgba(120, 60, 140, 0.09)', 'rgba(30, 110, 120, 0.09)', 'rgba(150, 80, 40, 0.07)']),
    });
  }

  // Asteroids, band by band: richer ore the further out you fly.
  let id = 0;
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const x = range(rng, belt.x0, belt.x1);
      const y = range(rng, 260, WORLD.height - 260);
      if (distance(x, y, STATION.x, STATION.y) < 320) continue; // keep the dock approach clear
      const weights = {};
      for (const key of ORE_KEYS) weights[key] = ORES[key].weight;
      // Outer bands tilt toward the rare ores.
      if (belt.rich > 1.4) weights.voidcrystal *= 3.2;
      if (belt.rich > 1.4) weights.aurum *= 1.5;
      if (belt.rich > 2) weights.voidcrystal *= 2.2;
      const ore = weightedPick(rng, weights);
      const radius = range(rng, 15, 34);
      const units = Math.round(range(rng, 3, 6) * belt.rich);
      world.asteroids.push({
        id: id++,
        name: `K-${100 + id}`,
        x,
        y,
        radius,
        ore,
        units,
        unitsMax: units,
        vertices: makeRockShape(rng, radius),
        rotation: rng() * Math.PI * 2,
        spin: range(rng, -0.12, 0.12),
        driftX: range(rng, -2.5, 2.5),
        driftY: range(rng, -2.5, 2.5),
        revealedUntil: 0,
        depleted: false,
      });
    }
  }

  // Derelict sites worth the detour, one per band.
  const derelictSpots = [
    { x: 2350, y: 900 },
    { x: 3650, y: 2600 },
    { x: 4750, y: 1250 },
  ];
  DERELICTS.forEach((def, i) => {
    const spot = derelictSpots[i];
    world.derelicts.push({
      ...def,
      x: spot.x + range(rng, -120, 120),
      y: spot.y + range(rng, -120, 120),
      angle: rng() * Math.PI * 2,
      salvaged: false,
      salvageProgress: 0,
    });
  });

  return world;
}

/** An irregular polygon for a rock: 9-12 vertices around its radius. */
function makeRockShape(rng, radius) {
  const points = [];
  const n = rangeInt(rng, 9, 12);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = radius * range(rng, 0.72, 1.08);
    points.push({ a, r });
  }
  return points;
}

/** Advance the world clock: rocks drift and slowly spin. */
export function worldTick(world, dt) {
  world.time += dt;
  for (const rock of world.asteroids) {
    rock.rotation += rock.spin * dt;
    rock.x += rock.driftX * dt;
    rock.y += rock.driftY * dt;
    if (rock.x < 60) rock.x = 60;
    if (rock.x > WORLD.width - 60) rock.x = WORLD.width - 60;
    if (rock.y < 60) rock.y = 60;
    if (rock.y > WORLD.height - 60) rock.y = WORLD.height - 60;
  }
}

/** The nearest asteroid with ore left, within `range` of (x, y). */
export function nearestRock(world, x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const rock of world.asteroids) {
    if (rock.depleted) continue;
    const d = distance(x, y, rock.x, rock.y) - rock.radius;
    if (d < bestD) {
      bestD = d;
      best = rock;
    }
  }
  return best;
}

/** The nearest unsalvaged derelict within `range` of (x, y). */
export function nearestDerelict(world, x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const site of world.derelicts) {
    if (site.salvaged) continue;
    const d = distance(x, y, site.x, site.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

export function rocksRemaining(world) {
  return world.asteroids.filter((r) => !r.depleted).length;
}

export function sitesRemaining(world) {
  return world.derelicts.filter((d) => !d.salvaged).length;
}

export function clampToWorld(x, y, margin) {
  return {
    x: clamp(x, margin, WORLD.width - margin),
    y: clamp(y, margin, WORLD.height - margin),
  };
}
