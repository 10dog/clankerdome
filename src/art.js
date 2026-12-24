// Voxel bot renderer, painted arenas, WebGL2 spotlight/shockwave shader, and procedural Web Audio.
// Depends on data.js.

const K = 0.72;
const KZ = 0.7;
let ART_W = 980;
let ART_H = 588;
let CX = 490;
let CY = 304;

function fitArt(arena) {
  ART_W = arena.ax * 2 + 400;
  ART_H = Math.round(arena.ay * K * 2) + 292;
  CX = ART_W / 2;
  CY = Math.round(arena.ay * K) + 156;
}
fitArt(ARENAS.pit);

const sx = x => CX + x;
const sy = (y, z = 0) => CY + y * K - z * KZ;
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// ---------- Voxel bots ----------
const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const PLAYER_PAINTS = {
  gold:   { name: 'Gold',   hex: '#f0c446', shades: ['#f0c446', '#c68b20', '#845514'] },
  cyan:   { name: 'Cyan',   hex: '#4dd0e1', shades: ['#4dd0e1', '#1e88e5', '#154360'] },
  red:    { name: 'Red',    hex: '#ef5350', shades: ['#ef5350', '#b71c1c', '#6e1414'] },
  lime:   { name: 'Lime',   hex: '#9ccc65', shades: ['#9ccc65', '#558b2f', '#264d19'] },
  pink:   { name: 'Pink',   hex: '#f06292', shades: ['#f06292', '#ad1457', '#6a1238'] },
  violet: { name: 'Violet', hex: '#ba68c8', shades: ['#ba68c8', '#7b1fa2', '#4a148c'] },
  orange: { name: 'Orange', hex: '#ff8a3d', shades: ['#ff8a3d', '#d84315', '#7f2409'] },
  white:  { name: 'White',  hex: '#e2e8f0', shades: ['#e2e8f0', '#94a3b8', '#475569'] },
};

const PAINT = {
  stock: ['#b0bec5', '#78909c', '#455a64'],
  flip: ['#e8c170', '#be772b', '#884b2b'],
  grab: ['#df84a5', '#a23e8c', '#752438'],
  spin: ['#73bed3', '#4f8fba', '#253a5e'],
  axe: ['#a8ca58', '#75a743', '#25562e'],
  ram: ['#cf573c', '#a53030', '#752438'],
  saw: ['#f59e0b', '#d97706', '#92400e'],
  lance: ['#c084fc', '#9333ea', '#581c87'],
  comet: ['#73bed3', '#4f8fba', '#253a5e'],
  boulder: ['#a8ca58', '#75a743', '#468232'],
  dodger: ['#e8c170', '#de9e41', '#be772b'],
  leech: ['#df84a5', '#a23e8c', '#7a367b'],
  magnet: ['#cf573c', '#a53030', '#752438'],
};
const REPAINT = {
  stock: [PAINT.flip, PAINT.spin, PAINT.axe],
  flip: [PAINT.spin, PAINT.axe, PAINT.grab],
  grab: [PAINT.axe, PAINT.flip, PAINT.spin],
  spin: [PAINT.flip, PAINT.grab, PAINT.axe],
  axe: [PAINT.grab, PAINT.spin, PAINT.flip],
  ram: [PAINT.axe, PAINT.spin, PAINT.flip],
  saw: [PAINT.spin, PAINT.axe, PAINT.grab],
  lance: [PAINT.flip, PAINT.spin, PAINT.axe],
  comet: [PAINT.flip, PAINT.grab, PAINT.boulder],
  boulder: [PAINT.grab, PAINT.flip, PAINT.comet],
  dodger: [PAINT.comet, PAINT.leech, PAINT.boulder],
  leech: [PAINT.boulder, PAINT.dodger, PAINT.comet],
  magnet: [PAINT.comet, PAINT.dodger, PAINT.boulder],
};
const TOPLOOK = {
  comet: { arms: 3, R: 14 },
  boulder: { arms: 6, R: 16.5, big: true },
  dodger: { arms: 2, R: 13 },
  leech: { arms: 5, R: 13.5, back: true },
  magnet: { arms: 2, R: 15.5, big: true, tips: true },
};

