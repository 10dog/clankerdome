// Core game data: arenas, chassis, parts, wild cards, and mode definitions.
// Pure data + tiny math helpers, shared by both browser and headless Node balance sims.

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const pickOf = arr => arr[Math.floor(Math.random() * arr.length)];

// Deterministic seeded PRNG (Mulberry32) for procedural arenas & tournament brackets
function makeRng(seed) {
  let s = (Number(seed) || 1337) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOLE_RADIUS = 26;
const BODY_RADIUS = 17;
const GRAVITY = 420;
const PIT_OPEN_TIME = 28; // pits stay sealed for the opening brawl, then open at 28s
const LATE_TIME = 75;

const ARENA_THEMES = [
  { name: 'The Foundry',   ax: 310, ay: 212 },
  { name: 'Sawmill Deck',  ax: 330, ay: 220 },
  { name: 'Iron Ridge',    ax: 356, ay: 234 },
  { name: 'Crucible Pit',  ax: 296, ay: 206 },
  { name: 'Scrap Basin',   ax: 340, ay: 226 },
];

const BG_RIVAL_NAMES = [
  'Rustbucket', 'Sir Shreds', 'Tin Tyrant', 'Sparkplug',
  'Mangler', 'Jawbreaker', 'Scrapheap', 'Torque',
  'Boilerplate', 'Piston Pete', 'Clankzilla', 'Ironclad',
];

const HOUSE_ROBOTS = {
  clank:    { name: 'SIR CLANK', kind: 'ram', hp: 999, mass: 2.6, top: 82, dmg: 16, rare: false },
  overlord: { name: 'OVERLORD',  kind: 'axe', hp: 999, mass: 3.1, top: 86, dmg: 22, rare: true },
};

// Constrained symmetric procedural arena generator (seeded per heat)
function generateArena(seed, heatIndex = 0) {
  const r = makeRng((seed * 7919 + heatIndex * 104729 + 31) >>> 0);
  const theme = ARENA_THEMES[Math.floor(r() * ARENA_THEMES.length)];
  const ax = theme.ax;
  const ay = theme.ay;

  // Symmetric pit patterns (2 or 4 pits, always well clear of spawn ring)
  const pitPattern = Math.floor(r() * 3);
  let holes = [];
  if (pitPattern === 0) {
    const px = Math.round(ax * (0.64 + r() * 0.12));
    const py = Math.round(ay * (0.58 + r() * 0.14));
    holes = [[-px, -py], [px, -py], [-px, py], [px, py]];
  } else if (pitPattern === 1) {
    const px = Math.round(ax * 0.72);
    const py = Math.round(ay * 0.74);
    holes = [[0, -py], [0, py], [px, py * 0.85], [-px, -py * 0.85]];
  } else {
    const px = Math.round(ax * 0.68);
    holes = [[-px, 0], [px, 0]];
  }

  // Floor saws (0 to 2, clear of pits)
  const saws = [];
  if (r() < 0.75) {
    const sy = Math.round(ay * 0.76);
    if (holes.every(h => Math.hypot(h[0], h[1] + sy) > 75)) saws.push([0, -sy]);
    if (holes.every(h => Math.hypot(h[0], h[1] - sy) > 75)) saws.push([0, sy]);
  }

  // Symmetric pillars (0, 2, or 4, well clear of pits & centre)
  const pillars = [];
  const pStyle = Math.floor(r() * 3);
  if (pStyle === 1) {
    const px = Math.round(ax * 0.44), py = Math.round(ay * 0.42);
    if (holes.every(h => Math.hypot(h[0] - px, h[1] - py) > 72)) {
      pillars.push([-px, -py, 22], [px, -py, 22], [-px, py, 22], [px, py, 22]);
    }
  } else if (pStyle === 2) {
    const px = Math.round(ax * 0.48);
    if (holes.every(h => Math.hypot(h[0] - px, h[1]) > 72)) {
      pillars.push([-px, 0, 24], [px, 0, 24]);
    }
  }

  const hill = r() < 0.45 ? { r: 84, h: 34 } : null;

  // Varied round-ending escalation event per heat
  const events = ['pits', 'house', 'walls'];
  const event = events[(heatIndex + Math.floor(r() * 3)) % 3];
  const houseKind = r() < 0.25 ? 'overlord' : 'clank';

  return {
    id: `gen_${seed}_${heatIndex}`,
    label: theme.name,
    modes: ['career', 'bots'],
    ax,
    ay,
    round: false,
    holes,
    saws,
    pillars,
    hill,
    bowl: 0,
    event,
    houseKind,
    text: `${theme.name} · Event: ${event === 'house' ? HOUSE_ROBOTS[houseKind].name : event === 'walls' ? 'Closing Walls' : 'Pit Release'}`,
  };
}

const ARENAS = {
  pit: {
    id: 'pit',
    label: 'The Pit',
    modes: ['career', 'bots', 'tops'],
    ax: 290,
    ay: 206,
    round: false,
    holes: [[-200, -126], [200, -126], [-200, 126], [200, 126]],
    saws: [[0, -166], [0, 166]],
    pillars: [],
    hill: null,
    bowl: 0,
    event: 'pits',
    text: 'Open steel floor with a pit near each corner and two floor saws.',
  },
  hill: {
    id: 'hill',
    label: 'The Hill',
    modes: ['career', 'bots', 'tops'],
    ax: 370,
    ay: 240,
    round: false,
    holes: [[0, -188], [0, 188], [324, 194], [-324, -194]],
    saws: [[-312, 198], [312, -198]],
    pillars: [[-172, -98, 24], [172, -98, 24], [-172, 98, 24], [172, 98, 24]],
    hill: { r: 88, h: 36 },
    bowl: 0,
    event: 'house',
    houseKind: 'clank',
    text: 'Wide arena with four padded pillars and a central ramp.',
  },
  bowl: {
    id: 'bowl',
    label: 'The Bowl',
    modes: ['tops'],
    ax: 272,
    ay: 272,
    round: true,
    holes: [[0, -232], [232, 0], [0, 232], [-232, 0]],
    saws: [],
    pillars: [[-108, -108, 13], [108, -108, 13], [-108, 108, 13], [108, 108, 13]],
    hill: null,
    bowl: 125,
    event: 'pits',
    text: 'Sloped circular dish that pulls every top back toward the centre.',
  },
};

function getArena(keyOrObj) {
  if (keyOrObj && typeof keyOrObj === 'object') return keyOrObj;
  return ARENAS[keyOrObj] || ARENAS.pit;
}

function wallY(arena, x) {
  return arena.round ? Math.sqrt(Math.max(0, arena.ax * arena.ax - x * x)) : arena.ay;
}

function insideArena(arena, x, y, margin = 0) {
  if (arena.round) {
    const d = Math.hypot(x, y);
    const limit = arena.ax - margin;
    return d > limit ? [(x / d) * limit, (y / d) * limit] : [x, y];
  }
  return [
    clamp(x, -arena.ax + margin, arena.ax - margin),
    clamp(y, -arena.ay + margin, arena.ay - margin),
  ];
}

function floorLift(arena, x, y) {
  const h = arena.hill;
  if (!h) return 0;
  const d = (x * x + y * y) / (h.r * h.r);
  return d < 1 ? h.h * (1 - d) ** 2 : 0;
}

function floorSlope(arena, x, y) {
  const d = Math.hypot(x, y) || 1;
  if (arena.bowl) {
    const k = -arena.bowl * clamp((d - 68) / 136, 0, 1);
    return [(x / d) * k, (y / d) * k];
  }
  const h = arena.hill;
  if (!h || d > h.r) return [0, 0];
  const u = d / h.r;
  const k = GRAVITY * 0.37 * (4 * h.h / h.r) * u * (1 - u * u);
  return [(x / d) * k, (y / d) * k];
}

function sawOffsetX(index, time) {
  return Math.sin(time * 1.3 + index * 2.4) * 26;
}

const DEFAULT_OPTIONS = {
  crates: true,
  saws: true,
  holes: true,
  grow: true,
  comeback: false,
  aiDebug: false,
  freeze: true,
  shake: true,
  numbers: true,
  speed: 1,
  damage: 1,
  dashes: 1,
};

const BOTS = {
  stock: {
    name: 'Stock Rig',
    c: '#b0bec5',
    alt: '#e8c170',
    role: 'Blank Chassis',
    text: 'Neutral bare-metal frame. Bolt on a Flipper, Spinner, Hammer, Crusher, or Wedge kit in the garage.',
  },
  flip: {
    name: 'Pancake',
    c: '#e8c170',
    alt: '#73bed3',
    role: 'Flipper',
    text: 'Two pneumatic flips per tank. Launches rivals upside down and toward pits.',
  },
  grab: {
    name: 'Nipper',
    c: '#df84a5',
    alt: '#a8ca58',
    role: 'Crusher',
    text: 'Flanks rivals, clamps on with hydraulic jaws, and drags them into hazards.',
  },
  spin: {
    name: 'Whizzer',
    c: '#73bed3',
    alt: '#e8c170',
    role: 'Spinner',
    text: 'Full-body spinning blade. Devastating when spun up, vulnerable while recovering.',
  },
  axe: {
    name: 'Bonk',
    c: '#a8ca58',
    alt: '#df84a5',
    role: 'Hammer',
    text: 'Heavy overhead hammer that bypasses front wedges. A whiff sticks the head briefly.',
  },
  ram: {
    name: 'Barge',
    c: '#cf573c',
    alt: '#a8ca58',
    role: 'Wedge',
    text: 'Thick front plough deflects spinners and shoves hard. Weak to overhead hits.',
  },
  saw: {
    name: 'Buzzsaw',
    c: '#f59e0b',
    alt: '#73bed3',
    role: 'Shredder',
    text: 'Slow, heavy tank with a horizontal front saw. Stand in front of it and get shredded.',
  },
  lance: {
    name: 'Joust',
    c: '#c084fc',
    alt: '#e8c170',
    role: 'Spear',
    text: 'Long-reach pneumatic spike that stabs and stuns rivals before they close in.',
  },
  comet: {
    name: 'Comet',
    c: '#73bed3',
    alt: '#e8c170',
    role: 'Attacker',
    text: 'Light and fast. Its dash hits hardest, but heavy rivals send it flying.',
  },
  boulder: {
    name: 'Big Daddy',
    c: '#a8ca58',
    alt: '#df84a5',
    role: 'Defender',
    text: 'Heavyweight that holds the centre. Its dash triggers a shockwave on impact.',
  },
  dodger: {
    name: 'Dodger',
    c: '#e8c170',
    alt: '#73bed3',
    role: 'Stamina',
    text: 'Keeps distance and outlasts rivals. Its dash phases through and slices.',
  },
  leech: {
    name: 'Leech',
    c: '#df84a5',
    alt: '#a8ca58',
    role: 'Drain',
    text: 'Reverse-spin hunter. Its dash steals spin energy on contact.',
  },
  magnet: {
    name: 'Magnet',
    c: '#cf573c',
    alt: '#73bed3',
    role: 'Control',
    text: 'Tight orbit. Its dash pulls nearby rivals inward, even over pit rims.',
  },
};

const ROBOT_KINDS = ['flip', 'spin', 'axe', 'grab', 'ram', 'saw', 'lance'];
const TOP_KINDS = ['comet', 'boulder', 'dodger', 'leech', 'magnet'];

// Balanced base chassis stats. Matchups emerge from armour geometry & weapon physics, not hidden damage tables.
const BOT_STATS = {
  stock: { hp: 118, mass: 1.12, top: 94, turn: 4.1, cd: 0.0,  reach: 0,  wide: 0,  dmg: 8.5,  frontArmor: 0.14 },
  flip: { hp: 118, mass: 1.04, top: 96, turn: 4.2, cd: 2.1,  reach: 28, wide: 21, dmg: 15.0, frontArmor: 0.10 },
  grab: { hp: 120, mass: 1.14, top: 95, turn: 4.3, cd: 2.35, reach: 29, wide: 21, dmg: 3.2,  frontArmor: 0.10 },
  spin: { hp: 95,  mass: 0.98, top: 97, turn: 4.3, cd: 0.0,  reach: 0,  wide: 0,  dmg: 7.6,  frontArmor: 0.00 },
  axe:  { hp: 120, mass: 1.18, top: 88, turn: 4.2, cd: 2.05, reach: 34, wide: 22, dmg: 18.0, frontArmor: 0.12 },
  ram:   { hp: 120, mass: 1.36, top: 98,  turn: 3.9, cd: 1.75, reach: 0,  wide: 0,  dmg: 10.2, frontArmor: 0.28 },
  saw:   { hp: 136, mass: 1.42, top: 80,  turn: 3.3, cd: 0.50, reach: 28, wide: 23, dmg: 4.8,  frontArmor: 0.24 },
  lance: { hp: 118, mass: 1.14, top: 96,  turn: 4.1, cd: 1.75, reach: 42, wide: 20, dmg: 16.5, frontArmor: 0.14 },
};

const TOP_STATS = {
  comet:   { mass: 1.00, ram: 1.25, speed: 122, dash: 325, every: 3.4, ring: 0.50, tire: 0.70, think: 1.5 },
  boulder: { mass: 1.35, ram: 0.88, speed: 100, dash: 255, every: 4.0, ring: 0.30, tire: 0.70, think: 2.2 },
  dodger:  { mass: 1.08, ram: 1.00, speed: 128, dash: 300, every: 3.3, ring: 0.62, tire: 0.48, think: 2.2 },
  leech:   { mass: 1.00, ram: 0.96, speed: 114, dash: 285, every: 3.6, ring: 0.46, tire: 0.78, think: 1.7 },
  magnet:  { mass: 1.20, ram: 1.08, speed: 108, dash: 265, every: 3.9, ring: 0.36, tire: 0.70, think: 1.9 },
};

const ITEMS = {
  mine: 'Mine',
  oil: 'Oil slick',
  shield: 'Shield',
  boost: 'Rocket boost',
  zap: 'Zapper',
};
const ITEM_KEYS = Object.keys(ITEMS);

// Quick Bots mode upgrades (simple between-round picks)
const QUICK_UPS = {
  motor:  ['Bigger motor', '15% faster top speed'],
  plate:  ['Heavy plating', '+22 health, harder to shove'],
  spikes: ['Ram spikes', 'Ramming hits 50% harder'],
  tyres:  ['Sticky tyres', 'Turns quicker, shakes off stuns'],
  reload: ['Quick reload', 'Weapon ready 20% sooner'],
  hook:   ['Grapple hook', 'Climbs out of a pit once per round'],
  spring: ['Spring steel', 'Flips 20% harder', 'flip'],
  bite:   ['Longer bite', 'Holds on 40% longer', 'grab'],
  blade:  ['Heavier blade', 'Blade hits 20% harder', 'spin'],
  head:   ['Bigger hammer', 'Hammer hits 20% harder', 'axe'],
  plough: ['Wider plough', 'Shoves 20% harder', 'ram'],
};

const TOP_UPS = {
  edge:    ['Sharper edge', 'Clashes hit 20% harder'],
  lead:    ['Lead weight', '30% harder to shove'],
  bearing: ['Smooth bearing', 'Spins longer before toppling'],
  extra:   ['Extra dash', 'Hold one more dash charge'],
  quick:   ['Fast recharge', 'Dashes recharge 30% faster'],
  hook:    ['Rim spring', 'Bounces out of a pit once per round'],
};

// 4 clear hardware slots + 1 AI Chip slot
const HARDWARE_SLOTS = {
  weapon: { label: 'Weapon', cap: 1, col: '#f0b840' },
  armour: { label: 'Armour', cap: 1, col: '#6cc5e0' },
  wheels: { label: 'Drive',  cap: 1, col: '#92d050' },
  gadget: { label: 'Tech',   cap: 1, col: '#e05a3c' },
};
const SLOTS = {
  ...HARDWARE_SLOTS,
  brain: { label: 'AI', cap: 1, col: '#c58af9' },
};

// Named Utility AI tactics that bots evaluate and adapt via bandit reinforcement
const TACTICS = {
  brawl:       { label: 'Brawl',       high: 'Trades head-on in close range',       low: 'Avoids head-on trades' },
  flank:       { label: 'Flank',       high: 'Circles behind wedges and hammers',   low: 'Rarely circles wide' },
  pitPush:     { label: 'Pit Push',    high: 'Lines up angles to shove into pits',  low: 'Ignores pit angles' },
  kite:        { label: 'Kite',        high: 'Backs off while weapon recharges',    low: 'Stays glued in even on cooldown' },
  bail:        { label: 'Bail Out',    high: 'Peels out of 3-bot pileups',          low: 'Dives straight into pileups' },
  opportunist: { label: 'Opportunist', high: 'Pounces on stunned or flipped bots',  low: 'Sticks to its current rival' },
};
const TACTIC_KEYS = Object.keys(TACTICS);

// Mechanical part combos (specific interactions, not generic tag-chasing)
const COMBOS = [
  {
    id: 'inferno',
    name: 'Chain Fire',
    color: '#cf573c',
    check: u => (u.flame && (u.hot || u.react)),
    text: 'Burning bots spread fire to anyone they collide with.',
  },
  {
    id: 'vortex',
    name: 'Magnet Slam',
    color: '#73bed3',
    check: u => (u.pull && (u.quake || u.tooth || u.crush || u.teeth)),
    text: 'Big Magnet briefly stalls pulled rivals so heavy hits land clean.',
  },
  {
    id: 'slipdrop',
    name: 'Skid & Pit',
    color: '#e8c170',
    check: u => ((u.razor || u.layer) && (u.cannon || u.wedge || u.suplex || u.winch)),
    text: 'Sliding or mine-blasted rivals lose pit rim grip.',
  },
  {
    id: 'juggernaut',
    name: 'Juggernaut',
    color: '#a8ca58',
    check: u => (u.plate && u.tracks),
    text: 'High-speed collisions emit a shockwave and resist stun.',
  },
  {
    id: 'overclock',
    name: 'Jet Cycle',
    color: '#df84a5',
    check: u => (u.jets && (u.tank || u.gyro || u.double || u.steam)),
    text: 'Sidestepping with Side Jets shaves 1s off weapon cooldown.',
  },
];

// Tiered parts (Tier 1 = Heat 1 basics & primary weapons, Tier 2 = Heats 2-3 mods & AI, Tier 3 = Heat 4+ heavy arena tech)
const PARTS = {
  // Tier 1: Primary Weapons (converts Stock Rig into a weapon class)
  conv_flip: { tier: 1, slot: 'weapon', name: 'Flipper',  cost: 4, only: 'stock', convertsTo: 'flip', text: 'Pneumatic flipper arm. Launches bots upside down.' },
  conv_spin: { tier: 1, slot: 'weapon', name: 'Spinner',  cost: 4, only: 'stock', convertsTo: 'spin', text: 'Full-body spinning blade. Huge hit when spun up.' },
  conv_axe:  { tier: 1, slot: 'weapon', name: 'Hammer',   cost: 4, only: 'stock', convertsTo: 'axe',  text: 'Overhead hammer. Crushes through front wedges.' },
  conv_grab: { tier: 1, slot: 'weapon', name: 'Crusher',  cost: 4, only: 'stock', convertsTo: 'grab', text: 'Hydraulic pincer jaws. Clamps and drags rivals.' },
  conv_ram:   { tier: 1, slot: 'weapon', name: 'Wedge',    cost: 4, only: 'stock', convertsTo: 'ram',   text: 'Heavy armoured plough. Deflects blades and shoves.' },
  conv_saw:   { tier: 1, slot: 'weapon', name: 'Buzzsaw',  cost: 4, only: 'stock', convertsTo: 'saw',   text: 'Fast front circular saw. Grinds through armour.' },
  conv_lance: { tier: 1, slot: 'weapon', name: 'Spear',    cost: 4, only: 'stock', convertsTo: 'lance', text: 'Long pneumatic spike. Stabs and stuns at range.' },

  // Tier 1: Impactful Chassis & Drive (available Heat 1)
  plate:  { tier: 1, slot: 'armour', name: 'Spiked Armour',  cost: 3, text: '+28 HP, heavier, reflects thorn damage on contact.' },
  light:  { tier: 1, slot: 'armour', name: 'Nitro Frame',    cost: 3, text: '+15% speed & turn, opening turbo surge, -12 HP.' },
  motor:  { tier: 1, slot: 'wheels', name: 'Ram Booster',    cost: 3, text: '+12% speed and ramming hits 45% harder.' },
  tyres:  { tier: 1, slot: 'wheels', name: 'Mag-Grip Tyres', cost: 3, text: 'Fast turns, shakes off stuns, resists pit shoves.' },

  // Tier 1: Class Weapon Mods (available right from Heat 1 so builds feel exciting immediately)
  cannon: { tier: 1, slot: 'weapon', name: 'Power Piston',  cost: 4, only: 'flip', text: 'Throws flipped bots much further.' },
  hot:    { tier: 1, slot: 'weapon', name: 'Heated Plate',  cost: 4, only: 'flip', text: 'Flipped rivals catch fire.' },
  tank:   { tier: 1, slot: 'weapon', name: 'Twin Gas Tank', cost: 4, only: 'flip', text: 'Flipper refills much faster.' },

  tooth:  { tier: 1, slot: 'weapon', name: 'Heavy Tooth',   cost: 4, only: 'spin', text: 'Harder blade hit, slightly slower spin-up.' },
  razor:  { tier: 1, slot: 'weapon', name: 'Tyre Shredder', cost: 4, only: 'spin', text: 'Blade hits make rivals slide about.' },
  gyro:   { tier: 1, slot: 'weapon', name: 'Flywheel',      cost: 4, only: 'spin', text: 'Keeps partial spin after a hit.' },

  quake:  { tier: 1, slot: 'weapon', name: 'Quake Head',    cost: 4, only: 'axe',  text: 'Hammer hits shockwave nearby rivals.' },
  pike:   { tier: 1, slot: 'weapon', name: 'Spike Head',    cost: 4, only: 'axe',  text: 'Never sticks on a miss and hits harder.' },
  double: { tier: 1, slot: 'weapon', name: 'Double Tap',    cost: 4, only: 'axe',  text: 'Chance to swing again immediately.' },

  crush:  { tier: 1, slot: 'weapon', name: 'Crusher Jaws',  cost: 4, only: 'grab', text: 'Bites deal much heavier damage.' },
  arms:   { tier: 1, slot: 'weapon', name: 'Long Jaws',     cost: 4, only: 'grab', text: 'Longer reach and wider clamp.' },
  suplex: { tier: 1, slot: 'weapon', name: 'Suplex Lift',   cost: 4, only: 'grab', text: 'Hurls clamped rivals overhead.' },

  wedge:  { tier: 1, slot: 'weapon', name: 'Low Wedge',     cost: 4, only: 'ram',   text: 'Heavy shunts tip rivals over.' },
  teeth:  { tier: 1, slot: 'weapon', name: 'Ram Spikes',    cost: 4, only: 'ram',   text: 'Ramming shunts deal more damage.' },
  steam:  { tier: 1, slot: 'weapon', name: 'Turbo Drive',   cost: 4, only: 'ram',   text: 'Shunt ready again much sooner.' },

  diamond: { tier: 1, slot: 'weapon', name: 'Diamond Blade', cost: 4, only: 'saw',   text: 'Saw cuts deeper and shreds armour.' },
  sawrev:  { tier: 1, slot: 'weapon', name: 'Overdrive Saw', cost: 4, only: 'saw',   text: 'Saw strikes much more rapidly.' },
  sawheat: { tier: 1, slot: 'weapon', name: 'Friction Heat', cost: 4, only: 'saw',   text: 'Saw hits ignite rivals for burn damage.' },

  tip:     { tier: 1, slot: 'weapon', name: 'Titanium Tip',  cost: 4, only: 'lance', text: 'Spear thrusts deal much more damage.' },
  stroke:  { tier: 1, slot: 'weapon', name: 'Long Stroke',   cost: 4, only: 'lance', text: 'Extended spear reach and harder knockback.' },
  piston:  { tier: 1, slot: 'weapon', name: 'Rapid Piston',  cost: 4, only: 'lance', text: 'Spear reloads much faster.' },

  // Tier 2: Advanced Armour, Drive, Tech & AI
  spaced: { tier: 2, slot: 'armour', name: 'Ablative Plates', cost: 5, text: 'Periodically blocks a hit completely.' },
  react:  { tier: 2, slot: 'armour', name: 'Blast Panels',    cost: 5, text: 'Heavy hits blast the attacker back.' },
  tracks: { tier: 2, slot: 'wheels', name: 'Tank Tracks',     cost: 5, text: 'Very hard to shove, slightly slower.' },
  jets:   { tier: 2, slot: 'wheels', name: 'Side Thrusters',  cost: 5, text: 'Sidesteps incoming weapon windups.' },
  winch:  { tier: 2, slot: 'gadget', name: 'Pit Winch',       cost: 4, text: 'Pulls out of a pit once per heat.' },
  horn:   { tier: 2, slot: 'gadget', name: 'Air Horn',        cost: 4, text: 'Blasts nearby rivals away.' },

  berserk: { tier: 2, slot: 'brain', name: 'Berserker',     cost: 4, text: '2 fast hits trigger +20% speed & power.' },
  flanker: { tier: 2, slot: 'brain', name: 'Flanker',       cost: 4, text: 'Circles behind rivals (+18% flank hit).' },
  pitboss: { tier: 2, slot: 'brain', name: 'Pit Hunter',    cost: 4, text: 'Lines up pit angles (+30% pit shove).' },
  vulture: { tier: 2, slot: 'brain', name: 'Opportunist',   cost: 4, text: 'Pounces on stunned or flipped bots.' },
  brawler: { tier: 2, slot: 'brain', name: 'Scrapper',      cost: 4, text: '+16% damage in multi-bot pileups.' },
  grudge:  { tier: 2, slot: 'brain', name: 'Counter-Punch', cost: 4, text: 'Targets whoever hit it (+20% counter).' },

  // Tier 3: Heavy Arena Tech (Heat 4+)
  flame:  { tier: 3, slot: 'gadget', name: 'Flamethrower',  cost: 7, text: 'Torches rivals in front, setting them alight.' },
  pull:   { tier: 3, slot: 'gadget', name: 'Electromagnet', cost: 7, text: 'Periodically yanks nearby rivals inward.' },
  layer:  { tier: 3, slot: 'gadget', name: 'Mine Dropper',  cost: 7, text: 'Drops live mines behind your bot.' },
  pulse:  { tier: 3, slot: 'gadget', name: 'Shock Ring',    cost: 7, text: 'Heavy hits emit a knockback shockwave.' },
  repair: { tier: 3, slot: 'gadget', name: 'Repair Arm',    cost: 7, text: 'Repairs HP when out of combat.' },
};

// Rebalanced mid-round Wild Cards (exciting twists without invalidating builds)
const WILD_CARDS = {
  again:  ['Second wind',     'Revive once on wreck with 30% health.'],
  hatch:  ['Escape hatch',    'Climb out of the next pit you fall into.'],
  boom:   ['Dead man switch', 'Explode on wreck, blasting nearby rivals.'],
  vamp:   ['Scrap eater',     'Heal for 35% of the damage you deal.'],
  gamble: ['Loaded dice',     'Every hit deals between 0.5x and 2.0x damage.'],
  huge:   ['Growth spurt',    '+28 health, heavier, +18% damage, slightly slower.'],
  turbo:  ['Stuck throttle',  'Automatic rocket boost every 5 seconds.'],
  bounty: ['Bounty',          'The healthiest rival takes 30% more damage from all sources.'],
  overclk:['Overclock',       '+25% damage and reload speed, but take 20% more damage.'],
  rain:   ['Mine ring',       'Four live mines drop around the centre of the floor.'],
  emp:    ['EMP burst',       'Stuns nearby rivals for 1.1s and interrupts windups.'],
  copy:   ['Copycat',         'Borrow one gadget from each rival for this round.'],
};

// Single-player Career Ladder: 5 escalating stages using the exact same fight & garage system
const LADDER_STAGES = [
  {
    name: 'Heat 1: Scrapyard Qualifier',
    arena: 'pit',
    scrapBonus: 11,
    rivals: [
      { name: 'Rustbucket', kind: 'ram', ups: { motor: 1 } },
    ],
  },
  {
    name: 'Heat 2: Pit Runners',
    arena: 'pit',
    scrapBonus: 13,
    rivals: [
      { name: 'Springjaw', kind: 'flip', ups: { pitboss: 1, tyres: 1 } },
      { name: 'Snip-Snap', kind: 'grab', ups: { arms: 1, plate: 1 } },
    ],
  },
  {
    name: 'Heat 3: Hilltop Gauntlet',
    arena: 'hill',
    scrapBonus: 15,
    rivals: [
      { name: 'Buzzkill', kind: 'spin', ups: { vulture: 1, gyro: 1, motor: 1 } },
      { name: 'Anvil',    kind: 'axe',  ups: { grudge: 1, pike: 1, tracks: 1 } },
    ],
  },
  {
    name: 'Heat 4: Four-Way Mayhem',
    arena: 'hill',
    scrapBonus: 17,
    rivals: [
      { name: 'Skyhook',   kind: 'flip', ups: { pitboss: 1, cannon: 2, winch: 1 } },
      { name: 'Vicegrip',  kind: 'grab', ups: { brawler: 1, crush: 2, plate: 2, flame: 1 } },
      { name: 'Dozer Mk2', kind: 'ram',  ups: { berserk: 1, wedge: 2, tracks: 2 } },
    ],
  },
  {
    name: 'Grand Final: House Champion',
    arena: 'pit',
    scrapBonus: 20,
    rivals: [
      { name: 'Sir Shreds-a-Lot', kind: 'spin', ups: { flanker: 1, tooth: 3, react: 2, jets: 2, nail: 2 } },
      { name: 'Doomhammer',       kind: 'axe',  ups: { berserk: 1, quake: 3, plate: 2, tracks: 2, pull: 2 } },
    ],
  },
];

function buildUpgradeMap(partsObj, wildObj) {
  const out = {};
  for (const [k, p] of Object.entries(partsObj)) out[k] = [p.name, p.text, p.only];
  for (const [k, w] of Object.entries(wildObj)) out[k] = w;
  out.core = ['Battery', 'More power capacity'];
  out.ok = ['Ready', ''];
  out.none = ['Out', ''];
  return out;
}

const MODES = {
  career: {
    label: 'Career',
    kinds: ROBOT_KINDS,
    ups: buildUpgradeMap(PARTS, WILD_CARDS),
    most: 4,
    how: 'Build your bot between rounds with parts, brains, and gadgets. Pure auto-battler.',
  },
  bots: {
    label: 'Quick Bots',
    kinds: ROBOT_KINDS,
    ups: QUICK_UPS,
    most: 4,
    how: 'Fast robot bouts with one upgrade between rounds. Pure auto-battler.',
  },
  tops: {
    label: 'Spinning Tops',
    kinds: TOP_KINDS,
    ups: TOP_UPS,
    most: 4,
    how: 'Autonomous top clashes. Last one spinning wins.',
  },
};
