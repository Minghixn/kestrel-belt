// Kestrel Belt — tuning, ore table, names and world layout constants.
// One job: every number and name the rest of the game shares.

export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 5200, height: 3600 };

export const SHIFT_SECONDS = 360; // one work shift: 6 minutes to hit the quota
export const QUOTA_CREDITS = 600; // credits that complete the contract
export const CARGO_CAPACITY = 24; // ore units the hold carries

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 at full throttle
  maxSpeed: 340,
  drag: 0.55, // velocity kept per second while coasting
  fuelMax: 100,
  fuelBurn: 2.6, // fuel per second at full thrust
  hullMax: 100,
  reserveThrust: 0.3, // fraction of thrust left when the tank is dry
};

export const MINING = {
  range: 150, // beam reaches this far
  rate: 1.6, // ore units per second of beam contact
  beamWidth: 3,
};

export const SCAN = {
  radius: 620, // pulse reveals ore inside this circle
  revealSeconds: 7, // how long a revealed asteroid stays labelled
  cooldownSeconds: 9,
};

export const STATION = {
  x: 640,
  y: 1800,
  dockRadius: 130, // fly inside this ring, slow, to dock
  dockSpeed: 70, // max speed that still counts as a docking approach
  repairCost: 15, // credits per full repair at the dock
};

export const ORES = {
  ferrite: { name: 'Ferrite', color: '#b8bcc4', glow: '#8a8f99', price: 6, weight: 46 },
  aurum: { name: 'Aurum', color: '#f2c14e', glow: '#c9922a', price: 14, weight: 26 },
  glacite: { name: 'Glacite', color: '#7fd4e8', glow: '#3f9db5', price: 11, weight: 20 },
  voidcrystal: { name: 'Void Crystal', color: '#c07ff2', glow: '#8b3fd6', price: 40, weight: 8 },
};

export const ORE_KEYS = Object.keys(ORES);

// Belt bands: the further from Port Halcyon, the richer the rock.
export const BELTS = [
  { x0: 1100, x1: 2500, rich: 1.0, count: 34 },
  { x0: 2500, x1: 3900, rich: 1.5, count: 30 },
  { x0: 3900, x1: 5050, rich: 2.4, count: 26 },
];

export const DERELICTS = [
  {
    id: 'meridian',
    name: "Meridian's Wake",
    blurb: 'Lost hauler, adrift since the flare of 2148.',
    reward: { credits: 60, fuel: 30 },
    log: 'Salvaged Meridian\'s Wake: black box recovered (+60 cr). Her last entry: "the belt sings when the crystals grow."',
  },
  {
    id: 'compass',
    name: 'The Salted Compass',
    blurb: 'Survey skiff, hull cracked, beacon still warm.',
    reward: { credits: 90, fuel: 0 },
    log: 'Salvaged The Salted Compass: survey cache (+90 cr). Its charts mark a void-crystal seam in the outer belt.',
  },
  {
    id: 'vesper',
    name: 'Vesper-9 Probe',
    blurb: 'Deep-range probe, antenna folded like a prayer.',
    reward: { credits: 40, fuel: 45 },
    log: 'Salvaged Vesper-9 Probe: fuel cells intact (+45 fuel, +40 cr). It was listening to something out past the belt.',
  },
];

export const PLANETS = [
  { name: 'Vireo Prime', x: 4000, y: 900, radius: 420, bands: ['#c96b2e', '#e8a34f', '#8a4a22', '#f0c078'], ring: true },
  { name: 'Ashenmoon', x: 1400, y: 2900, radius: 210, bands: ['#6f6a63', '#8d8880', '#57524c'], ring: false },
];

export const COLORS = {
  space: '#05070f',
  hudPanel: 'rgba(8, 14, 26, 0.78)',
  hudBorder: 'rgba(126, 200, 227, 0.45)',
  hudText: '#d7ecf5',
  hudDim: '#7fa3b5',
  accent: '#7fd4e8',
  warn: '#ffb454',
  danger: '#ff6b5e',
  good: '#7de89a',
};