function buildVoxels(kind, ups = {}, repaint = 0) {
  const grid = new Map();
  const key = (p, x, y, z) => `${p},${x},${y},${z}`;
  const fill = (p, [x0, x1], [y0, y1], [z0, z1], fn) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          const c = typeof fn === 'string' ? fn : fn(x, y, z);
          if (c) grid.set(key(p, x, y, z), [p, x, y, z, c]);
        }
      }
    }
  };
  const wheel = (x0, side, r) =>
    fill(0, [x0 - r, x0 + r], side > 0 ? [12, 15] : [-15, -12], [0, r * 2], (x, y, z) => {
      const d = Math.hypot(x - x0, z - r);
      return d > r + 0.3 ? null : d < 1.6 ? '#a8b5b2' : d < 2.8 ? '#394a50' : '#151d28';
    });
  const eyes = (x, y, z) => {
    for (const s of [-1, 1]) {
      fill(0, [x, x + 3], s > 0 ? [y, y + 4] : [-y - 4, -y], [z, z + 4], (a, b, c) =>
        a === x + 3 && c < z + 4 && c > z && Math.abs(Math.abs(b) - y - 1.5) < 1 ? '#090a14' : '#ebede9'
      );
    }
  };

  if (kind === 'stock') {
    // Neutral bare-metal prototype frame with hazard front bumper & 4 wheels
    fill(0, [-16, 13], [-11, 11], [3, 12], (x, y, z) => {
      if (z > 11 - Math.max(0, x - 6) * 0.5) return null;
      if (x > 10) return (y + 20) % 4 < 2 ? '#f0b840' : '#151d28';
      return z < 5 ? '#455a64' : (x + y + 40) % 8 < 2 ? '#78909c' : '#b0bec5';
    });
    for (const s of [-1, 1]) { wheel(-9, s, 5); wheel(6, s, 4); }
    eyes(2, 3, 10);
  } else if (kind === 'flip') {
    fill(0, [-18, 8], [-11, 11], [3, 13], (x, y, z) => {
      const top = 12 - Math.max(0, x + 1) * 0.75 - (Math.abs(y) > 9 ? 1.5 : 0);
      if (z > top) return null;
      return z < 5 ? '#884b2b' : Math.abs(y) < 3 && z > top - 1.2 ? '#cf573c' : x < -15 ? '#be772b' : '#e8c170';
    });
    fill(0, [-17, -13], [-7, 7], [12, 14], (x, y) => (Math.abs(y) > 4 ? '#577277' : null));
    eyes(-3, 3, 11);
    for (const s of [-1, 1]) { wheel(-11, s, 5); wheel(3, s, 4); }
    fill(1, [4, 22], [-10, 10], [0, 7], (x, y, z) => {
      const t = 6 - (x - 4) * 0.32;
      if (z > t || z < t - 1.6) return null;
      return x > 19 ? '#ebede9' : Math.abs(y) > 8 ? '#577277' : (x + 40 + Math.abs(y)) % 8 < 3 ? '#819796' : '#c7cfcc';
    });
  } else if (kind === 'spin') {
    fill(0, [-13, 13], [-12, 12], [2, 13], (x, y, z) => {
      const d = Math.hypot(x, y);
      if (z < 4) return d < 11 ? '#151d28' : null;
      if (z < 8) return d < 9 ? '#253a5e' : null;
      if (d > 12.5 - Math.max(0, z - 9) * 1.5) return null;
      return Math.abs(y) < 2 && x < 0 ? '#cf573c' : (Math.atan2(y, x) + 9) % 0.8 < 0.12 ? '#4f8fba' : '#73bed3';
    });
    fill(4, [-22, 22], [-22, 22], [4, 7], (x, y, z) => {
      const d = Math.hypot(x, y);
      const t = (((Math.atan2(y, x) / TAU) * 3) % 1 + 1) % 1;
      const R = t > 0.8 ? 22 : 17.5;
      if (d > R || d < 13) return null;
      return t > 0.8 ? (d > 18 ? '#ebede9' : '#cf573c') : (ups.blade || ups.tooth) ? '#de9e41' : z > 6 ? '#a8b5b2' : '#577277';
    });
    eyes(4, 2, 12);
  } else if (kind === 'axe') {
    fill(0, [-17, 11], [-10, 10], [3, 13], (x, y, z) => {
      if (z > 12 - Math.max(0, x - 3) * 0.7) return null;
      return z < 5 ? '#25562e' : Math.abs(y) > 8 && z > 10 ? '#75a743' : (x + 40) % 7 < 1 ? '#75a743' : '#a8ca58';
    });
    for (const s of [-1, 1]) {
      fill(0, [-17, 11], s > 0 ? [11, 15] : [-15, -11], [0, 8], (x, y, z) =>
        (x < -14 || x > 8) && (z < 2 || z > 6) ? null : z > 7 || z < 1 ? ((x + 40) % 3 ? '#151d28' : '#577277') : Math.abs(y) === 15 && z > 2 && z < 6 && (x + 40) % 7 < 4 ? '#e8c170' : '#202e37'
      );
    }
    fill(5, [-9, 19], [-1, 1], [13, 15], '#884b2b');
    const big = (ups.head || ups.quake) ? 2 : 0;
    fill(5, [18 - big, 25], [-7 - big, 7 + big], [10 - big, 18 + big], (x, y) =>
      Math.abs(y) > 5 + big ? '#ebede9' : Math.abs(y) > 3 ? '#819796' : '#a53030'
    );
    eyes(3, 3, 11);
  } else if (kind === 'saw') {
    // Buzzsaw: heavy squat armoured tank with a HUGE horizontal circular saw jutting out the front
    fill(0, [-17, 7], [-14, 14], [2, 13], (x, y, z) => {
      if (z > 12 - Math.max(0, x - 1) * 0.55) return null;
      return z < 5 ? '#92400e' : Math.abs(y) > 10 ? '#d97706' : '#f59e0b';
    });
    // Heavy tank treads
    for (const s of [-1, 1]) {
      fill(0, [-18, 9], s > 0 ? [13, 18] : [-18, -13], [0, 8], (x, y, z) =>
        z === 0 || z === 8 ? ((x + 30) % 3 ? '#151d28' : '#577277') : '#202e37'
      );
    }
    // Wide horizontal circular buzzsaw blade mounted out front (spins continuously via part 4)
    fill(4, [4, 28], [-15, 15], [4, 7], (x, y, z) => {
      const d = Math.hypot(x - 15, y);
      const a = Math.atan2(y, x - 15);
      const r = 11.5 + (((a * 12 / TAU) % 1 + 1) % 1 > 0.5 ? 2.2 : 0);
      if (d > r || x < 6) return null;
      return d > 10.2 ? '#ffffff' : d < 3.5 ? '#ef5350' : z > 5 ? '#cbd5e1' : '#64748b';
    });
    eyes(-4, 4, 12);
  } else if (kind === 'lance') {
    // Joust: narrow pointed dragster arrow silhouette with huge rear wheels, tail fin, and massive chrome jousting lance
    fill(0, [-18, 13], [-9, 9], [3, 11], (x, y, z) => {
      const halfW = clamp(9 - (x + 8) * 0.34, 2.5, 9);
      if (Math.abs(y) > halfW || z > 10 - Math.max(0, x - 2) * 0.45) return null;
      return z < 5 ? '#581c87' : Math.abs(y) < 2 && z > 8 ? '#ebede9' : x < -12 ? '#9333ea' : '#c084fc';
    });
    // Tall rear tail fin
    fill(0, [-18, -11], [-1, 1], [11, 20], (x, y, z) => (z > 18 - (x + 18) * 0.8 ? null : z > 15 ? '#ebede9' : '#9333ea'));
    // Oversized rear dragster wheels + tiny front casters
    for (const s of [-1, 1]) { wheel(-12, s, 6); wheel(7, s, 3); }
    // Massive jousting lance with handguard cone & bright chrome needle tip
    fill(1, [6, 13], [-5, 5], [4, 12], (x, y, z) => (Math.hypot(y, z - 8) > 4.6 ? null : '#9333ea'));
    fill(1, [12, 31], [-2, 2], [6, 10], (x, y, z) => {
      const rad = clamp(2.4 - (x - 12) * 0.11, 0.7, 2.4);
      if (Math.hypot(y, z - 8) > rad) return null;
      return x > 22 ? '#ffffff' : x > 16 ? '#e2e8f0' : '#94a3b8';
    });
    eyes(-5, 2, 10);
  } else if (kind === 'house_clank' || kind === 'house_overlord') {
    const boss = kind === 'house_overlord';
    const trim = boss ? '#e8c170' : '#cf573c';
    fill(0, [-20, 14], [-14, 14], [2, 16], (x, y, z) => {
      if (z > 15 - Math.max(0, x - 6) * 0.6) return null;
      if (z < 5) return '#090a14';
      if (Math.abs(y) > 11 && z > 10) return trim;
      return (x + y + 40) % 7 < 2 ? '#394a50' : '#151d28';
    });
    for (const s of [-1, 1]) {
      fill(0, [-19, 13], s > 0 ? [15, 18] : [-18, -15], [0, 9], (x, y, z) => (z < 2 || z > 7 ? '#090a14' : (x + 40) % 4 < 2 ? trim : '#202e37'));
    }
    // Glowing red visor eyes
    fill(0, [11, 14], [-8, 8], [11, 14], (x, y) => (Math.abs(y) > 2 && Math.abs(y) < 7 ? '#ff4040' : '#090a14'));
    // Heavy front ram / hazard bar
    fill(0, [15, 22], [-16, 16], [1, 10], (x, y, z) => ((y + z + 40) % 6 < 3 ? trim : '#202e37'));
    if (boss) {
      fill(5, [-6, 18], [-2, 2], [16, 19], '#e8c170');
      fill(5, [16, 25], [-9, 9], [12, 22], (x, y) => (Math.abs(y) > 6 ? '#ebede9' : '#cf573c'));
    }
  } else if (kind === 'ram') {
    fill(0, [-17, 9], [-11, 11], [3, 13], (x, y, z) => {
      if (z > 12 - Math.max(0, -x - 9) * 0.5) return null;
      return z < 5 ? '#752438' : Math.abs(y) < 4 && z > 10 ? '#a53030' : Math.abs(y) > 9 && z > 9 ? '#a53030' : '#cf573c';
    });
    for (const s of [-1, 1]) { wheel(-10, s, 6); wheel(4, s, 5); }
    eyes(1, 3, 12);
    fill(0, [10, 19], [-16, 16], [0, 11], (x, y, z) => {
      const f = 19 - z * 0.55 - Math.abs(y) * 0.12;
      if (x > f || x < f - 2.6) return null;
      return z > 9 ? '#ebede9' : (y + 40 + z) % 10 < 5 ? '#e8c170' : '#394a50';
    });
  } else if (TOPLOOK[kind]) {
    const { arms, R, big, back, tips } = TOPLOOK[kind];
    const [lite, main, deep] = PAINT[kind];
    fill(0, [-3, 3], [-3, 3], [0, 4], (x, y, z) => (Math.hypot(x, y) > z * 0.7 + 0.8 ? null : '#577277'));
    fill(0, [-20, 20], [-20, 20], [4, 9], (x, y, z) => {
      const d = Math.hypot(x, y);
      const t = ((((Math.atan2(y, x) / TAU) * arms * (back ? -1 : 1)) % 1) + 1) % 1;
      const edge = big ? (t < 0.5 ? R : R - 2.5) : R - 4 + t * 8.5;
      if (d > edge || ((z < 5 || z > 8) && d > edge - 2)) return null;
      if (tips && t < 0.5 && d > 11 && (t < 0.14 || t > 0.36)) return '#ebede9';
      return d > edge - 2.6 ? (ups.edge ? '#c7cfcc' : '#819796') : big ? (t < 0.5 ? main : deep) : (t > 0.6 ? lite : main);
    });
    fill(0, [-9, 9], [-9, 9], [9, 12], (x, y, z) => {
      const d = Math.hypot(x, y);
      if (d > 9 - (z - 9) * 1.2) return null;
      return Math.abs(x) < 2 || Math.abs(y) < 2 ? (kind === 'dodger' ? '#ebede9' : '#e8c170') : lite;
    });
    fill(0, [-3, 3], [-3, 3], [12, 15], (x, y) => (Math.hypot(x, y) > 3 ? null : ups.hook ? '#cf573c' : '#ebede9'));
    if (ups.lead) {
      fill(0, [-12, 12], [-12, 12], [9, 10], (x, y) => {
        const d = Math.hypot(x, y);
        return d > 12.4 || d < 9.5 ? null : '#394a50';
      });
    }
  } else {
    // Grabber (Nipper)
    fill(0, [-16, 12], [-11, 11], [3, 15], (x, y, z) => {
      const d = ((x + 2) / 14.5) ** 2 + (y / 11.8) ** 2 + ((z - 3) / 12) ** 2;
      if (d > 1) return null;
      return z < 5 ? '#752438' : Math.abs(y) < 2 && z > 7 ? '#7a367b' : (x + 50) % 9 < 1 && x < -3 ? '#a23e8c' : '#df84a5';
    });
    for (const s of [-1, 1]) {
      fill(0, [-15, 9], s > 0 ? [11, 15] : [-15, -11], [0, 8], (x, y, z) =>
        (x < -12 || x > 6) && (z < 2 || z > 6) ? null : z > 7 || z < 1 ? ((x + 40) % 3 ? '#151d28' : '#577277') : Math.abs(y) === 15 && z > 2 && z < 6 && (x + 40) % 6 < 3 ? '#819796' : '#202e37'
      );
      for (let t = 0; t <= 1; t += 0.025) {
        const x = Math.round(8 + 17 * t);
        const y = Math.round(s * (7 + 6 * Math.sin(Math.PI * t * 0.9) - 6 * t));
        fill(s > 0 ? 2 : 3, [x, x + 1], [y - 1, y + 1], [4, t > 0.8 ? 7 : 8], t > 0.82 ? '#ebede9' : t < 0.2 ? '#577277' : '#73bed3');
      }
    }
    eyes(3, 3, 10);
  }

  // Visible part attachments
  if (ups.spaced || ups.react) {
    for (const s of [-1, 1]) fill(0, [-14, 6], s > 0 ? [17, 18] : [-18, -17], [4, 10], x => ((x + 14) % 7 === 6 ? null : ups.react ? '#cf573c' : '#c7cfcc'));
  }
  if (ups.tracks) {
    for (const s of [-1, 1]) fill(0, [-16, 8], s > 0 ? [13, 17] : [-17, -13], [0, 5], (x, y, z) => (z === 0 || z === 5 ? ((x + 16) % 4 < 2 ? '#394a50' : '#151d28') : '#202e37'));
  }
  if (ups.nail) fill(0, [-6, 9], [6, 9], [14, 17], (x, y, z) => (x > 1 ? (y > 6 && y < 9 && z < 17 ? '#a8b5b2' : null) : '#394a50'));
  if (ups.flame) {
    fill(0, [-14, -8], [-9, -5], [12, 18], '#cf573c');
    fill(0, [-7, 12], [-8, -7], [13, 14], x => (x > 10 ? '#e8c170' : '#577277'));
  }
  if (ups.pull) fill(0, [-12, -4], [-4, 4], [14, 18], (x, y, z) => (Math.abs(y) < 2 && z > 15 ? null : z > 16 ? '#ebede9' : '#a53030'));
  if (ups.layer) fill(0, [-23, -17], [-6, 6], [5, 9], (x, y) => ((y + 6) % 4 < 2 ? '#e8c170' : '#241527'));
  if (ups.pulse) fill(0, [-10, 2], [-6, 6], [14, 15], (x, y) => { const d = Math.hypot(x + 4, y); return d < 6.4 && d > 4 ? '#73bed3' : null; });
  if (ups.repair) fill(0, [-12, -10], [4, 6], [13, 21], (x, y, z) => (z > 18 ? '#a8ca58' : '#577277'));
  if (ups.winch) fill(0, [-14, -10], [-3, 3], [12, 16], (x, y) => (y % 2 ? '#a8ca58' : '#468232'));
  if (ups.horn) fill(0, [-4, 6], [-4, 0], [14, 18], (x, y, z) => (Math.hypot(y + 2, z - 16) < (x + 6) * 0.22 + 0.4 ? '#e8c170' : null));
  if (ups.jets) for (const s of [-1, 1]) fill(0, [-9, -5], s > 0 ? [16, 20] : [-20, -16], [6, 9], (x, y) => (Math.abs(y) > 18 ? '#73bed3' : '#577277'));
  if (ups.plate) for (const s of [-1, 1]) fill(0, [-12, 4], s > 0 ? [16, 17] : [-17, -16], [3, 10], (x, y, z) => ((x === -11 || x === 3) && (z === 4 || z === 9) ? '#ebede9' : '#4f8fba'));
  if (ups.spikes) for (const s of [-1, 1]) for (const x0 of [-14, -5, 4]) fill(0, [x0 - 1, x0 + 1], s > 0 ? [16, 21] : [-21, -16], [5, 7], (x, y, z) => (Math.hypot(x - x0, z - 6) > (21.5 - Math.abs(y)) * 0.32 ? null : '#c7cfcc'));
  if (ups.motor) fill(0, [-23, -17], [-4, 4], [6, 12], (x, y, z) => (Math.hypot(y, z - 9) > 3.6 ? null : x < -21 ? '#cf573c' : '#394a50'));
  if (ups.hook) fill(0, [-12, -8], [-2, 2], [13, 19], (x, y, z) => (z > 16 || (x === -10 && !y) ? '#a8ca58' : null));

  if (repaint) {
    const from = PAINT[kind];
    const to = typeof repaint === 'string' && PLAYER_PAINTS[repaint]
      ? PLAYER_PAINTS[repaint].shades
      : REPAINT[kind][(repaint - 1) % 3];
    if (from && to) {
      for (const v of grid.values()) {
        const idx = from.indexOf(v[4]);
        if (idx >= 0) v[4] = to[idx];
      }
    }
  }

  // Keep only exposed surface voxels + precompute normals
  const out = [];
  for (const [p, x, y, z, c] of grid.values()) {
    const n = [0, 0, 0];
    let open = 0;
    for (const [i, j, k] of NEIGHBORS) {
      if (!grid.has(key(p, x + i, y + j, z + k))) {
        n[0] += i;
        n[1] += j;
        n[2] += k;
        open++;
      }
    }
    if (open) {
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      out.push({ p, x, y, z, n: [n[0] / l, n[1] / l, n[2] / l], c: hexRgb(c), burnt: false });
    }
  }
  return out;
}

// Standalone 3D voxel miniature for every Career part (rendered on shop cards and slots)
const PART_VOX_CACHE = new Map();
function buildPartVoxels(partKey) {
  if (PART_VOX_CACHE.has(partKey)) return PART_VOX_CACHE.get(partKey);
  const grid = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const fill = ([x0, x1], [y0, y1], [z0, z1], fn) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          const c = typeof fn === 'string' ? fn : fn(x, y, z);
          if (c) grid.set(key(x, y, z), [x, y, z, c]);
        }
      }
    }
  };

  const p = PARTS[partKey];
  const slot = p?.slot;
  if (slot === 'brain') {
    // Silicon AI chip with glowing pins
    const col = { berserk: '#cf573c', flanker: '#73bed3', pitboss: '#e8c170', vulture: '#df84a5', brawler: '#a8ca58', grudge: '#a884f3' }[partKey] || '#73bed3';
    fill([-9, 9], [-9, 9], [4, 10], (x, y, z) => (Math.abs(x) <= 5 && Math.abs(y) <= 5 && z >= 9 ? col : '#202e37'));
    for (const s of [-1, 1]) {
      for (const i of [-6, -2, 2, 6]) {
        fill([i - 1, i + 1], s > 0 ? [10, 13] : [-13, -10], [4, 6], '#e8c170');
        fill(s > 0 ? [10, 13] : [-13, -10], [i - 1, i + 1], [4, 6], '#e8c170');
      }
    }
  } else if (partKey === 'cannon' || partKey === 'hot' || partKey === 'tank' || partKey === 'conv_flip') {
    const hi = partKey === 'hot' ? '#cf573c' : partKey === 'tank' ? '#73bed3' : '#e8c170';
    fill([-12, 12], [-9, 9], [2, 9], (x, y, z) => {
      const top = 8 - (x + 12) * 0.25;
      if (z > top || z < top - 2.4) return null;
      return x > 8 ? '#ebede9' : Math.abs(y) < 3 ? hi : '#819796';
    });
    if (partKey === 'tank') fill([-12, -5], [-7, 7], [7, 13], (x, y) => (Math.abs(y) > 2 ? '#73bed3' : '#394a50'));
  } else if (partKey === 'tooth' || partKey === 'razor' || partKey === 'gyro' || partKey === 'conv_spin') {
    const rim = partKey === 'tooth' ? '#e8c170' : partKey === 'razor' ? '#cf573c' : '#73bed3';
    fill([-14, 14], [-14, 14], [5, 10], (x, y) => {
      const d = Math.hypot(x, y);
      if (d > 14 || d < 4) return null;
      return d > 11 ? rim : d < 7 ? '#253a5e' : '#a8b5b2';
    });
  } else if (partKey === 'quake' || partKey === 'pike' || partKey === 'double' || partKey === 'conv_axe') {
    fill([-14, 6], [-2, 2], [6, 9], '#884b2b');
    const col = partKey === 'quake' ? '#e8c170' : partKey === 'pike' ? '#73bed3' : '#a8ca58';
    fill([4, 13], [-9, 9], [2, 14], (x, y) => (Math.abs(y) > 6 ? '#ebede9' : Math.abs(y) > 3 ? col : '#a53030'));
  } else if (partKey === 'crush' || partKey === 'arms' || partKey === 'suplex' || partKey === 'conv_grab') {
    const col = partKey === 'crush' ? '#cf573c' : partKey === 'suplex' ? '#e8c170' : '#df84a5';
    for (const s of [-1, 1]) {
      for (let t = 0; t <= 1; t += 0.04) {
        const x = Math.round(-10 + 22 * t);
        const y = Math.round(s * (4 + 8 * Math.sin(Math.PI * t * 0.85)));
        fill([x, x + 2], [y - 1, y + 1], [4, 10], t > 0.8 ? '#ebede9' : col);
      }
    }
  } else if (partKey === 'wedge' || partKey === 'teeth' || partKey === 'steam' || partKey === 'conv_ram') {
    const col = partKey === 'teeth' ? '#ebede9' : partKey === 'steam' ? '#73bed3' : '#e8c170';
    fill([-8, 11], [-13, 13], [1, 13], (x, y, z) => {
      const f = 11 - z * 0.8;
      if (x > f || x < f - 4) return null;
      return z > 10 ? col : (y + 30) % 6 < 3 ? '#cf573c' : '#394a50';
    });
  } else if (partKey === 'plate' || partKey === 'spaced' || partKey === 'react' || partKey === 'light') {
    const col = partKey === 'react' ? '#cf573c' : partKey === 'spaced' ? '#c7cfcc' : partKey === 'light' ? '#a8ca58' : '#4f8fba';
    fill([-11, 11], [-4, 4], [2, 14], (x, y, z) => {
      if (partKey === 'light' && Math.abs(x) < 7 && z > 4 && z < 12) return null;
      return (Math.abs(x) === 9 && (z === 4 || z === 12)) ? '#ebede9' : col;
    });
  } else if (partKey === 'motor' || partKey === 'tyres' || partKey === 'tracks' || partKey === 'jets') {
    if (partKey === 'tracks') {
      fill([-13, 13], [-7, 7], [2, 11], (x, y, z) => (z === 2 || z === 11 ? ((x + 20) % 4 < 2 ? '#577277' : '#151d28') : '#202e37'));
    } else if (partKey === 'jets') {
      fill([-10, 10], [-7, 7], [4, 12], (x, y, z) => (Math.hypot(y, z - 8) > 5.5 ? null : x > 7 ? '#73bed3' : '#577277'));
    } else if (partKey === 'motor') {
      fill([-11, 11], [-7, 7], [3, 13], (x, y, z) => (Math.hypot(y, z - 8) > 5.5 ? null : x < -7 ? '#cf573c' : (x + 20) % 4 === 0 ? '#e8c170' : '#394a50'));
    } else {
      fill([-9, 9], [-6, 6], [1, 15], (x, y, z) => { const d = Math.hypot(x, z - 8); return d > 7.5 ? null : d < 3 ? '#e8c170' : '#151d28'; });
    }
  } else if (partKey === 'nail') {
    fill([-12, 12], [-4, 4], [5, 11], (x, y, z) => (x > 2 ? (Math.abs(y) <= 2 && z < 10 ? '#a8b5b2' : null) : '#394a50'));
  } else if (partKey === 'flame') {
    fill([-12, -2], [-6, 6], [3, 13], '#cf573c');
    fill([-1, 13], [-2, 2], [6, 10], x => (x > 9 ? '#e8c170' : '#577277'));
  } else if (partKey === 'pull') {
    fill([-9, 9], [-9, 9], [3, 12], (x, y) => (x > -2 && Math.abs(y) < 4 ? null : x > 5 ? '#ebede9' : '#a53030'));
  } else if (partKey === 'layer') {
    fill([-10, 10], [-10, 10], [3, 9], (x, y) => (Math.hypot(x, y) > 10 ? null : Math.hypot(x, y) < 3 ? '#cf573c' : '#577277'));
  } else if (partKey === 'pulse') {
    fill([-12, 12], [-12, 12], [5, 9], (x, y) => { const d = Math.hypot(x, y); return d > 12 || d < 7 ? null : '#73bed3'; });
  } else if (partKey === 'repair') {
    fill([-3, 3], [-3, 3], [2, 15], (x, y, z) => (z > 10 ? '#a8ca58' : '#577277'));
    fill([-8, 8], [-2, 2], [11, 14], '#a8ca58');
  } else if (partKey === 'winch') {
    fill([-8, 8], [-7, 7], [3, 11], (x, y) => (y % 2 ? '#a8ca58' : '#468232'));
    fill([7, 13], [-2, 2], [6, 12], '#ebede9');
  } else {
    // Air horn / default
    fill([-10, 10], [-7, 7], [3, 13], (x, y, z) => (Math.hypot(y, z - 8) < (x + 12) * 0.28 + 1 ? '#e8c170' : null));
  }

  const out = [];
  for (const [x, y, z, c] of grid.values()) {
    const n = [0, 0, 0];
    let open = 0;
    for (const [i, j, k] of NEIGHBORS) {
      if (!grid.has(key(x + i, y + j, z + k))) {
        n[0] += i; n[1] += j; n[2] += k; open++;
      }
    }
    if (open) {
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      out.push({ p: 0, x, y, z, n: [n[0] / l, n[1] / l, n[2] / l], c: hexRgb(c), burnt: false });
    }
  }
  PART_VOX_CACHE.set(partKey, out);
  return out;
}

const BOX = 112;
const zbuf = new Float32Array(BOX * BOX);

function createBoxCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = BOX;
  return c;
}

function paintBot(ctx, vox, o) {
  const img = (ctx._img ??= ctx.createImageData(BOX, BOX));
  const D = img.data;
  D.fill(0);
  zbuf.fill(-1e9);

  const cy = Math.cos(o.yaw);
  const sn = Math.sin(o.yaw);
  const ct = Math.cos(o.tum);
  const st = Math.sin(o.tum);
  const mid = BOX / 2;
  const dark = o.dark ?? 1;
  const fa = o.kind === 'flip' ? -Math.max(-0.12, o.arm) * 1.05 : 0;
  const ha = o.kind === 'axe' ? o.arm * 1.02 - 0.95 : 0;
  const sa = o.spin || 0;
  const ja = o.kind === 'grab' ? 0.5 - o.arm * 0.52 : 0;

  for (const v of vox) {
    let { x, y, z } = v;
    let [a, b, c] = v.n;
    if (v.p === 1 && fa) {
      const C = Math.cos(fa), S = Math.sin(fa), X = x - 4, Z = z - 5;
      x = 4 + X * C + Z * S; z = 5 - X * S + Z * C;
      [a, c] = [a * C + c * S, -a * S + c * C];
    }
    if (v.p > 1 && v.p < 4 && ja) {
      const s = v.p === 2 ? 1 : -1, C = Math.cos(ja * s), S = Math.sin(ja * s), X = x - 8, Y = y - 7 * s;
      x = 8 + X * C - Y * S; y = 7 * s + X * S + Y * C;
      [a, b] = [a * C - b * S, a * S + b * C];
    }
    if (v.p === 1 && o.kind === 'lance' && o.arm) {
      x += Math.max(0, o.arm) * 6;
    }
    if (v.p === 4) {
      const px = o.kind === 'saw' ? 15 : 0;
      const C = Math.cos(sa), S = Math.sin(sa), X = x - px;
      x = px + X * C - y * S; y = X * S + y * C;
      [a, b] = [a * C - b * S, a * S + b * C];
    }
    if (v.p === 5) {
      const C = Math.cos(ha), S = Math.sin(ha), X = x + 8, Z = z - 13;
      x = -8 + X * C + Z * S; z = 13 - X * S + Z * C;
      [a, c] = [a * C + c * S, -a * S + c * C];
    }

    z -= 7;
    [x, z] = [x * ct + z * st, -x * st + z * ct];
    [a, c] = [a * ct + c * st, -a * st + c * ct];
    z += 7;
    [x, y] = [x * cy - y * sn, x * sn + y * cy];
    [a, b] = [a * cy - b * sn, a * sn + b * cy];

    if (o.lean) z -= (x * Math.cos(o.prec) + y * Math.sin(o.prec)) * o.lean;

    const X = Math.round(mid + x - 0.5);
    const Y = Math.round(mid + 14 + y * K - z * KZ - 0.5);
    const depth = y * KZ + z * K;
    const l = a * -0.35 + b * 0.25 + c * 0.85;
    const shade = (l > 0.62 ? 1.12 : l > 0.15 ? 0.92 : l > -0.3 ? 0.7 : 0.5) * dark;

    let [R, G, B] = v.c;
    if (v.burnt) { R = R * 0.25 + 14; G = G * 0.22 + 12; B = B * 0.25 + 18; }
    if (o.white) { R = G = B = 255; } else { R *= shade; G *= shade; B *= shade; }

    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const px = X + i;
        const py = Y + j;
        if (px < 1 || py < 1 || px >= BOX - 1 || py >= BOX - 1) continue;
        const q = py * BOX + px;
        if (depth <= zbuf[q]) continue;
        zbuf[q] = depth;
        D[q * 4] = R;
        D[q * 4 + 1] = G;
        D[q * 4 + 2] = B;
        D[q * 4 + 3] = 255;
      }
    }
  }

  // 1px dark silhouette outline
  for (let y = 1; y < BOX - 1; y++) {
    for (let x = 1; x < BOX - 1; x++) {
      const q = y * BOX + x;
      if (zbuf[q] > -1e8) continue;
      if (zbuf[q - 1] > -1e8 || zbuf[q + 1] > -1e8 || zbuf[q - BOX] > -1e8 || zbuf[q + BOX] > -1e8) {
        D[q * 4] = 9;
        D[q * 4 + 1] = 10;
        D[q * 4 + 2] = 20;
        D[q * 4 + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- Painted stage ----------
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const vn = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y);
  const s = v => v * v * (3 - 2 * v);
  const fx = s(x - i), fy = s(y - j);
  const q = (a, b) => hash(a * 57.3 + b * 131.7);
  return (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy;
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const TOPWALL = 26;

function paintStage(arena) {
  const im = new ImageData(ART_W, ART_H);
  const P = Object.fromEntries(Object.entries({
    f0: '#202e37', f1: '#394a50', f2: '#577277', seam: '#151d28',
    gold: '#de9e41', gold2: '#be772b', red: '#a53030', red2: '#752438',
    blue: '#3c5e8b', blue2: '#253a5e', cap: '#819796', cap2: '#577277', ink: '#090a14',
  }).map(([k, v]) => [k, hexRgb(v)]));

  const floor = (wx, wy, x, y, d, n, shade) => {
    const v = n + (d - 0.5) * 0.22 + shade;
    let c = v > 0.66 ? P.f2 : v > 0.36 ? P.f1 : v > 0.12 ? P.f0 : P.seam;
    const far = Math.hypot(wx, wy);
    const worn = vn(x * 0.17 + 40, y * 0.2) > 0.36;
    const gx = (wx + 1000) % 50, gy = (wy + 1000) % 50;
    const at = Math.atan2(wy, wx);

    if (arena.round) {
      const g = far % 45, q = ((at / TAU) * 16 + 16) % 1;
      if (g < 1.3 || (far > 45 && Math.min(q, 1 - q) * far * 0.39 < 0.5)) c = P.seam;
      if (worn && (Math.abs(far - 68) < 2.4 || far < 5)) c = d > 0.3 ? P.gold : P.gold2;
    } else if (gx < 1 || gy < 1.4) {
      c = P.seam;
    } else if ((gx < 5 && gx > 3 || gx > 46 && gx < 48) && (gy < 6 && gy > 3.5 || gy > 45 && gy < 47.5)) {
      c = P.cap2;
    }

    if (arena.hill) {
      const e = far - arena.hill.r;
      if (e > -5 && e < 2) c = (at * 14 + 100) % 1 < 0.5 ? (d > 0.3 ? P.gold : P.gold2) : P.seam;
      const m = far % 28;
      if (worn && far > 34 && far < 78 && ((at / TAU) * 8 + 8.5) % 1 < 0.2 && m < 6) c = d > 0.3 ? P.gold : P.gold2;
    }

    if (!arena.round && !arena.hill) {
      if (worn && (Math.abs(far - 52) < 2.6 || far < 5)) c = d > 0.3 ? P.gold : P.gold2;
      const ch = Math.abs(wx) - 74 + Math.abs(wy) * 0.7;
      if (worn && Math.abs(wy) < 26 && ((ch > 0 && ch < 7) || (ch > 14 && ch < 21))) c = d > 0.3 ? P.gold : P.gold2;
    }

    for (const [hx, hy] of arena.saws) {
      if (Math.abs(wx - hx) < 44 && Math.abs(wy - hy) < 5) {
        c = Math.abs(wy - hy) < 2.4 && Math.abs(wx - hx) < 41 ? P.ink : (x + y) % 8 < 4 ? P.gold : P.seam;
      }
    }
    for (const [hx, hy, r] of arena.pillars) {
      const q = Math.hypot(wx - hx, wy - hy);
      if (q < r + 5) c = (x + y) % 8 < 4 ? P.gold : P.seam;
      else if (Math.hypot(wx - hx - 8, wy - hy - 6) < r + 9) c = c.map(val => val * 0.6);
    }
    return c;
  };

  const noise = (x, y) => vn(x * 0.05, y * 0.07) * 0.6 + vn(x * 0.22, y * 0.3) * 0.4;
  const dots = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const put = (x, y, c) => {
    const i = (y * ART_W + x) * 4;
    im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255;
  };

  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const wx = x - CX, wy = (y - CY) / K;
      const d = dots(x, y), n = noise(x, y);
      const edge = wallY(arena, wx), far = Math.hypot(wx, wy);
      const top = CY - edge * K, low = CY + edge * K;
      const wide = Math.abs(wx) < arena.ax + (arena.round ? 0 : 9);
      let c;

      if (Math.abs(wx) < arena.ax && Math.abs(wy) < edge) {
        const u = far / arena.ax;
        c = y < top + 5 ? P.seam : floor(wx, wy, x, y, d, n, arena.bowl ? (u - 0.62) * 0.55 + (far > 68 ? (-wy / arena.ax) * 0.16 : 0) : 0);
      } else if (wide && y <= top && y > top - TOPWALL) {
        const seg = Math.floor((wx + 1000) / 40) % 2;
        const h = top - y;
        c = h > TOPWALL - 5 ? P.cap : h > TOPWALL - 7 ? P.ink : h < 4 ? ((x + y) % 10 < 5 ? P.gold : P.seam) : seg ? (n + d * 0.3 > 0.55 ? P.red : P.red2) : (n + d * 0.3 > 0.55 ? P.blue : P.blue2);
        if ((wx + 1000) % 40 < 1.5 && h < TOPWALL - 5) c = P.ink;
      } else if (arena.round ? far < arena.ax + 9 : wide && y > top - TOPWALL && y < low + 4) {
        c = arena.round
          ? (far > arena.ax + 7 || far < arena.ax + 2 ? P.ink : P.cap2)
          : (Math.abs(wx) > arena.ax + 7 || Math.abs(wx) < arena.ax + 2 ? P.ink : P.cap2);
      } else {
        const row = Math.floor(y / 9);
        const cx = x + (row % 2) * 5 + hash(row) * 7;
        const id = Math.floor(cx / 10);
        const hx = cx - id * 10 - 5;
        const hy = y - row * 9 - 4 - hash(id + row * 71) * 2;
        const r = Math.hypot(hx, hy);
        const s = hash(id * 3.3 + row * 17);
        c = r < 2.7
          ? (s > 0.5 ? [36, 30, 52] : [28, 34, 56])
          : hy > 1 && Math.abs(hx) < 4.2
          ? (s > 0.82 ? [58, 26, 48] : s > 0.6 ? [22, 38, 62] : [22, 20, 38])
          : [10, 10, 22];
      }
      put(x, y, c);
    }
  }

  if (arena.hill) {
    const r = arena.hill.r;
    for (let wx = -r; wx <= r; wx++) {
      for (let wy = -r; wy <= r; wy += 0.5) {
        const h = floorLift(arena, wx, wy);
        if (h <= 0) continue;
        const x = CX + wx;
        const y = Math.round(CY + wy * K - h * KZ);
        const gx = floorLift(arena, wx + 1, wy) - floorLift(arena, wx - 1, wy);
        const gy = floorLift(arena, wx, wy + 1) - floorLift(arena, wx, wy - 1);
        put(x, y, floor(wx, wy, x, y, dots(x, y), noise(x, y), h * 0.009 + gx * 0.42 - gy * 0.5));
      }
    }
  }
  return im;
}

function paintFrontWall(arena) {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  const g = c.getContext('2d');
  for (let x = CX - arena.ax - 9; x < CX + arena.ax + 9; x++) {
    const y = Math.round(CY + wallY(arena, x - CX) * K) - 7;
    const i = x - CX + arena.ax + 9;
    if (arena.round && Math.abs(x - CX) >= arena.ax) continue;
    const bar = (from, n, col) => { g.fillStyle = col; g.fillRect(x, y + from, 1, n); };
    bar(0, 34, '#090a14');
    if (i < 1 || i > arena.ax * 2 + 16) continue;
    bar(1, 4, '#a8b5b2');
    if (i % 40 > 1) bar(7, 20, Math.floor(i / 40) % 2 ? '#752438' : '#253a5e');
    if (i % 10 < 5) bar(27, 4, '#de9e41');
  }
  return c;
}

const pillarCache = {};
const PILLAR_TALL = 34;

function getPillarSprite(r) {
  return (pillarCache[r] ??= (() => {
    const c = document.createElement('canvas');
    const hh = Math.ceil(r * K);
    c.width = r * 2 + 3;
    c.height = PILLAR_TALL + hh * 2 + 3;
    const g = c.getContext('2d');
    const m = r + 1;
    for (let q = -r - 1; q <= r + 1; q++) {
      const e = Math.sqrt(Math.max(0, (r + 1) ** 2 - q * q)) * K;
      const y0 = hh + 1;
      const u = q / r;
      for (let j = 0; j <= PILLAR_TALL + e; j++) {
        const y = j - (j < e ? 0 : e);
        const k = u < -0.55 ? 0 : u < 0.1 ? 1 : u < 0.6 ? 2 : 3;
        const red = (y > 7 && y < 15) || (y > 21 && y < 28);
        g.fillStyle = Math.abs(q) > r - 0.5 || j > PILLAR_TALL + e - 1.2
          ? '#090a14'
          : (red ? ['#cf573c', '#cf573c', '#a53030', '#752438'] : ['#c7cfcc', '#a8b5b2', '#819796', '#577277'])[k];
        g.fillRect(m + q, Math.round(y0 + j), 1, 1);
      }
    }
    for (let j = -hh; j <= hh; j++) {
      for (let q = -r; q <= r; q++) {
        const d = Math.hypot(q, j / K);
        if (d > r) continue;
        g.fillStyle = d > r - 1.5 ? '#ebede9' : d > r * 0.55 ? '#819796' : d > r * 0.55 - 1.6 ? '#394a50' : '#577277';
        g.fillRect(m + q, hh + 1 + j, 1, 1);
      }
    }
    c.foot = PILLAR_TALL + hh + 1;
    return c;
  })());
}

// ---------- WebGL2 screen shader ----------
const FRAG_SRC = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D ground, over, light;
uniform vec2 res, ART;
uniform vec3 lens;
uniform float air, kick, flash, dim;
uniform vec4 hole[4], wave[6], spot[6];

float dith(vec2 p) {
  ivec2 i = ivec2(p) & 3;
  int b[16] = int[](${BAYER});
  return (float(b[i.y * 4 + i.x]) + .5) / 16.;
}

vec3 scene(vec2 p) {
  vec4 top = texture(over, p / ART);
  vec3 c = texture(ground, p / ART).rgb;
  if (p.x < 0. || p.y < 0. || p.x > ART.x || p.y > ART.y) { c = vec3(.035, .035, .08); top = vec4(0.); }
  vec3 em = vec3(0.);
  for (int i = 0; i < 4; i++) {
    if (hole[i].z < 1.) continue;
    vec2 q = (p - hole[i].xy) / vec2(hole[i].z, hole[i].z * ${K});
    float e = length(q);
    if (e < 1.) {
      vec2 far = q + vec2(0., -13. / (hole[i].z * ${K}));
      float wall = step(1., length(far));
      c = mix(vec3(.012, .01, .03), vec3(.17, .11, .2) * (1. + .5 * step(.5, fract(atan(q.y, q.x) * 5.))), wall * step(q.y, 0.));
      em += vec3(.5, .1, .06) * smoothstep(1.1, .0, length(q - vec2(0., .35))) * (.32 + .12 * sin(air * 3. + float(i)) + hole[i].w);
    } else if (e < 1. + 6. / hole[i].z) {
      c = step(.5, fract(atan(q.y, q.x) * 3.8197 / 2.)) > .5 ? vec3(.87, .62, .25) : vec3(.06, .07, .11);
      if (e < 1. + 1.6 / hole[i].z) c = vec3(.66, .71, .7);
    }
  }
  if (top.a > 0.) { c = mix(c, top.rgb / top.a, top.a); em *= 1. - top.a; }
  float d = dith(p);
  vec3 amb = vec3(.46, .46, .68) + .22 * top.a;
  vec3 l = texture(light, p / ART).rgb;
  float beam = 0.;
  vec3 pool = vec3(0.);
  for (int i = 0; i < 6; i++) {
    if (spot[i].w <= 0.) continue;
    vec2 q = (p - spot[i].xy) / vec2(1., .72);
    float r = spot[i].z;
    vec3 col = i < 4 ? vec3(1., .92, .78) : i == 4 ? vec3(.45, .5, 1.) : vec3(.9, .4, .85);
    float s = smoothstep(r, r * .72, length(q) + (d - .5) * 7.);
    pool += col * s * spot[i].w;
    vec2 src = vec2(ART.x * .5 + (float(i) - 2.5) * 110., -60.);
    float t = (p.y - src.y) / (spot[i].y - src.y);
    if (t > 0. && t < 1.) {
      float mid = mix(src.x, spot[i].x, t);
      beam += smoothstep(1., .55, abs(p.x - mid) / (4. + r * t) + (d - .5) * .25) * (1.05 - t) * .16 * spot[i].w;
    }
  }
  pool = min(pool, vec3(1.15));
  vec3 lit = c * (amb + pool * (.85 - .5 * top.a)) + c * min(l * 1.6, vec3(1.6 - 1.1 * top.a)) + (1. - .6 * top.a) * floor(l * 7. + d) / 7. * .26 + em;
  return lit + beam * vec3(.62, .68, 1.) + flash * vec3(1., .95, .9);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 p = (at - res * .5) / lens.z + lens.xy;
  float glow = 0.;
  for (int i = 0; i < 6; i++) {
    if (wave[i].w <= 0.) continue;
    vec2 v = (p - wave[i].xy) * vec2(1., 1.39);
    float r = length(v);
    float front = 12. + 330. * wave[i].z * (1. - wave[i].z * .35);
    float x = (r - front) / (9. + wave[i].w * 8.);
    float big = exp(-x * x) * exp(-wave[i].z * 4.) * wave[i].w;
    p -= v / max(r, 1.) * big * 9.;
    glow += big;
  }
  p = floor(p) + .5;
  vec3 c = scene(p);
  if (kick > .5) {
    vec2 s = vec2(floor(kick), 0.);
    c.r = scene(p + s).r;
    c.b = scene(p - s).b;
  }
  c += glow * vec3(.3, .34, .42) * .5;
  vec2 e = at / res - .5;
  c *= (1. - dot(e, e) * .75) * dim;
  o = vec4(c, 1.);
}`;

class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }));
    if (!gl) throw Error('WebGL 2 is required.');

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, `#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1., 0, 1); }`));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const locs = {};
    this.at = name => (locs[name] ??= gl.getUniformLocation(prog, name));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    this.g = {};
    this.tex = ['ground', 'over', 'light'].map((name, i) => {
      const c = document.createElement('canvas');
      this.g[name] = c.getContext('2d');
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.at(name), i);
      return name;
    });

    this.stages = {};
    this.arenaObj = ARENAS.pit;
    this.setArena('pit');
  }

  setArena(keyOrObj) {
    const arena = getArena(keyOrObj);
    const id = arena.id || String(keyOrObj);
    if (this.now === id) return;
    this.now = id;
    this.arenaObj = arena;
    fitArt(arena);
    for (const g of Object.values(this.g)) {
      g.canvas.width = ART_W;
      g.canvas.height = ART_H;
      g.imageSmoothingEnabled = false;
    }
    const cached = (this.stages[id] ??= { floor: paintStage(arena), front: paintFrontWall(arena) });
    this.stage = cached.floor;
    this.front = cached.front;
    this.cam = [CX, CY, 1];
    this.wipe();
  }

  wipe() {
    this.g.ground.putImageData(this.stage, 0, 0);
  }

  size() {
    const c = this.canvas;
    const a = this.arenaObj;
    const asp = c.clientWidth / Math.max(1, c.clientHeight);
    const h = Math.round(Math.max(a.ay * K * 2 + (a.round ? 150 : 82), (a.ax * 2 + 30) / asp));
    const w = Math.round(h * asp);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    return [w, h];
  }

  draw(u) {
    const gl = this.gl;
    const [w, h] = this.size();
    gl.viewport(0, 0, w, h);
    this.tex.forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.g[name].canvas);
    });
    gl.uniform2f(this.at('res'), w, h);
    gl.uniform2f(this.at('ART'), ART_W, ART_H);
    gl.uniform3f(this.at('lens'), ...u.lens);
    for (const n of ['air', 'kick', 'flash', 'dim']) gl.uniform1f(this.at(n), u[n]);
    for (const n of ['hole', 'wave', 'spot']) gl.uniform4fv(this.at(n), u[n].flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

const glowCache = {};
function getGlow(r, col) {
  return (glowCache[r + col] ??= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, col);
    grad.addColorStop(0.35, col + '88');
    grad.addColorStop(1, col + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, r * 2, r * 2);
    return c;
  })());
}

// ---------- Procedural Web Audio (SFX, UI Sounds, and Built-in Studio Music) ----------
class Noise {
  constructor() {
    this.on = true;
    this.hype = 0;
    this.hush = false;
    this.heavy = true;
    this.sfxVol = 0.65;
    this.musicVol = 0.35;
    this.demoScale = 1;
    this.mood = 'menu';
    this.stepIdx = 0;
    this.nextNote = 0;
    this.musicTimer = null;
  }

  wake() {
    if (!this.ctx) {
      const C = (this.ctx = new AudioContext());
      const comp = C.createDynamicsCompressor();
      comp.connect(C.destination);
      this.out = C.createGain();
      this.musicOut = C.createGain();
      this.out.connect(comp);
      this.musicOut.connect(comp);
      const b = (this.buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate));
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applyGains();
      this.startMusicLoop();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyGains() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.on ? this.sfxVol * 0.8 * this.demoScale : 0, t, 0.05);
    if (this.musicOut) this.musicOut.gain.setTargetAtTime(0, t, 0.05);
  }

  setDemoQuiet(isDemo) {
    const next = isDemo ? 0.24 : 1;
    if (this.demoScale === next) return;
    this.demoScale = next;
    this.applyGains();
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVol = clamp(musicVol, 0, 1);
    this.sfxVol = clamp(sfxVol, 0, 1);
    this.applyGains();
  }

  setMuted(muted) {
    this.on = !muted;
    this.applyGains();
  }

  setMusic(mood) {
    if (this.mood === mood) return;
    this.mood = mood;
    this.applyGains();
  }

  // Subtle mechanical UI sounds (short damped clicks & ratchets — zero arcade boops/beeps)
  ui(kind = 'click') {
    this.wake();
    if (!this.ctx || !this.on || this.sfxVol <= 0.01) return;
    const C = this.ctx, t = C.currentTime;
    const tick = (freq, q, v, dur, delay = 0) => {
      const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
      s.buffer = this.buf;
      f.type = 'bandpass';
      f.frequency.setValueAtTime(freq, t + delay);
      f.Q.setValueAtTime(q, t + delay);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(v, t + delay + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      s.connect(f).connect(g).connect(this.out);
      s.start(t + delay, Math.random());
      s.stop(t + delay + dur + 0.01);
    };
    const knock = (freq, v, dur, delay = 0) => {
      const o = C.createOscillator(), g = C.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.55), t + delay + dur);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(v, t + delay + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g).connect(this.out);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.01);
    };
    if (kind === 'click') {
      tick(2200, 2.2, 0.14, 0.022);
    } else if (kind === 'back') {
      tick(1200, 1.8, 0.13, 0.028);
    } else if (kind === 'buy') {
      knock(150, 0.24, 0.055);
      tick(2600, 3.0, 0.18, 0.035, 0.03);
    } else if (kind === 'sell') {
      tick(1800, 2.0, 0.14, 0.03);
      knock(120, 0.18, 0.06, 0.025);
    } else if (kind === 'convert') {
      knock(135, 0.34, 0.08);
      tick(1600, 1.5, 0.24, 0.06, 0.03);
      tick(3200, 3.5, 0.16, 0.05, 0.08);
    } else if (kind === 'start') {
      knock(120, 0.35, 0.1);
      tick(1400, 1.4, 0.22, 0.08, 0.02);
    }
  }

  startMusicLoop() {
    // Procedural 1-bar music loop removed; audio tracks can be loaded here later.
  }

  playMusicStep(step, t, stepDur) {
    const C = this.ctx, m = this.mood;
    const trigOsc = (freq, endFreq, dur, vol, type, cutoff = 1200) => {
      const o = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t + dur);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cutoff, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(g).connect(this.musicOut);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    const trigNoise = (freq, dur, vol, type = 'highpass') => {
      const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain();
      s.buffer = this.buf;
      b.type = type;
      b.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(b).connect(g).connect(this.musicOut);
      s.start(t, Math.random());
      s.stop(t + dur + 0.02);
    };

    // Clean, steady grooves per game state (no dissonant noise)
    const kickPat = m === 'shop'
      ? [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0]
      : m === 'menu'
      ? [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0]
      : [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0];
    const snarePat = m === 'shop'
      ? [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      : [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,m === 'danger' ? 1 : 0];
    const hatPat = m === 'danger'
      ? [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1]
      : m === 'shop'
      ? [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0]
      : [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1];

    if (kickPat[step]) trigOsc(128, 42, 0.13, m === 'shop' ? 0.34 : 0.44, 'sine', 400);
    if (snarePat[step]) {
      trigNoise(1600, 0.09, m === 'shop' ? 0.14 : 0.22, 'bandpass');
      trigOsc(190, 110, 0.06, 0.14, 'triangle', 900);
    }
    if (hatPat[step]) trigNoise(6500, step % 2 ? 0.025 : 0.04, m === 'danger' ? 0.09 : 0.06, 'highpass');

    // Steady octave bassline (D minor for menu, F minor for shop, E minor for fight/danger)
    const bassMenu = [73.4,0,73.4,0, 0,0,87.3,0, 98.0,0,73.4,0, 65.4,0,82.4,0];
    const bassShop = [87.3,0,0,87.3, 0,0,103.8,0, 116.5,0,0,103.8, 77.8,0,0,0];
    const bassFight = [82.4,0,82.4,0, 98.0,0,82.4,0, 110.0,0,98.0,0, 73.4,0,98.0,0];
    const bf = (m === 'shop' ? bassShop : m === 'menu' ? bassMenu : bassFight)[step];
    if (bf) trigOsc(bf, bf, stepDur * 1.7, m === 'shop' ? 0.2 : 0.24, 'sawtooth', m === 'shop' ? 420 : 680);

    // Subtle studio synth pulse (warm on menu, urgent octave on danger)
    if (m === 'menu' && (step === 0 || step === 10)) {
      trigOsc(293.7, 293.7, stepDur * 3.2, 0.07, 'triangle', 1100);
      trigOsc(440.0, 440.0, stepDur * 3.2, 0.05, 'triangle', 1100);
    } else if (m === 'danger' && (step === 0 || step === 6 || step === 12)) {
      trigOsc(329.6, 329.6, stepDur * 1.4, 0.09, 'sawtooth', 1400);
    }
  }

  get live() {
    return this.ctx && this.on && !this.hush;
  }

  env(v, dur, at = 0.002) {
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.out);
    return g;
  }

  tone(f, to, v, dur, type = 'sine') {
    if (!this.live) return;
    // Clamp harsh pitch sweeps and keep tones low-passed so nothing sounds like a laser "pew"
    const o = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const t = this.ctx.currentTime;
    o.type = type === 'square' ? 'triangle' : type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(1400, Math.max(380, f * 2.2));
    o.connect(lp).connect(this.env(v * 0.65, dur));
    o.start();
    o.stop(t + dur);
  }

  hiss(f, q, v, dur, type = 'bandpass', at) {
    if (!this.live) return;
    const s = this.ctx.createBufferSource();
    const b = this.ctx.createBiquadFilter();
    s.buffer = this.buf;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b).connect(this.env(v, dur, at));
    s.start(0, Math.random());
    s.stop(this.ctx.currentTime + dur);
  }

  clang(p) {
    if (!this.live) return;
    // Grounded steel-on-steel impact: crisp metallic transient + damped resonant noise + sub thud (no laser sweep)
    this.hiss(rnd(950, 1500), 2.4, 0.48 * p, 0.055 + 0.06 * p, 'bandpass');
    this.hiss(rnd(2400, 3600), 4.5, 0.24 * p, 0.09 + 0.12 * p, 'bandpass');
    this.hiss(rnd(4600, 6200), 2.0, 0.12 * p, 0.04 + 0.05 * p, 'highpass');
    this.thud(p * 1.05);
  }

  thud(p) {
    if (!this.live) return;
    const o = this.ctx.createOscillator();
    const t = this.ctx.currentTime;
    o.type = 'sine';
    o.frequency.setValueAtTime(115, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.11 + 0.08 * p);
    o.connect(this.env(0.55 * p, 0.13 + 0.1 * p));
    o.start();
    o.stop(t + 0.14 + 0.1 * p);
    this.hiss(240, 0.8, 0.38 * p, 0.08 + 0.05 * p, 'lowpass');
  }

  crowd(p) {
    this.hype = Math.min(1, this.hype + p * 0.55);
    this.hiss(900, 0.6, 0.2 * p, 1.6 + p, 'bandpass', 0.25);
    this.hiss(1700, 1.2, 0.1 * p, 1.2 + p, 'bandpass', 0.35);
    if (!this.live || p < 0.5) return;
    const C = this.ctx, t = C.currentTime, len = 1 + p * 0.7;
    const ah = C.createBiquadFilter();
    ah.type = 'bandpass'; ah.frequency.value = rnd(650, 900); ah.Q.value = 1.1;
    ah.connect(this.env(0.13 * p, len, 0.22));
    for (let i = 0; i < 7; i++) {
      const o = C.createOscillator(), f = rnd(150, 330);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * rnd(1.15, 1.4), t + 0.35);
      o.frequency.linearRampToValueAtTime(f * 0.85, t + len);
      o.connect(ah);
      o.start(t + rnd(0.15));
      o.stop(t + len);
    }
    if (p > 0.75) {
      for (let i = 0; i < 16; i++) {
        const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain();
        const at = t + 0.3 + rnd(1.5);
        s.buffer = this.buf;
        b.type = 'bandpass'; b.frequency.value = rnd(1100, 2300);
        g.gain.setValueAtTime(0.05 * p, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
        s.connect(b).connect(g).connect(this.out);
        s.start(at, rnd(1.5));
        s.stop(at + 0.06);
      }
    }
  }

  bed(motor, dt = 0, quiet = true) {
    this.hype = Math.max(0, this.hype - dt * 0.28);
    if (!this.ctx) return;
    const C = this.ctx;
    if (!this.hum) {
      const m = (this.hum = C.createGain());
      const f = (this.humF = C.createBiquadFilter());
      m.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 200;
      this.hums = [47, 71].map(q => {
        const o = C.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = q;
        o.connect(f); o.start();
        return o;
      });
      f.connect(m).connect(this.out);
      const s = C.createBufferSource(), b = C.createBiquadFilter(), g = (this.talk = C.createGain());
      s.buffer = this.buf; s.loop = true;
      b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = 0.7;
      g.gain.value = 0;
      s.connect(b).connect(g).connect(this.out);
      s.start();
    }
    const on = this.live, t = C.currentTime, m = Math.min(1.6, motor);
    this.hum.gain.setTargetAtTime(on && this.heavy && m > 0 ? 0.02 + 0.045 * m : 0, t, 0.08);
    this.humF.frequency.setTargetAtTime(160 + 420 * m, t, 0.1);
    this.hums.forEach((o, i) => o.frequency.setTargetAtTime((i ? 71 : 47) * (0.8 + m * 0.7), t, 0.1));
    this.talk.gain.setTargetAtTime(on && !quiet ? 0.035 + 0.09 * this.hype : 0, t, 0.3);
  }
}
