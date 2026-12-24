// Main game loop, rendering effects, Garage UI, Single-player Career Ladder, and Multiplayer Lobby.
{
const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {
  get(k, fallback) {
    try { return JSON.parse(localStorage['botpit2:' + k]) ?? fallback; } catch { return fallback; }
  },
  set(k, v) {
    try { localStorage['botpit2:' + k] = JSON.stringify(v); } catch {}
  },
};
const OPT = { ...DEFAULT_OPTIONS, ...store.get('debug', {}) };
const AUDIO = { music: 0.35, sfx: 0.65, muted: false, ...store.get('audio', {}) };

// ---------- Inline SVG Icons ----------
const ICON_PATHS = {
  brain:   'M8 2a4 4 0 0 0-4 4v1a3 3 0 0 0-1 5.8V14h10v-1.2A3 3 0 0 0 12 7V6a4 4 0 0 0-4-4zm-1 3h2v6H7V5z',
  weapon:  'M13 2L6 9l-2-1-2 2 3 3-3 1 2 2 1-3 3 3 2-2-1-2 7-7-3-3z',
  armour:  'M8 1L2 3.5V8c0 3.8 2.6 6.2 6 7 3.4-.8 6-3.2 6-7V3.5L8 1z',
  wheels:  'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  gadget:  'M10 1L8.5 3.5 6 2 5 4.5 2.5 5 3 7.5 1 9l2.5 1.5L2 13l2.5 1L5 15h6l.5-1 2.5-1-1.5-2.5L15 9l-2-1.5.5-2.5L11 4.5 10 1zM8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  scrap:   'M8 1l5 3v6l-5 5-5-5V4l5-3zm0 3L5 5.8v3.4L8 12l3-2.8V5.8L8 4z',
  power:   'M9 1L3 9h4l-1 6 7-8H9l0-6z',
  hp:      'M8 14s-6-3.6-6-8a3.5 3.5 0 0 1 6-2.4A3.5 3.5 0 0 1 14 6c0 4.4-6 8-6 8z',
  weight:  'M5 3h6l1 3h2l1 8H1l1-8h2l1-3zm1.5 2L6 6h4l-.5-1h-3z',
  speed:   'M1 11l5-6 3 3 6-6v5l-6 6-3-3-5 5v-4z',
  pit:     'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zm0 2.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  burn:    'M8 1c2 3 5 4.5 5 8a5 5 0 1 1-10 0c0-2.5 1.5-4.5 3-6 .2 1.5 1 2 2 2-1-1.5-.5-3 0-4z',
  impact:  'M8 1l2 4.5L15 6l-3.8 3.2L12.5 14 8 11.4 3.5 14l1.3-4.8L1 6l5-.5L8 1z',
  disrupt: 'M9 1L4 8h4l-2 7 6-8H8l1-6z',
};

// Distinct static SVG icons per part (24x24 viewBox, bold silhouettes readable at any size)
const PART_SVG = {
  // Primary weapons & weapon mods
  flip:   '<path d="M3 18h18v3H3v-3zm1-2L17 6l3 3-9 7H4z"/>',
  spin:   '<path d="M12 2l2.2 4.3 4.8-1-1 4.8L22 12l-4 2.2 1 4.8-4.8-1L12 22l-2.2-4.3-4.8 1 1-4.8L2 12l4-2.2-1-4.8 4.8 1L12 2zm0 6a4 4 0 100 8 4 4 0 000-8z"/>',
  axe:    '<path d="M5 19l8-8 2 2-8 8-2-2zm6-11l5-5 5 5-4 4-6-4z"/>',
  grab:   '<path d="M4 11c0-4.5 3.5-8 8-8 3 0 5.5 1.5 7 4l-3 1.5C15 7 13.6 6 12 6c-2.8 0-5 2.2-5 5s2.2 5 5 5c1.6 0 3-1 4-2.5L19 15c-1.5 2.5-4 4-7 4-4.5 0-8-3.5-8-8z"/>',
  ram:    '<path d="M2 18L10 6h4l8 12H2zm4-2h12l-5-7.5h-2L6 16z"/>',
  saw:    '<path d="M12 2l1.8 3.2 3.6-.8-.6 3.6 3.2 1.8-2.2 2.9 2.2 2.9-3.2 1.8.6 3.6-3.6-.8L12 22l-1.8-3.2-3.6.8.6-3.6L4 14.2l2.2-2.9L4 8.4l3.2-1.8-.6-3.6 3.6.8L12 2zm0 7a3 3 0 100 6 3 3 0 000-6z"/>',
  lance:  '<path d="M3 20l9-9-2-2 11-6-6 11-2-2-9 9-1-1z"/>',
  // Armour
  plate:  '<path d="M12 2L4 5v6c0 5.2 3.4 9.5 8 11 4.6-1.5 8-5.8 8-11V5l-8-3zm0 3l5 1.9V11c0 3.7-2.2 6.8-5 8-2.8-1.2-5-4.3-5-8V6.9L12 5z"/>',
  light:  '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  spaced: '<path d="M3 5h10v14H3V5zm12 2h6v10h-6V7z"/>',
  react:  '<path d="M12 2l2.5 5.5L20 6l-2.5 5.5L22 15l-6 .5L14 21l-4-4-5.5 1.5L7 13 3 9l6-.5L12 2z"/>',
  // Drive
  motor:  '<path d="M3 8h3V6h8v2h3l4 4-4 4h-3v2H6v-2H3V8zm5 2v4h4v-4H8z"/>',
  tyres:  '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 5a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z"/>',
  tracks: '<path d="M5 7h14a5 5 0 010 10H5A5 5 0 015 7zm1 3a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z"/>',
  jets:   '<path d="M4 12l7-6v4h9v4h-9v4l-7-6z"/>',
  // Arena Tech
  flame:  '<path d="M12 2c3 4 7 6.5 7 11.5A7 7 0 015 13.5C5 10 7 7 9.5 4.5 9.8 6.8 11 8 12.5 8 11.2 6 11.5 3.8 12 2z"/>',
  pull:   '<path d="M6 3h4v9a2 2 0 104 0V3h4v9a6 6 0 11-12 0V3z"/>',
  layer:  '<path d="M12 3l1.5 3 3-1.5-1.5 3 3 1.5-3 1.5 1.5 3-3-1.5L12 15l-1.5-3-3 1.5 1.5-3-3-1.5 3-1.5-1.5-3 3 1.5L12 3zm0 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z"/>',
  pulse:  '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 110 14 7 7 0 010-14zm0 3a4 4 0 100 8 4 4 0 000-8z"/>',
  repair: '<path d="M19.5 4.5a4.5 4.5 0 00-6.2 6.2L5 19l2 2 8.3-8.3a4.5 4.5 0 006.2-6.2l-2.8 2.8-2-2 2.8-2.8z"/>',
  winch:  '<path d="M12 3a3 3 0 013 3c0 1.3-.8 2.4-2 2.8V14a3 3 0 106 0h2a5 5 0 01-10 0V8.8A3 3 0 0112 3z"/>',
  horn:   '<path d="M3 10v4h4l8 5V5L7 10H3zm15 2c0-1.8-.8-3.4-2-4.5v9c1.2-1.1 2-2.7 2-4.5z"/>',
  // AI
  brain:  '<path d="M9 3a3 3 0 00-3 3v1a3 3 0 00-1 5.8V15a3 3 0 003 3h2V3H9zm6 0h-2v15h2a3 3 0 003-3v-2.2A3 3 0 0017 7V6a3 3 0 00-2-3z"/>',
};

function partIcon(partKey) {
  const p = PARTS[partKey];
  let iconKey = partKey;
  if (!PART_SVG[iconKey]) {
    if (p?.convertsTo) iconKey = p.convertsTo;
    else if (p?.only && PART_SVG[p.only]) iconKey = p.only;
    else if (p?.slot === 'brain') iconKey = 'brain';
    else iconKey = 'plate';
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.innerHTML = PART_SVG[iconKey] || PART_SVG.plate;
  return svg;
}

// Render a crisp STATIC 3D voxel snapshot of a bot (no dizzying spinning!)
function staticBotPic(kind, ups = {}, paint = 0, cls = 'rail-pic') {
  const c = createBoxCanvas();
  c.className = cls;
  paintBot(c.getContext('2d'), buildVoxels(kind, ups, paint), { yaw: 0.72, tum: 0, kind, spin: 0.4, arm: 0.15 });
  return c;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', 'ico');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICON_PATHS[name] || ICON_PATHS.gadget);
  svg.appendChild(p);
  return svg;
}

// ---------- Effects & Renderer ----------
const snd = new Noise();
snd.setVolumes(AUDIO.music, AUDIO.sfx);
snd.setMuted(AUDIO.muted);
const screen = new Screen($('#view'));
const box = createBoxCanvas().getContext('2d');

let bits = [];
let waves = [];
let nums = [];
let shake = 0;
let stop = 0;
let slow = 1;
let slowT = 0;
let punch = 0;
let flash = 0;
let split = 0;
let air = 0;
let focus = null;
let demo = true;
let crowdFlash = 0;
let simSpeed = 1; // 1x or 2x auto-battler speed

const HOT = ['#ebede9', '#e8c170', '#de9e41', '#cf573c', '#752438'];
const addBit = o => { if (bits.length < 900) bits.push(o); };
const sparks = (x, y, z, n, v, dx = 0, dy = 0) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), s = v * rnd(0.25, 1);
    addBit({ k: 'spark', x, y, z, vx: Math.cos(a) * s + dx, vy: Math.sin(a) * s + dy, vz: rnd(0.2, 1) * v * 0.9, life: rnd(0.2, 0.58), t: 0 });
  }
};
const smoke = (x, y, z, n, col = '#577277', v = 30) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU);
    addBit({ k: 'smoke', x, y, z, vx: Math.cos(a) * rnd(v), vy: Math.sin(a) * rnd(v), vz: rnd(8, 26), life: rnd(0.35, 0.85), t: 0, col, r: rnd(2, 5) });
  }
};
const chunks = (b, n, v) => {
  const live = b.vox.filter(q => !q.burnt && q.p < 1);
  for (let i = 0; i < n && live.length; i++) {
    const q = live.splice(Math.floor(rnd(live.length)), 1)[0];
    q.burnt = true;
    const a = rnd(TAU);
    addBit({ k: 'chunk', x: b.x + rnd(-9, 9), y: b.y + rnd(-9, 9), z: b.z + 8, vx: Math.cos(a) * rnd(v) + b.vx * 0.4, vy: Math.sin(a) * rnd(v) + b.vy * 0.4, vz: rnd(50, 150), life: rnd(2, 4), t: 0, col: `rgb(${q.c})`, s: rnd() < 0.3 ? 3 : 2 });
  }
};
const light = (x, y, z, r, col, life = 0.16) => addBit({ k: 'light', x, y, z, r, col, life, t: 0 });
const boom = (x, y, p) => { waves.unshift([sx(x), sy(y), 0, p]); waves.length = Math.min(6, waves.length); };
const jolt = (p, freeze) => {
  if (OPT.shake) { shake = Math.min(0.45, shake + p * 0.28); punch = Math.max(punch, p * 0.03); split = Math.max(split, p * 1.4); }
  if (OPT.freeze) stop = Math.max(stop, freeze * 0.7);
};
const slowTo = (k, t) => { if (!OPT.freeze) return; slow = Math.min(slow, k); slowT = Math.max(slowT, t); };

let shoutT = 0;
function shout(text, secs = 1) {
  if (demo) return;
  const s = document.createElement('span');
  s.textContent = text;
  s.style.animationDuration = Math.max(0.6, secs) + 's';
  $('#shout').replaceChildren(s);
  clearTimeout(shoutT);
  shoutT = setTimeout(() => $('#shout').replaceChildren(), Math.max(0.6, secs) * 1000);
}

const HAPPENS = {
  pits() {
    shout('PIT RELEASE!', 1.3);
    jolt(0.55, 0.04);
    for (const [hx, hy] of fight.arena.holes) {
      boom(hx, hy, 0.9);
      sparks(hx, hy, 2, 26, 130);
      light(hx, hy, 6, 78, '#ff9050', 0.5);
    }
    snd.tone(240, 180, 0.35, 0.7, 'sawtooth');
    snd.crowd(0.9);
  },
  house({ h }) {
    shout(h.rare ? `RARE BOSS: ${h.name}!` : `${h.name} RELEASED!`, 1.5);
    jolt(0.75, 0.06);
    boom(h.x, h.y, 1.3);
    sparks(h.x, h.y, 8, 45, 170);
    light(h.x, h.y, 12, 130, '#ff4040', 0.7);
    for (const f of [110, 146, 185]) snd.tone(f, f * 0.9, 0.25, 0.85, 'sawtooth');
    snd.crowd(1.4);
  },
  walls() {
    shout('WALLS CLOSING!', 1.4);
    jolt(0.5, 0.04);
    snd.tone(180, 95, 0.4, 0.75, 'sawtooth');
    snd.crowd(1.0);
  },
  nail({ b }) {
    light(b.x, b.y, 14, 42, '#ffe0a0', 0.09);
    snd.hiss(2600, 0.8, 0.35, 0.06);
    snd.thud(0.28);
  },
  flame({ b }) {
    const [x, y] = b.dir;
    for (let i = 0; i < 12; i++) {
      const v = rnd(90, 210), s = rnd(-0.3, 0.3);
      addBit({ k: i % 3 ? 'spark' : 'smoke', x: b.x + x * 22, y: b.y + y * 22, z: 8, vx: (x - y * s) * v, vy: (y + x * s) * v, vz: rnd(5, 40), life: rnd(0.2, 0.45), t: 0, col: '#de9e41', r: rnd(2, 5) });
    }
    light(b.x + x * 40, b.y + y * 40, 8, 84, '#ff9050', 0.32);
    snd.hiss(420, 0.6, 0.3, 0.35, 'lowpass', 0.05);
  },
  pull({ b }) { boom(b.x, b.y, 1); light(b.x, b.y, 8, 150, '#73bed3', 0.4); snd.tone(70, 46, 0.5, 0.6, 'sawtooth'); },
  horn({ b }) { boom(b.x, b.y, 1.1); jolt(0.3, 0.02); for (const f of [185, 233, 277]) snd.tone(f, f * 0.97, 0.16, 0.75, 'sawtooth'); snd.crowd(0.5); },
  panel({ b }) { chunks(b, 12, 150); sparks(b.x, b.y, 10, 30, 160); snd.clang(0.6); },
  shed({ b }) { chunks(b, 45, 190); sparks(b.x, b.y, 10, 60, 210); smoke(b.x, b.y, 10, 12, '#394a50', 40); light(b.x, b.y, 10, 84, '#ffb050', 0.3); jolt(0.5, 0.06); snd.clang(0.9); snd.hiss(3000, 0.6, 0.4, 0.5); snd.crowd(0.7); },
  again({ b }) { shout('Back up!', 1); light(b.x, b.y, 10, 144, '#a8ca58', 0.6); sparks(b.x, b.y, 4, 60, 190); boom(b.x, b.y, 1.2); snd.tone(60, 240, 0.4, 0.7, 'sawtooth'); snd.crowd(1.3); },
  gold() { shout('Wild Box!', 1); snd.crowd(0.6); },
  card({ b, n }) { b.card = n; light(b.x, b.y, 10, 84, '#e8c170', 0.5); sparks(b.x, b.y, 8, 24, 140); },
  clash({ x, y, hit }) {
    const p = clamp((hit - 30) / 190, 0.12, 1);
    sparks(x, y, 8, 8 + 34 * p, 90 + 130 * p);
    light(x, y, 8, 30 + Math.round(p * 5) * 12, '#ffe0a0');
    jolt(p * 0.7, 0.02 + p * 0.08);
    if (p > 0.3) boom(x, y, p * 0.8);
    snd.clang(0.25 + p * 0.75);
    if (p > 0.6) snd.crowd(p * 0.6);
  },
  hurt({ b, d, why }) {
    if (why === 'burn') {
      smoke(b.x, b.y, 12, 3, '#cf573c', 16);
      sparks(b.x, b.y, 10, 5, 55);
      light(b.x, b.y, 10, 42, '#ff9050', 0.3);
      snd.hiss(700, 0.8, 0.07, 0.2);
      nums.push({ x: b.x + rnd(-8, 8), y: b.y, z: b.z + 26, n: Math.max(1, Math.round(d)), t: 0.2 });
      return;
    }
    sparks(b.x, b.y, 10, Math.min(40, d * 3), 90 + d * 6);
    if (why === 'bite') { sparks(b.x, b.y, 14, 9, 100); snd.hiss(4200, 2, 0.16, 0.12); if (OPT.shake) shake = Math.min(1, shake + 0.08); }
    b.white = 0.09;
    chunks(b, Math.ceil(d * 1.1), 80);
    if (d >= 0.8) nums.push({ x: b.x + rnd(-8, 8), y: b.y, z: b.z + 26, n: Math.max(1, Math.round(d)), t: 0, big: d > 11 });
  },
  wind() { snd.hiss(1100, 1.4, 0.14, 0.08, 'bandpass'); },
  miss({ b }) { const [x, y] = b.dir; smoke(b.x + x * 28, b.y + y * 28, 3, 6); snd.hiss(650, 0.9, 0.25, 0.14); nums.push({ x: b.x, y: b.y, z: b.z + 28, n: 'miss', t: 0 }); },
  flip({ b }) {
    // Distinct pneumatic CO2 air-blast + snap
    const [x, y] = b.dir, px = b.x + x * 24, py = b.y + y * 24;
    boom(px, py, 1); smoke(px, py, 2, 16, '#a8b5b2', 60); sparks(px, py, 4, 22, 150);
    light(px, py, 6, 90, '#a4dddb', 0.2); jolt(0.42, 0.06); slowTo(0.55, 0.2);
    snd.hiss(1200, 0.6, 0.85, 0.24, 'bandpass');
    snd.hiss(3400, 1.2, 0.35, 0.16, 'highpass');
    snd.thud(0.55); snd.crowd(0.7);
  },
  axe({ e }) {
    // Distinct heavy hollow anvil slam
    boom(e.x, e.y, 1.1); sparks(e.x, e.y, 10, 40, 190); light(e.x, e.y, 10, 84, '#ffe0a0', 0.2);
    smoke(e.x, e.y, 0, 12, '#a8b5b2', 80); jolt(0.5, 0.07);
    snd.thud(1.3);
    snd.tone(185, 130, 0.35, 0.22, 'triangle');
    snd.hiss(750, 3.0, 0.4, 0.14, 'bandpass');
    snd.crowd(0.6);
  },
  blade({ b, e, x, y, p }) {
    // Distinct high metallic ricochet + sharp spark crackle
    sparks(x, y, 7, 30 + 60 * p, 150 + 120 * p, (e.x - b.x) * 3, (e.y - b.y) * 3);
    light(x, y, 7, 60 + Math.round(p * 3) * 12, '#ffb050', 0.24);
    boom(x, y, 0.4 + p * 0.7); jolt(0.25 + p * 0.35, 0.03 + p * 0.05);
    snd.hiss(4800, 5.5, 0.5 * p + 0.2, 0.18, 'bandpass');
    snd.clang(0.45 + p * 0.45);
    if (p > 0.75) snd.crowd(0.6);
  },
  grab({ e }) {
    // Distinct hydraulic jaw crunch/lock
    sparks(e.x, e.y, 9, 20, 110); light(e.x, e.y, 9, 66, '#ff8090', 0.22);
    jolt(0.22, 0.05); boom(e.x, e.y, 0.45);
    snd.hiss(420, 2.2, 0.5, 0.16, 'bandpass');
    snd.tone(140, 85, 0.32, 0.12, 'sawtooth');
    snd.crowd(0.4);
  },
  lance({ x, y }) {
    // Distinct pneumatic piston punch + piercing steel crack
    sparks(x, y, 9, 34, 180); light(x, y, 9, 72, '#c084fc', 0.2);
    boom(x, y, 0.85); jolt(0.42, 0.06);
    snd.hiss(2200, 1.6, 0.55, 0.09, 'highpass');
    snd.thud(0.9); snd.crowd(0.5);
  },
  drop({ e, over }) { if (over) return; smoke(e.x, e.y, 4, 8); snd.hiss(500, 0.8, 0.35, 0.18); jolt(0.3, 0.03); },
  land({ b, fast }) {
    const p = clamp(fast / 190, 0.1, 1);
    smoke(b.x, b.y, 0, 6 + 14 * p, '#819796', 70 * p);
    snd.thud(p); jolt(p * 0.5, p * 0.05);
    if (p > 0.5) { boom(b.x, b.y, p * 0.8); sparks(b.x, b.y, 2, 14, 110); }
  },
  wall({ x, y, fast }) { const p = clamp(fast / 260, 0.2, 1); sparks(x, y, 10, 24 * p, 130); light(x, y, 10, 54, '#ffe0a0'); smoke(x, y, 4, 6); jolt(p * 0.6, 0.02 + 0.05 * p); boom(x, y, p * 0.6); snd.clang(p * 0.8); },
  saw({ x, y }) {
    // Distinct buzzing circular saw grind + spark shower
    sparks(x, y, 8, 36, 170); light(x, y, 10, 66, '#ffb050', 0.22); jolt(0.2, 0.02);
    snd.tone(190, 175, 0.26, 0.16, 'sawtooth');
    snd.hiss(3800, 3.2, 0.45, 0.16, 'bandpass');
  },
  right({ b }) { smoke(b.x, b.y, 0, 8); snd.hiss(600, 1.0, 0.22, 0.14); },
  hook({ x, y }) { shout('Hooked out!', 0.9); sparks(x, y, 2, 30, 130); light(x, y, 6, 78, '#a8ca58', 0.4); boom(x, y, 0.9); jolt(0.4, 0.08); slowTo(0.45, 0.4); snd.hiss(1800, 2.0, 0.35, 0.22); snd.clang(0.7); snd.crowd(1); },
  dash({ b, dx, dy }) {
    smoke(b.x - dx * 14, b.y - dy * 14, 3, 9, '#a8b5b2', 50);
    sparks(b.x, b.y, 3, 12, 80, -dx * 90, -dy * 90);
    light(b.x, b.y, 5, 54, b.c, 0.22);
    snd.hiss(1500, 0.9, 0.5, 0.22); snd.tone(260, 760, 0.18, 0.16, 'triangle');
    if (b.kind === 'magnet') { boom(b.x, b.y, 0.8); light(b.x, b.y, 8, 150, '#cf573c', 0.4); snd.tone(90, 60, 0.4, 0.5, 'sawtooth'); }
  },
  jump({ b }) { smoke(b.x, b.y, 2, 10, '#a8b5b2', 50); snd.tone(180, 520, 0.2, 0.25, 'triangle'); snd.crowd(0.5); },
  slice({ b, e }) { sparks(e.x, e.y, 8, 26, 170, b.vx * 0.4, b.vy * 0.4); light(e.x, e.y, 8, 54, '#e8c170', 0.2); jolt(0.25, 0.04); snd.tone(1700, 500, 0.2, 0.16, 'sawtooth'); snd.hiss(5200, 2, 0.3, 0.12); },
  steal({ b, e }) { for (let i = 0; i < 14; i++) addBit({ k: 'spark', x: e.x, y: e.y, z: 8, vx: (b.x - e.x) * rnd(2, 5), vy: (b.y - e.y) * rnd(2, 5), vz: rnd(20, 80), life: 0.35, t: 0 }); light(b.x, b.y, 8, 54, '#df84a5', 0.3); snd.tone(240, 900, 0.2, 0.25, 'square'); },
  stomp({ b }) { boom(b.x, b.y, 1.2); smoke(b.x, b.y, 0, 18, '#819796', 100); jolt(0.5, 0.06); snd.thud(1.2); },
  fired({ b }) { smoke(b.x, b.y, 12, 8, '#cf573c', 40); snd.tone(180, 420, 0.12, 0.3, 'sawtooth'); nums.push({ x: b.x, y: b.y, z: b.z + 30, n: 'angry', t: -0.4, big: true }); },
  late() { shout('Sudden Death!', 1.3); snd.tone(330, 320, 0.35, 0.8, 'sawtooth'); snd.crowd(0.6); },
  crate({ x, y }) { smoke(x, y, 0, 8); snd.thud(0.4); },
  scrap({ b, amount }) { sparks(b.x, b.y, 10, 16, 95); light(b.x, b.y, 8, 54, '#e8c170', 0.3); snd.clang(0.35); nums.push({ x: b.x, y: b.y, z: b.z + 30, n: amount || 3, t: -0.2, big: true }); },
  pickup({ b }) { sparks(b.x, b.y, 10, 12, 80); light(b.x, b.y, 8, 48, '#e8c170', 0.25); snd.clang(0.3); },
  use({ b, k }) {
    if (k === 'boost') { smoke(b.x, b.y, 4, 14, '#cf573c', 60); snd.hiss(600, 0.7, 0.8, 0.6); }
    if (k === 'shield') { light(b.x, b.y, 8, 60, '#a4dddb', 0.35); snd.tone(300, 900, 0.2, 0.3); }
    if (k === 'mine' || k === 'oil') snd.tone(400, 160, 0.2, 0.14, 'square');
    if (k === 'zap') { light(b.x, b.y, 8, 144, '#73bed3', 0.35); boom(b.x, b.y, 0.9); jolt(0.5, 0.06); snd.tone(1600, 200, 0.3, 0.4, 'sawtooth'); snd.hiss(6000, 1, 0.5, 0.3); }
  },
  zapped({ b }) { sparks(b.x, b.y, 12, 26, 130); light(b.x, b.y, 8, 60, '#a4dddb', 0.3); },
  slip({ b }) { nums.push({ x: b.x, y: b.y, z: b.z + 28, n: 'slip', t: 0 }); snd.tone(700, 250, 0.15, 0.3); },
  block({ b }) { light(b.x, b.y, 8, 48, '#a4dddb', 0.15); sparks(b.x, b.y, 10, 8, 90); snd.tone(1200, 900, 0.1, 0.12); },
  bang({ x, y }) { boom(x, y, 1.3); light(x, y, 8, 120, '#ff9050', 0.4); sparks(x, y, 4, 70, 230); smoke(x, y, 4, 24, '#394a50', 70); jolt(0.6, 0.08); snd.thud(1.2); snd.hiss(240, 0.5, 1, 0.7, 'lowpass'); snd.crowd(0.7); },
  fall({ b, last }) { if (last) { focus = b; slowTo(0.28, 1.3); } jolt(0.35, last ? 0.12 : 0.05); shout('Pitted!', 1.2); smoke(b.x, b.y, 0, 14, '#a8b5b2', 60); snd.thud(0.9); snd.hiss(320, 0.7, 0.45, 0.45, 'lowpass'); snd.crowd(1.2); },
  topple({ b, last }) { if (last) { focus = b; slowTo(0.35, 1); } jolt(0.7, last ? 0.16 : 0.06); shout('Spun Out!', 1.2); smoke(b.x, b.y, 2, 16, '#819796', 60); sparks(b.x, b.y, 3, 40, 130); snd.tone(520, 60, 0.3, 1.1); snd.crowd(1.2); },
  gone({ b }) {
    const [x, y] = b.fall?.h || [b.x, b.y];
    flash = calm ? 0.05 : 0.2; jolt(1, 0.06); boom(x, y, 1.3); light(x, y, 4, 120, '#ff7040', 0.7);
    for (let i = 0; i < 60; i++) {
      const a = rnd(TAU), s = rnd(60);
      addBit({ k: 'spark', x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, z: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(120, 330), life: rnd(0.5, 1.3), t: 0 });
    }
    smoke(x, y, 6, 26, '#394a50', 50); snd.thud(1.2); snd.hiss(180, 0.5, 1, 0.9, 'lowpass');
  },
  wreck({ b, last }) {
    if (last) { focus = b; slowTo(0.22, 1.3); }
    flash = calm ? 0.08 : 0.4; jolt(1, last ? 0.2 : 0.08); shout('Wrecked!', 1.3);
    boom(b.x, b.y, 1.5); light(b.x, b.y, 10, 144, '#ff9050', 0.7);
    sparks(b.x, b.y, 10, 120, 260); smoke(b.x, b.y, 8, 40, '#394a50', 90); chunks(b, 90, 210);
    snd.clang(1); snd.thud(1.3); snd.hiss(200, 0.5, 1.1, 1.1, 'lowpass'); snd.crowd(1.4);
    const g = screen.g.ground;
    for (let i = 0; i < 500; i++) {
      const a = rnd(TAU), r = rnd() ** 0.6 * 38;
      g.fillStyle = '#090a1488';
      g.fillRect(sx(b.x + Math.cos(a) * r) | 0, sy(b.y + Math.sin(a) * r) | 0, 2, 1);
    }
  },
};

let events = [];
let eventNo = 0;
const who = b => M.seats[b.seat]?.name || BOTS[b.kind].name;
const LINES = {
  pits:  [2, () => ['The pit hatches are open!', 'Pit release! Watch the corners!']],
  house: [3, d => [d.h.rare ? `RARE HOUSE ROBOT! ${d.h.name} enters the dome!` : `${d.h.name} rolls out from the corner bay!`]],
  walls: [3, () => ['The arena walls are closing in! Nowhere left to hide!']],
  flip:  [1, d => [`${who(d.b)} sends ${who(d.e)} flying`, `${who(d.e)} is upside down`, `Big flip from ${who(d.b)}`]],
  axe:   [1, d => [`${who(d.b)} lands the hammer`, `Straight through ${who(d.e)}'s roof`]],
  blade: [1, d => d.p > 0.7 && [`Huge spinner hit from ${who(d.b)}`, `Bits of ${who(d.e)} everywhere`]],
  grab:  [1, d => [`${who(d.b)} clamps onto ${who(d.e)}`, `${who(d.e)} is going for a ride`]],
  miss:  [0, d => [`${who(d.b)} swings at air`]],
  jump:  [0, d => [`${who(d.b)} launches off the ramp`]],
  saw:   [1, d => [`${who(d.b)} hits the floor saw`]],
  shed:  [2, d => [`${who(d.b)} loses its ${d.n.toLowerCase()}!`]],
  horn:  [1, d => [`${who(d.b)} blasts the air horn`]],
  pull:  [1, d => [`${who(d.b)} fires its magnet`]],
  bang:  [1, () => ['Mine detonation!', 'That will leave a mark']],
  hook:  [2, d => [`${who(d.b)} winches back out of the pit!`]],
  again: [3, d => [`${who(d.b)} refuses to stay down!`]],
  gold:  [2, () => ['Wild box dropped! Pick a card at the bottom without stopping the fight.']],
  card:  [2, d => [`${who(d.b)} activates ${d.n}`]],
  fall:  [3, d => [`${who(d.b)} goes straight down the pit!`, `Goodbye, ${who(d.b)}!`]],
  wreck: [3, d => [`${who(d.b)} is immobilized!`, `${who(d.b)} is scrap metal!`]],
  late:  [2, () => ['Sudden death! The pits are widening!']],
};

let callAt = 0;
let callP = 0;
function call(text, p = 1) {
  const now = performance.now();
  if (demo || (now < callAt && p <= callP)) return;
  callAt = now + 2600;
  callP = p;
  const s = document.createElement('span');
  s.textContent = text;
  $('#call').replaceChildren(s);
}
function happen(kind, d) {
  HAPPENS[kind]?.(d);
  const l = LINES[kind];
  if (l && !demo && M.mode !== 'tops') {
    const t = l[1](d);
    if (t && (l[0] || rnd() < 0.35)) call(pickOf(t), l[0]);
  }
}
function say(kind, d) {
  happen(kind, d);
  if (role === 'host' && !demo && kind !== 'wind') {
    events.push([performance.now(), packEvent(++eventNo, kind, d)]);
    if (events.length > 60) events.shift();
  }
}

function moveBits(dt) {
  const g = screen.g.ground;
  const arena = fight.arena;
  bits = bits.filter(p => {
    p.t += dt;
    if (p.t > p.life) {
      if (p.k === 'chunk' && p.z <= 0) {
        g.fillStyle = p.col;
        g.fillRect(sx(p.x) | 0, sy(p.y, floorLift(arena, p.x, p.y)) | 0, p.s, p.s - 1);
      }
      return false;
    }
    if (p.k === 'light') return true;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.k === 'smoke') { p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt; return true; }
    p.vz -= GRAVITY * dt;
    [p.x, p.y] = insideArena(arena, p.x, p.y, 4);
    if (p.z < 0) {
      if (OPT.holes && fight.pitsOpen && arena.holes.some(h => Math.hypot(h[0] - p.x, h[1] - p.y) < fight.r)) {
        return p.z > -30 && p.k !== 'chunk';
      }
      p.z = 0; p.vz *= -0.45; p.vx *= 0.6; p.vy *= 0.6;
      if (Math.abs(p.vz) < 18) p.vz = p.vx = p.vy = 0;
    }
    return true;
  });
  waves = waves.filter(w => (w[2] += dt) < 1.1);
  nums = nums.filter(n => (n.t += dt) < 0.8);
}

const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
const LET = { m: '101111111101101', i: '111010010010111', s: '111100111001111', l: '100100100100111', p: '111101111100100', a: '111101111101101', n: '110101101101101', g: '111100101101111', r: '110101110101101', y: '101101111010010' };
function drawPixelWord(g, n, x, y, big, col) {
  const s = big ? 2 : 1, t = String(n);
  x = Math.round(x - t.length * 2 * s); y = Math.round(y);
  for (const [i, [ox, oy]] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]].entries()) {
    g.fillStyle = i < 4 ? '#090a14' : col;
    [...t].forEach((d, j) => {
      const m = DIG[d] || LET[d] || '';
      for (let q = 0; q < 15; q++) if (m[q] === '1') g.fillRect(x + ox + (j * 4 + (q % 3)) * s, y + oy + Math.floor(q / 3) * s, s, s);
    });
  }
}

function drawTrail(g, b) {
  const T = (b.trail ??= []);
  if (stop <= 0) { T.unshift([b.x, b.y, b.dash > 0 || b.boost > 0]); T.length = Math.min(9, T.length); }
  g.fillStyle = b.boost > 0 ? '#cf573c' : b.c;
  T.forEach(([x, y, d], i) => {
    if (!d || !i) return;
    g.globalAlpha = 0.34 * (1 - i / 9);
    const r = 15 - i;
    for (let j = -r; j <= r; j++) {
      const w = Math.sqrt(r * r - j * j);
      g.fillRect((sx(x) - w) | 0, (sy(y, 6) + j * K) | 0, (w * 2) | 0, 1);
    }
  });
  g.globalAlpha = 1;
}

function drawRing(g, x, y, r, col, from = 0, to = 1, size = 2) {
  g.fillStyle = col;
  const n = Math.ceil(r * 3);
  for (let i = Math.floor(from * n); i < to * n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * K), size, 1);
  }
}

function drawAll(dt) {
  const { ground, over, light: lg } = screen.g;
  const arena = fight.arena;
  over.clearRect(0, 0, ART_W, ART_H);
  lg.globalCompositeOperation = 'source-over';
  lg.fillStyle = '#000';
  lg.fillRect(0, 0, ART_W, ART_H);
  lg.globalCompositeOperation = 'lighter';

  const lamp = (x, y, r, col, a) => {
    lg.globalAlpha = clamp(a, 0, 1);
    lg.drawImage(getGlow(r, col), Math.round(x) - r, Math.round(y) - r);
    lg.globalAlpha = 1;
  };

  // Closed pit hatches (before Pit Release at 15s)
  if (OPT.holes && !fight.pitsOpen) {
    const warn = fight.pitOpenAt - fight.t < 4;
    for (const [hx, hy] of arena.holes) {
      const x = Math.round(sx(hx)), y = Math.round(sy(hy)), r = HOLE_RADIUS;
      over.fillStyle = '#151d28';
      over.beginPath(); over.ellipse(x, y, r + 3, (r + 3) * K, 0, 0, TAU); over.fill();
      over.fillStyle = '#2c3942';
      over.beginPath(); over.ellipse(x, y, r, r * K, 0, 0, TAU); over.fill();
      over.fillStyle = '#151d28';
      over.fillRect(x - r, y - 1, r * 2, 2);
      over.fillRect(x - 1, Math.round(y - r * K), 2, Math.round(r * 2 * K));
      if (warn && Math.sin(air * 16) > 0) {
        drawRing(over, x, y, r + 2, '#e8c170', 0, 1, 2);
        lamp(x, y, 32, '#e8c170', 0.45);
      }
    }
  }

  // Closing Walls hazard boundary
  if (fight.wallShrink > 1 && !arena.round) {
    const sx0 = fight.wallShrink;
    const sy0 = sx0 * (arena.ay / Math.max(1, arena.ax));
    const xL = Math.round(sx(-arena.ax + sx0)), xR = Math.round(sx(arena.ax - sx0));
    const yT = Math.round(sy(-arena.ay + sy0)), yB = Math.round(sy(arena.ay - sy0));
    over.save();
    over.strokeStyle = Math.sin(air * 12) > 0 ? '#e03c3c' : '#f0b840';
    over.lineWidth = 3;
    over.setLineDash([8, 6]);
    over.strokeRect(xL, yT, xR - xL, yB - yT);
    over.restore();
  }

  // Mines & oil slicks
  for (const m of fight.things) {
    const x = Math.round(sx(m.x)), y = Math.round(sy(m.y));
    if (m.k === 'oil') {
      over.globalAlpha = clamp(m.t, 0, 1);
      for (const [r, c] of [[29, '#090a14'], [26, '#241527'], [15, '#402751']]) {
        over.fillStyle = c;
        for (let j = -r; j <= r; j++) {
          const w = Math.sqrt(r * r - j * j) + Math.sin(j * 0.5 + m.x) * 2;
          over.fillRect((x - w + (r === 15 ? -5 : 0)) | 0, (y + j * K) | 0, (w * 2) | 0, 1);
        }
      }
      over.globalAlpha = 1;
    } else {
      over.fillStyle = '#090a14'; over.fillRect(x - 8, y - 5, 17, 9);
      over.fillStyle = '#577277'; over.fillRect(x - 7, y - 5, 15, 6);
      over.fillStyle = '#819796'; over.fillRect(x - 5, y - 7, 11, 4);
      const on = m.t > 0 || Math.sin(air * 12) > 0;
      over.fillStyle = on ? '#cf573c' : '#602c2c';
      over.fillRect(x - 1, y - 9, 3, 3);
      if (on) lamp(x, y - 7, 18, '#ff5040', 0.6);
    }
  }

  // Shadows, cooldown rings, skid marks
  for (const b of fight.bots) {
    if (b.fall) continue;
    const up = floorLift(arena, b.x, b.y);
    const k = clamp(1 - b.z / 130, 0.35, 1);
    over.fillStyle = `rgba(9,10,20,${(0.55 * k).toFixed(2)})`;
    over.beginPath(); over.ellipse(sx(b.x), sy(b.y, up) + 1, 21 * k, 15 * k, 0, 0, TAU); over.fill();
    if (!b.dead && !b.isTop && !fight.done) {
      const f = b.kind === 'spin' || b.kind === 'flip' ? b.rpm : 1 - clamp(b.cd / b.cdMax, 0, 1);
      drawRing(over, sx(b.x), sy(b.y, up), 27, '#202e37');
      drawRing(over, sx(b.x), sy(b.y, up), 27, f >= 1 ? '#ebede9' : b.c, 0, f);
    }
    if (dt && b.isTop && !b.dead && b.z <= 0) {
      ground.fillStyle = 'rgba(9,10,20,.16)';
      ground.fillRect(sx(b.x) | 0, sy(b.y, up) | 0, 2, 1);
      if (rnd() < 0.3) addBit({ k: 'spark', x: b.x, y: b.y, z: 1, vx: rnd(-50, 50), vy: rnd(-50, 50), vz: rnd(20, 60), life: 0.22, t: 0 });
    }
    if (dt && !b.isTop && b.z <= 0 && !b.dead && (b.stun > 0 || b.over > 0 || Math.abs(-b.vx * b.dir[1] + b.vy * b.dir[0]) > 32) && Math.hypot(b.vx, b.vy) > 25) {
      ground.fillStyle = 'rgba(9,10,20,.3)';
      for (const [f, s] of [[-10, -12], [-10, 12], [6, -12], [6, 12]]) {
        ground.fillRect(sx(b.x + b.dir[0] * f - b.dir[1] * s) | 0, sy(b.y + b.dir[1] * f + b.dir[0] * s, up) | 0, 2, 2);
      }
    }
  }

  // Depth-sorted entities
  const drawList = [];
  if (OPT.saws) {
    arena.saws.forEach(([x, y], i) => drawList.push([y, () => {
      const X = Math.round(sx(x + sawOffsetX(i, fight.t))), Y = Math.round(sy(y)), a = fight.t * 22;
      for (let j = -14; j <= 0; j++) {
        for (let q = -15; q <= 15; q++) {
          const r = Math.hypot(q, j * 1.05), th = Math.atan2(j, q) + a;
          const R = 12.5 + 2.5 * ((((th * 14) / TAU) % 1) + 1) % 1;
          if (r > R) continue;
          over.fillStyle = r > R - 1.2 ? '#ebede9' : r < 4 ? '#a53030' : Math.sin(th * 3) > 0.5 ? '#577277' : '#a8b5b2';
          over.fillRect(X + q, Y + j, 1, 1);
        }
      }
      if (dt && rnd() < 0.25) addBit({ k: 'spark', x: x + sawOffsetX(i, fight.t) + rnd(-12, 12), y, z: 1, vx: rnd(-60, 60), vy: rnd(-20, 20), vz: rnd(30, 90), life: 0.3, t: 0 });
      lamp(X, Y - 4, 30, '#ff9050', 0.22);
    }]));
  }
  for (const [x, y, r] of arena.pillars) {
    drawList.push([y, () => {
      const p = getPillarSprite(r);
      over.drawImage(p, Math.round(sx(x)) - r - 1, Math.round(sy(y)) - p.foot);
    }]);
  }
  for (const c of fight.crates) {
    drawList.push([c.y, () => {
      const x = Math.round(sx(c.x)), g = Math.round(sy(c.y)), y = Math.round(sy(c.y, c.z)) - 12;
      const r = 11 * clamp(1 - c.z / 260, 0.4, 1);
      over.fillStyle = 'rgba(9,10,20,.5)';
      over.beginPath(); over.ellipse(x, g, r, r * 0.6, 0, 0, TAU); over.fill();
      over.fillStyle = '#090a14'; over.fillRect(x - 9, y - 8, 19, 20);
      over.fillStyle = c.gold ? '#ebede9' : '#e8c170'; over.fillRect(x - 8, y - 7, 17, 6);
      over.fillStyle = c.gold ? '#a23e8c' : '#be772b'; over.fillRect(x - 8, y - 1, 17, 12);
      if (c.gold) lamp(x, y, 54, '#df84a5', 0.7);
      over.fillStyle = '#884b2b'; over.fillRect(x - 8, y + 4, 17, 1);
      over.fillStyle = '#ebede9';
      for (const [a, b] of [[-1, 0], [0, 0], [1, 0], [2, 1], [1, 2], [0, 3], [0, 4], [0, 6]]) over.fillRect(x + a, y + 1 + b, 1, 1);
      if (c.z > 3) {
        over.fillStyle = '#ebede9'; over.fillRect(x - 11, y - 24, 23, 4);
        over.fillStyle = '#cf573c'; over.fillRect(x - 8, y - 28, 17, 5);
        over.fillStyle = '#a8b5b2';
        for (let i = 0; i < 12; i++) { over.fillRect((x - 11 + i * 0.3) | 0, y - 20 + i, 1, 1); over.fillRect((x + 11 - i * 0.3) | 0, y - 20 + i, 1, 1); }
      } else {
        lamp(x, y, 24, '#e8c170', 0.3 + 0.15 * Math.sin(air * 5));
      }
    }]);
  }
  for (const b of fight.bots) {
    drawList.push([b.fall ? b.fall.h[1] - 40 : b.y, () => {
      if (b.fall?.gone) return;
      const jx = b.heldBy ? Math.round(rnd(-1.4, 1.4)) : 0;
      const rumble = !b.isTop && !b.z && !b.stun && !b.over && !b.dead ? Math.round(Math.sin(air * 40 + b.seat) * 0.5) : 0;
      b.blade = (b.blade || 0) + b.rpm * 30 * dt;
      paintBot(box, b.vox, {
        yaw: b.yaw, tum: b.tum + (b.heldBy ? -0.16 : 0), arm: b.arm, kind: b.kind,
        white: b.white > 0 && (stop > 0 || !OPT.freeze || role === 'guest'),
        lean: b.lean, prec: b.prec, spin: b.blade,
        dark: b.fall ? clamp(1 + b.z / 75, 0.12, 1) : b.dead ? 0.5 : 1,
      });
      over.save();
      if (b.fall) {
        const [hx, hy] = b.fall.h;
        over.beginPath(); over.rect(0, 0, ART_W, sy(hy)); over.ellipse(sx(hx), sy(hy), fight.r, fight.r * K, 0, 0, TAU); over.clip();
      }
      if (!b.dead) drawTrail(over, b);
      const X = Math.round(sx(b.x)), Y = Math.round(sy(b.y, b.z + (b.fall ? 0 : floorLift(arena, b.x, b.y))));
      over.drawImage(box.canvas, X - BOX / 2 + jx, Y - BOX / 2 - 14 + rumble);
      over.restore();
      if (b.fall) return;

      if (b.isTop && !b.dead) {
        const fast = 0.3 + 0.7 * b.left;
        over.fillStyle = b.c;
        for (let q = 0; q < 2; q++) {
          for (let i = 0; i < 16 * fast; i++) {
            over.globalAlpha = 0.75 * (1 - i / 16);
            const a = b.yaw * 0.43 + q * Math.PI - i * 0.09 * b.way;
            over.fillRect((sx(b.x) + Math.cos(a) * 21) | 0, (sy(b.y, 6) + Math.sin(a) * 21 * K) | 0, 2, 1);
          }
        }
        over.globalAlpha = 1;
        lamp(X, Y - 4, 36, b.c, 0.14);
      }
      if (b.kind === 'spin' && b.rpm > 0.5 && !b.dead) lamp(X, Y - 4, 36, '#ff9050', (b.rpm - 0.5) * 0.5);
      if (b.shield > 0) for (const [r, h, c] of [[25, 4, '#4f8fba'], [24, 12, '#73bed3'], [18, 21, '#a4dddb']]) drawRing(over, X, Y - h, r + Math.sin(air * 9 + h) * 0.8, c, 0, 1, 1);
      if (b.wind > 0) { over.fillStyle = '#090a14'; over.fillRect(X - 3, Y - 46, 7, 17); over.fillStyle = '#e8c170'; over.fillRect(X - 2, Y - 45, 5, 9); over.fillRect(X - 2, Y - 34, 5, 4); }
      if (b.stun > 0.15 && !b.dead) for (let i = 0; i < 3; i++) { const a = air * 6 + (i * TAU) / 3; over.fillStyle = '#e8c170'; over.fillRect((X + Math.cos(a) * 13) | 0, (Y - 26 + Math.sin(a) * 4) | 0, 2, 2); }
      if (b.burn > 0 && !b.dead) {
        lamp(X, Y - 8, 36, '#ff7030', 0.45);
        if (dt && rnd() < 0.45) addBit({ k: 'spark', x: b.x + rnd(-10, 10), y: b.y + rnd(-8, 8), z: b.z + 10, vx: rnd(-20, 20), vy: rnd(-20, 20), vz: rnd(45, 95), life: rnd(0.15, 0.35), t: 0 });
      }
      if (dt && (b.dead ? rnd() < 0.5 : b.left < 0.35 && rnd() < 0.14)) smoke(b.x, b.y, b.z + 14, 1, b.dead ? '#202e37' : '#394a50', 14);
      if (dt && b.fired && !b.dead && rnd() < 0.3) sparks(b.x, b.y, b.z + 12, 1, 50);
      if (dt && b.pierced > 0 && !b.dead && rnd() < 0.1) sparks(b.x, b.y, b.z + 9, 2, 60);
      if (b.dead && !b.isTop) lamp(X, Y - 6, 42, '#ff7040', 0.5 + 0.3 * Math.sin(air * 19));
    }]);
  }
  // House Robot (if released)
  if (fight.house) {
    const h = fight.house;
    h.vox ??= buildVoxels(h.kind, {}, 0);
    drawList.push([h.y, () => {
      const up = floorLift(arena, h.x, h.y);
      over.fillStyle = 'rgba(9,10,20,0.65)';
      over.beginPath(); over.ellipse(sx(h.x), sy(h.y, up) + 2, 26, 18, 0, 0, TAU); over.fill();
      paintBot(box, h.vox, { yaw: h.yaw, tum: 0, arm: h.arm, kind: h.rare ? 'axe' : 'ram', white: false, dark: 1 });
      const X = Math.round(sx(h.x)), Y = Math.round(sy(h.y, up));
      over.drawImage(box.canvas, X - BOX / 2, Y - BOX / 2 - 14);
      lamp(X, Y - 10, 56, h.rare ? '#f0b840' : '#ff4040', 0.45);
    }]);
  }
  for (const [, fn] of drawList.sort((a, b) => a[0] - b[0])) fn();

  // Real nail-gun projectiles
  for (const s of fight.shots) {
    const x = sx(s.x), y = sy(s.y, 12);
    const l = Math.hypot(s.vx, s.vy) || 1;
    const dx = (s.vx / l) * 7, dy = (s.vy / l) * 7 * K;
    over.strokeStyle = '#ebede9';
    over.lineWidth = 2;
    over.beginPath(); over.moveTo(x - dx, y - dy); over.lineTo(x + dx, y + dy); over.stroke();
    lamp(x, y, 12, '#ffe0a0', 0.5);
  }

  // Particles
  for (const p of bits) {
    const x = sx(p.x), y = sy(p.y, p.z + floorLift(arena, p.x, p.y)), k = p.t / p.life;
    if (p.k === 'spark') {
      over.fillStyle = HOT[Math.min(4, Math.floor(k * 5))];
      for (let i = 0; i < 3; i++) over.fillRect((x - p.vx * 0.007 * i) | 0, (y - (p.vy * K - p.vz * KZ) * 0.007 * i) | 0, 1, 1);
      if (k < 0.6) lamp(x, y, 6, '#ffb060', 0.55);
    } else if (p.k === 'chunk') {
      over.fillStyle = '#090a14'; over.fillRect(x | 0, (y | 0) + 1, p.s, p.s);
      over.fillStyle = p.col; over.fillRect(x | 0, y | 0, p.s, p.s);
    } else if (p.k === 'smoke') {
      const r = p.r * (1 + k * 1.6);
      over.fillStyle = p.col;
      for (let j = -r | 0; j <= r; j++) for (let i = -r | 0; i <= r; i++) {
        if (i * i + j * j < r * r && BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] / 16 > k * 1.05 - 0.05) over.fillRect(x + i | 0, y + j | 0, 1, 1);
      }
    } else if (p.k === 'light') {
      lamp(x, y, p.r, p.col, 1 - k);
    }
  }

  over.drawImage(screen.front, 0, 0);

  // Always-visible gold player indicator (ground halo + YOU arrow) so you never lose track of your bot
  const mine = fight.bots[me];
  if (!demo && mine && !mine.out) {
    const up = floorLift(arena, mine.x, mine.y);
    const X = Math.round(sx(mine.x));
    const Yg = Math.round(sy(mine.y, up));
    drawRing(over, X, Yg, 31, '#f0b840', 0, 1, 2);
    const Y = Math.round(sy(mine.y, mine.z + up) - 46 + Math.sin(air * 7) * 2);
    over.fillStyle = '#090a14';
    over.fillRect(X - 15, Y - 12, 30, 11);
    over.font = 'bold 9px sans-serif';
    over.textAlign = 'center';
    over.fillStyle = '#f0b840';
    over.fillText('YOU', X, Y - 3);
    for (let i = 0; i < 6; i++) {
      over.fillStyle = '#f0b840';
      over.fillRect(X - 5 + i, Y + i, 11 - i * 2, 1);
    }
  }

  if (OPT.numbers) {
    for (const n of nums) {
      drawPixelWord(over, n.n, sx(n.x), sy(n.y, n.z) - 26 * (1 - (1 - clamp(n.t, 0, 0.8) / 0.8) ** 3), n.big, n.n === 'angry' ? '#cf573c' : n.big ? '#e8c170' : '#ebede9');
    }
  }

  // Utility AI Debug Overlay: live tactic, top score, and target line
  if (OPT.aiDebug && fight && !fight.done) {
    over.save();
    over.font = 'bold 10px monospace';
    over.textAlign = 'center';
    for (const b of fight.bots) {
      if (b.out || b.isTop || !b.ai) continue;
      const X = sx(b.x), Y = sy(b.y, b.z + floorLift(arena, b.x, b.y));
      if (b.mark && !b.mark.out) {
        over.strokeStyle = b.c;
        over.globalAlpha = 0.45;
        over.setLineDash([4, 4]);
        over.beginPath();
        over.moveTo(X, Y - 6);
        over.lineTo(sx(b.mark.x), sy(b.mark.y, b.mark.z) - 6);
        over.stroke();
        over.setLineDash([]);
        over.globalAlpha = 1;
      }
      const tac = b.ai.tactic || 'brawl';
      const sc = (b.ai.scores?.[tac] ?? 0).toFixed(2);
      const labelTxt = `${TACTICS[tac]?.label || tac} ${sc}`;
      over.fillStyle = 'rgba(9,10,20,0.82)';
      over.fillRect(X - 42, Y - 50, 84, 14);
      over.fillStyle = b.c;
      over.fillText(labelTxt, X, Y - 40);
    }
    over.restore();
  }

  // Animated crowd
  const hype = snd.hype;
  for (let i = 0; i < 90; i++) {
    const q = ((i * 7919) % 997) / 997;
    const x = Math.floor(((i + q) / 90) * ART_W);
    const row = i % 3;
    const hop = Math.max(0, Math.sin(air * (7 + q * 5) + i * 2.4)) * hype * 5;
    const y = Math.round(CY - wallY(arena, x - CX) * K - 34 - row * 9 - hop);
    if (y < 2 || Math.abs(x - CX) > arena.ax) continue;
    over.fillStyle = ['#4f8fba', '#a23e8c', '#be772b', '#468232', '#577277'][i % 5];
    over.fillRect(x - 2, y + 3, 5, 5);
    over.fillStyle = ['#d7b594', '#ad7757', '#7a4841'][i % 3];
    over.fillRect(x - 1, y, 3, 3);
    if (hop > 1.5) { over.fillRect(x - 4, y - 2, 1, 5); over.fillRect(x + 4, y - 2, 1, 5); }
  }
  for (let x = 40; x < ART_W; x += 80) lamp(x, Math.max(10, CY - arena.ay * K - 40), 60, '#a884f3', 0.16 + hype * 0.4);
  if (rnd() < 0.06 + hype * 0.25 + crowdFlash) {
    lamp(rnd(ART_W), rnd() < 0.7 ? rnd(110) : rnd(ART_H - 90, ART_H), 14, '#ffffff', 0.9);
  }
}

// ---------- Match & Ladder State ----------
let M = { phase: 'menu', mode: store.get('mode', 'career'), seats: [], round: 0, need: 3, ladder: null };
let fight = null;
let me = 0;
let role = null; // null (solo) | 'host' | 'guest'
let after = 0;
let wait = 0;
let paused = false;
let stage = '';
let demoMode = '';
let rig = createRig();
let wildState = null; // non-blocking wild card banner state

const howMany = () => clamp(store.get('count:' + M.mode, M.mode === 'career' ? 4 : 2) | 0, 2, 4);
const HOME_ARENA = { career: 'pit', bots: 'hill', tops: 'bowl' };
const arenaFor = mode => {
  const k = store.get('arena:' + mode);
  return ARENAS[k]?.modes.includes(mode) ? k : HOME_ARENA[mode];
};
let arena = arenaFor(M.mode);
const label = s => s.name || BOTS[s.kind].name;
const freshSeat = (kind, more = {}) => ({ kind, ups: {}, cpu: true, name: '', wins: 0, peer: null, ...more });

function setFightSpeed(spd) {
  simSpeed = spd;
  const b = $('#speedBtn');
  b.textContent = simSpeed + 'x';
  b.classList.toggle('fast', simSpeed > 1);
}

function setupArenaFight(seats) {
  screen.setArena((stage = arena));
  screen.wipe();
  bits = []; waves = []; nums = []; events = [];
  focus = null; slow = 1; slowT = stop = after = 0;
  wildState = null;
  $('#wildbar').hidden = true;
  snd.heavy = M.mode !== 'tops';
  $('#call').replaceChildren();
  fight = createFight(M.mode, arena, seats, OPT, say);
  for (let i = 0; i < fight.bots.length; i++) {
    const b = fight.bots[i];
    const customPaint = seats[i]?.paint;
    b.vox = buildVoxels(b.kind, b.ups, customPaint || b.pair);
    if (customPaint && PLAYER_PAINTS[customPaint]) b.c = PLAYER_PAINTS[customPaint].hex;
  }
}

// Persist active Battlegrounds run in localStorage so phone refreshes never lose progress
function saveBgRun(bg) {
  if (!bg) return;
  try {
    store.set('bgRun', {
      seed: bg.seed,
      heat: bg.heat,
      entrants: bg.entrants,
      lastSummary: bg.lastSummary || [],
      offers: rig?.offers || [],
    });
  } catch {}
}
function loadBgRun() {
  const saved = store.get('bgRun', null);
  if (!saved || !Array.isArray(saved.entrants) || saved.entrants.length < 2) return null;
  if (saved.entrants[0]?.eliminated || saved.entrants.filter(e => !e.eliminated).length <= 1) return null;
  return saved;
}
function clearBgRun() {
  store.set('bgRun', null);
}

function startDemoFight(quiet = false) {
  demo = true;
  snd.hush = quiet;
  snd.setDemoQuiet(true);
  demoMode = M.mode;
  if (role !== 'guest') arena = arenaFor(M.mode);
  const ks = MODES[M.mode].kinds;
  const start = ks.indexOf(pickOf(ks));
  const n = (role === 'guest' && M.seats.length) || howMany();
  const seats = Array.from({ length: n }, (_, i) => freshSeat(ks[(start + i) % ks.length])).map(s => {
    if (M.mode === 'career') {
      s.rig = createRig(16);
      runCpuShop(s);
    }
    return s;
  });
  setupArenaFight(seats);
  $('#hud').hidden = $('#clock').hidden = $('#speedBtn').hidden = $('#wildbar').hidden = $('#chantBar').hidden = $('#liveBug').hidden = true;
}

function fireSpectatorChant(text, soundKind) {
  snd.crowd(1.0);
  if (soundKind === 'horn') for (const f of [185, 233, 277]) snd.tone(f, f * 0.96, 0.16, 0.55, 'sawtooth');
  else if (soundKind === 'pit') snd.tone(240, 320, 0.14, 0.25, 'square');
  else snd.tone(soundKind === 'boo' ? 160 : 420, soundKind === 'boo' ? 110 : 620, 0.16, 0.25, 'triangle');
  call(`CROWD: "${text}"`, 2);
}

function updateChantBar() {
  const bar = $('#chantBar');
  const mine = fight?.bots?.[me];
  if (demo || M.phase !== 'fight' || !mine || !mine.out || fight.done) {
    bar.hidden = true;
    return;
  }
  if (!bar.hidden) return;
  bar.hidden = false;
  bar.replaceChildren(
    el('span', { textContent: 'KNOCKED OUT — CROWD CHANT:' }),
    btn('PIT! PIT!', () => fireSpectatorChant('PIT! PIT! PIT!', 'pit')),
    btn('AIRHORN', () => fireSpectatorChant('BWAAAAP!', 'horn')),
    btn('OHHH!', () => fireSpectatorChant('OHHHHH!!', 'cheer')),
    btn('BOOO!', () => fireSpectatorChant('BOOOOOO!', 'boo'))
  );
}

function startRound() {
  if (role === 'guest') send({ p: null });
  demo = snd.hush = paused = false;
  snd.setDemoQuiet(false);
  if (M.round === 1 && !M.ladder) rig = createRig();
  $('#pause').hidden = false;
  $('#speedBtn').hidden = role === 'guest';
  M.phase = 'intro';
  wait = 2.6;
  setupArenaFight(M.seats);
  $('#menu').hidden = true;
  document.body.classList.remove('inmenu');
  $('#hud').hidden = $('#clock').hidden = $('#liveBug').hidden = false;
  $('#chantBar').hidden = true;
  const arenaObj = getArena(arena);
  const heatTxt = M.bg ? `HEAT ${M.bg.heat}` : M.ladder ? `HEAT ${M.ladder.stage + 1}` : `ROUND ${M.round}`;
  $('#liveText').textContent = `LIVE · ${heatTxt} · ${arenaObj.label}`;
  snd.tone(330, 330, 0.22, 0.14, 'triangle');
  shout('3', 0.65);

  $('#hud').replaceChildren(...M.seats.map((s, i) => {
    const pipsText = M.bg
      ? `♥${s.lives ?? 40}`
      : M.ladder
      ? ''
      : '■'.repeat(s.wins) + '□'.repeat(M.need - s.wins);
    const d = el('div', { className: i === me ? 'you-hud' : '' },
      el('div', { className: 'who' },
        el('span', { textContent: i === me ? `★ YOU (${BOTS[s.kind].name})` : label(s) }),
        el('span', { className: 'pips', textContent: pipsText })
      ),
      el('div', { className: 'bar' }, el('i', { className: 'late' }), el('i', { className: 'hp' })),
      el('small')
    );
    d.style.setProperty('--c', fight.bots[i].c);
    return d;
  }));
}

function beginMatch(seats, ladder = null) {
  M = {
    phase: 'intro',
    mode: M.mode,
    seats,
    round: ladder ? 0 : 1,
    need: M.mode === 'career' ? clamp(store.get('need', 3) | 0, 2, 4) : 3,
    ladder,
  };
  for (const s of seats) s.rig = null;
  if (ladder) {
    rig = createRig(7); // small starting scrap budget for Ladder Heat 1
    arena = LADDER_STAGES[0].arena;
    M.phase = 'shop';
    M.offers = seats.map(() => ['ok']);
    M.picks = seats.map((s, i) => (i === me ? null : 'ok'));
    M.earn = seats.map(() => 0);
    openShop(false);
    return;
  }
  startRound();
}

function quickOffersFor(seat) {
  const all = MODES[M.mode].ups;
  return Object.keys(all)
    .filter(k => (!all[k][2] || all[k][2] === seat.kind) && !(k === 'hook' && seat.ups.hook))
    .map(k => [Math.random(), k])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(v => v[1]);
}

function roundOver() {
  const winner = fight.done.winner;
  M.last = winner ? winner.seat : -1;
  wildState = null;
  $('#wildbar').hidden = true;

  // 8-Bot Battlegrounds Tournament flow
  if (M.bg) {
    const bg = M.bg;
    const playerEntrant = bg.entrants[0];
    if (fight.bots[me]?.weights) {
      rig.weights = { ...fight.bots[me].weights };
      playerEntrant.weights = rig.weights;
    }
    // Rank live pod by finish order
    const ranked = fight.bots
      .map((b, i) => ({ entrant: M.bgPod[i], bot: b }))
      .sort((a, b) => {
        if (!a.bot.out && b.bot.out) return -1;
        if (a.bot.out && !b.bot.out) return 1;
        if (!a.bot.out && !b.bot.out) return b.bot.hp - a.bot.hp;
        return (b.bot.eliminatedAt || 0) - (a.bot.eliminatedAt || 0);
      })
      .map(x => ({ entrant: x.entrant, scrapPicked: x.bot.scrapPicked || 0 }));

    const myRank = ranked.findIndex(r => r.entrant.id === 0);
    const dmgTaken = BG_PLACE_DMG[myRank] ?? 16;
    const scrapBefore = playerEntrant.rig.scrap;
    const notes = applyBgPodResults(bg, ranked);
    const scrapGained = playerEntrant.rig.scrap - scrapBefore;

    // Simulate any other active pod in the background
    for (const pod of bg.pods) {
      if (pod === M.bgPod) continue;
      const otherRanked = simulatePodHeadless(pod, bg.arena);
      notes.push(...applyBgPodResults(bg, otherRanked));
    }
    bg.lastSummary = notes;
    rig.scrap = playerEntrant.rig.scrap;

    const alive = bg.entrants.filter(e => !e.eliminated);
    if (playerEntrant.eliminated || alive.length <= 1) {
      clearBgRun();
      M.phase = 'over';
      if (!playerEntrant.eliminated) snd.crowd(1.6);
      endMenu();
      return;
    }

    const finishedHeat = bg.heat;
    bg.heat++;
    saveBgRun(bg);
    M.phase = 'results';
    bgResultsMenu(bg, finishedHeat, myRank + 1, dmgTaken, scrapGained, notes);
    return;
  }

  // Single-player Career Ladder flow
  if (M.ladder) {
    // Save learned bandit weights from this heat
    if (fight.bots[me]?.weights) {
      rig.weights = { ...fight.bots[me].weights };
      rig.scrap += fight.bots[me].scrapPicked || 0;
    }
    const won = M.last === me;
    const st = LADDER_STAGES[M.ladder.stage];
    if (won) {
      M.ladder.stage++;
      if (M.ladder.stage >= LADDER_STAGES.length) {
        M.phase = 'over';
        snd.crowd(1.6);
        endMenu();
        return;
      }
      rig.scrap += st.scrapBonus;
      const nextSt = LADDER_STAGES[M.ladder.stage];
      arena = nextSt.arena;
      M.seats = [
        freshSeat(M.seats[me].kind, { cpu: false, name: 'You', ups: { ...rig.ups }, weights: rig.weights, locked: rig.locked }),
        ...nextSt.rivals.map(r => freshSeat(r.kind, { cpu: true, name: r.name, ups: { ...r.ups } })),
      ];
    } else {
      M.ladder.lives--;
      if (M.ladder.lives <= 0) {
        M.phase = 'over';
        endMenu();
        return;
      }
      rig.scrap += 6; // salvage scrap to retool for retry
    }
    M.phase = 'shop';
    M.offers = M.seats.map(() => ['ok']);
    M.picks = M.seats.map((s, i) => (i === me ? null : 'ok'));
    M.earn = M.seats.map(() => 0);
    openShop(false);
    return;
  }

  // Standard Lobby / Skirmish match flow
  if (winner) M.seats[winner.seat].wins++;
  if (winner && M.seats[winner.seat].wins >= M.need) {
    M.phase = 'over';
    if (winner.seat === me) snd.crowd(1.6);
    endMenu();
    return;
  }

  if (M.mode === 'career') {
    if (fight.bots[me]?.weights) rig.weights = { ...fight.bots[me].weights };
    M.seats.forEach((s, i) => {
      if (fight.bots[i]?.weights) s.weights = { ...fight.bots[i].weights };
    });
    M.phase = 'shop';
    M.offers = M.seats.map(() => ['ok']);
    const topDmg = Math.max(...fight.bots.map(b => b.dealt));
    M.earn = M.seats.map((s, i) => 7 + (i === M.last ? 2 : 1) + (fight.bots[i].dealt >= topDmg && topDmg > 0 ? 1 : 0) + (fight.bots[i].scrapPicked || 0));
    M.picks = M.seats.map((s, i) => {
      if (!s.cpu) return null;
      s.rig ||= { ...createRig(), ups: s.ups };
      s.rig.scrap += M.earn[i];
      runCpuShop(s);
      return 'ok';
    });
    M.shopT = performance.now();
    M.allT = undefined;
    M.tookKey = '';
    openShop(true);
    return;
  }

  M.phase = 'shop';
  M.offers = M.seats.map(quickOffersFor);
  M.picks = M.seats.map((s, i) => (s.cpu ? pickOf(M.offers[i]) : null));
  M.shopT = performance.now();
  M.allT = undefined;
  M.tookKey = '';
  quickShopMenu();
}

function nextRound() {
  if (M.mode === 'career') {
    if (!M.picks[me]) M.seats[me].ups = { ...rig.ups };
    M.seats[me].weights = rig.weights;
    M.seats[me].locked = rig.locked;
    M.round++;
    startRound();
    return;
  }
  M.picks.forEach((k, i) => {
    k ??= M.offers[i][0];
    M.seats[i].ups[k] = (M.seats[i].ups[k] || 0) + 1;
  });
  M.round++;
  startRound();
}

// ---------- Non-blocking Wild Card Bar ----------
function triggerWildBar() {
  fight.wildNow = false;
  const offers = fight.bots.map(b => fight.wildOptionsFor(b));
  const picks = M.seats.map((s, i) => (s.cpu || offers[i][0] === 'none' ? pickOf(offers[i]) : null));
  wildState = { offers, picks, applied: M.seats.map(() => false), endsAt: performance.now() + 9000 };
  // CPUs immediately activate their wild cards
  fight.bots.forEach((b, i) => {
    if (picks[i] && picks[i] !== 'none') {
      fight.playWildCard(b, picks[i]);
      wildState.applied[i] = true;
    }
  });
  renderWildBar();
}

function renderWildBar() {
  const bar = $('#wildbar');
  if (!wildState || demo || M.phase !== 'fight' || fight.done) {
    bar.hidden = true;
    return;
  }
  const mine = wildState.offers[me] || ['none'];
  const picked = wildState.picks[me];
  if (mine[0] === 'none' || picked) {
    bar.hidden = true;
    return;
  }
  const left = Math.max(0, Math.ceil((wildState.endsAt - performance.now()) / 1000));
  bar.hidden = false;
  bar.replaceChildren(
    el('div', { className: 'wild-head' },
      el('span', { textContent: 'WILD CARD — pick one live (keys 1-3)' }),
      el('span', { id: 'wildTimer', textContent: `${left}s` })
    ),
    el('div', { className: 'wild-cards' }, ...mine.map((k, idx) => {
      const [name, line] = WILD_CARDS[k];
      return el('button', {
        onclick: () => chooseWildCard(k),
      }, el('b', { textContent: `${idx + 1}. ${name}` }), el('span', { textContent: line }));
    }))
  );
}

function chooseWildCard(key) {
  if (!wildState || wildState.picks[me]) return;
  snd.tone(520, 1040, 0.22, 0.16, 'square');
  wildState.picks[me] = key;
  if (role === 'guest') {
    send({ w: [M.round, key] });
  } else if (!wildState.applied[me]) {
    fight.playWildCard(fight.bots[me], key);
    wildState.applied[me] = true;
  }
  $('#wildbar').hidden = true;
}

function tickWildBar(now) {
  if (!wildState) return;
  const timerEl = $('#wildTimer');
  const left = Math.max(0, Math.ceil((wildState.endsAt - now) / 1000));
  if (timerEl) timerEl.textContent = `${left}s`;
  if (now >= wildState.endsAt) {
    if (role !== 'guest') {
      fight.bots.forEach((b, i) => {
        if (!wildState.applied[i]) {
          const pick = wildState.picks[i] || wildState.offers[i]?.[0];
          if (pick && pick !== 'none') fight.playWildCard(b, pick);
          wildState.applied[i] = true;
        }
      });
    }
    wildState = null;
    $('#wildbar').hidden = true;
  }
}

// ---------- Garage / Hearthstone-Style Workbench UI ----------
let selectedScoutId = -1;
let lastBoughtSlot = '';
let selectedSlotKey = '';
let shopEndsAt = 0;

function openShop(addEarnings = true) {
  if (addEarnings && M.earn?.[me]) rig.scrap += M.earn[me];
  const maxTier = M.bg ? shopTierForHeat(M.bg.heat) : M.ladder ? shopTierForHeat(M.ladder.stage + 1) : 3;
  rig.offers = rollShopOffers(M.seats[me].kind, rig, 4, maxTier);
  lastBoughtSlot = '';
  shopEndsAt = performance.now() + 120000; // generous 2:00 prep timer
  partsMenu();
}

function partsMenu() {
  snd.hush = true; // no background battle noise while picking parts
  const kind = M.seats[me].kind;
  const u = rig.ups;
  const done = !!M.picks[me];
  const stats = previewStats(kind, u);
  const paint = M.seats[me].paint || '';
  const maxTier = M.bg ? shopTierForHeat(M.bg.heat) : M.ladder ? shopTierForHeat(M.ladder.stage + 1) : 3;

  const act = (fn, soundKind = 'click', boughtSlot = '') => () => {
    if (done) return;
    const res = fn();
    lastBoughtSlot = boughtSlot;
    if (res?.convertedTo) {
      M.seats[me].kind = res.convertedTo;
      if (M.bg) M.bg.entrants[0].kind = res.convertedTo;
      rig.offers = rollShopOffers(res.convertedTo, rig, 4, maxTier);
      lastBoughtSlot = 'weapon';
      snd.ui('convert');
    } else {
      snd.ui(soundKind);
    }
    if (M.bg) {
      M.bg.entrants[0].ups = { ...rig.ups };
      M.bg.entrants[0].rig = rig;
      saveBgRun(M.bg);
    }
    partsMenu();
  };

  const evName = arena.event === 'house'
    ? HOUSE_ROBOTS[arena.houseKind || 'clank'].name
    : arena.event === 'walls'
    ? 'Closing Walls'
    : 'Pit Release';
  const stageLabel = M.bg
    ? `HEAT ${M.bg.heat} · TIER ${maxTier}`
    : M.ladder
    ? `HEAT ${M.ladder.stage + 1}`
    : `ROUND ${M.round}`;

  // Build 8-bot Left Lobby Rail (always visible in Battlegrounds, or match opponents in other modes)
  const railEntrants = M.bg
    ? M.bg.entrants.slice().sort((a, b) => b.lives - a.lives)
    : M.seats.map((s, i) => ({
        id: i,
        name: i === me ? 'You' : label(s),
        kind: s.kind,
        ups: s.ups,
        lives: s.wins,
        eliminated: false,
        paint: s.paint || 0,
      }));
  const defaultScout = M.bg
    ? (M.bgPod?.find(e => e.id !== 0 && !e.eliminated) || railEntrants.find(e => e.id !== 0))
    : railEntrants.find(e => e.id !== me);
  const scoutTarget = railEntrants.find(e => e.id === selectedScoutId) || defaultScout;

  const railItems = railEntrants.map(ent => {
    const isMe = M.bg ? ent.id === 0 : ent.id === me;
    const isNext = M.bg ? (!isMe && M.bgPod?.includes(ent) && !ent.eliminated) : !isMe;
    const entPaint = ent.paint || (isMe ? paint : 0);
    const col = (entPaint && PLAYER_PAINTS[entPaint]) ? PLAYER_PAINTS[entPaint].hex : BOTS[ent.kind].c;
    const row = el('div', {
      className: 'rail-item' + (isMe ? ' me' : '') + (isNext ? ' next' : '') + (ent.eliminated ? ' dead' : ''),
      onclick: () => { selectedScoutId = ent.id; lastBoughtSlot = ''; partsMenu(); },
    },
      staticBotPic(ent.kind, ent.ups, entPaint, 'rail-pic'),
      el('div', { className: 'rail-info' },
        el('b', { textContent: ent.name }),
        el('small', { textContent: BOTS[ent.kind].name })
      ),
      el('div', { className: 'rail-right' },
        isNext ? el('span', { className: 'rail-next', textContent: 'NEXT' }) : null,
        el('span', { className: 'rail-hp' },
          ent.eliminated ? 'OUT' : M.bg ? el('span', { className: 'h-ico', textContent: '♥' }) : null,
          ent.eliminated ? null : M.bg ? String(ent.lives) : `${ent.lives}W`
        )
      )
    );
    row.style.setProperty('--c', col);
    return row;
  });

  // 4 Shop Shelf Cards with Tier 1/2/3 rarity frames, replace warnings, and plain-English combo explanations
  const shopCards = rig.offers.map(k => {
    const p = PARTS[k];
    const cost = partCost(rig, k);
    const tier = p.tier || 1;
    const isUpgrade = !!u[k];
    const isConv = !!p.convertsTo;
    const cat = SLOTS[p.slot];
    const existing = !isUpgrade && !isConv ? partInSlot(u, p.slot) : null;
    const testUps = { ...u, [k]: (u[k] || 0) + 1 };
    const newCombo = activeCombos(testUps).find(c => !stats.combos.some(old => old.id === c.id));
    const card = el('button', {
      className: `shop-card tier-${tier}` + (isUpgrade ? ' upgrade' : ''),
      disabled: done || rig.scrap < cost,
      onclick: act(() => buyShopPart(rig, k), isConv ? 'convert' : 'buy', p.slot),
    },
      el('span', { className: 'tier-badge', textContent: `T${tier}` }),
      el('div', { className: 'card-ico' }, partIcon(k)),
      el('span', { className: 'cat-pill', textContent: isConv ? 'PRIMARY WEAPON' : cat.label }),
      el('b', { textContent: p.name }),
      el('span', { className: 'card-desc', textContent: p.text }),
      existing ? el('span', { className: 'replace-warn', textContent: `⇄ Replaces ${PARTS[existing].name}` }) : null,
      isUpgrade ? el('span', { className: 'card-tag', textContent: `▲ UPGRADE Lv.${u[k] + 1}` }) : null,
      newCombo ? el('span', { className: 'card-tag combo-tag', textContent: `★ Combo: ${newCombo.text}` }) : null,
      el('div', { className: 'buy-bar' }, el('span', { className: 'coin-dot' }), el('span', { textContent: `${cost}` }))
    );
    card.style.setProperty('--cat', cat.col || '#f0b840');
    return card;
  });

  // 5 Equipped Slot Tiles (Weapon, Armour, Drive, Tech, AI) with visible descriptions & purchase flash
  const slotTiles = Object.entries(SLOTS).map(([slotKey, slotInfo]) => {
    const k = partInSlot(u, slotKey);
    const part = k ? PARTS[k] : null;
    const hasPrimary = slotKey === 'weapon' && kind !== 'stock';
    const sellVal = k ? Math.max(1, Math.floor(part.cost * 0.5 * u[k])) : 0;
    const tierCls = part ? ` tier-${part.tier || 1}` : '';
    const flashCls = lastBoughtSlot === slotKey ? ' just-bought' : '';
    const descText = part ? part.text : hasPrimary ? BOTS[kind].text : '';
    const tile = el('div', {
      className: 'slot-tile ' + (k || hasPrimary ? 'filled' : 'empty') + tierCls + flashCls + (selectedSlotKey === slotKey ? ' active-slot' : ''),
      title: descText || `${slotInfo.label} slot (empty)`,
      onclick: () => {
        if (!k && !hasPrimary) return;
        selectedSlotKey = selectedSlotKey === slotKey ? '' : slotKey;
        lastBoughtSlot = '';
        partsMenu();
      },
    },
      el('div', { className: 'mini-ico' }, k ? partIcon(k) : hasPrimary ? partIcon(kind) : icon(slotKey)),
      el('small', { textContent: slotInfo.label }),
      el('b', { textContent: k ? part.name : hasPrimary ? BOTS[kind].role : 'Empty' }),
      k && u[k] > 1 ? el('span', { className: 'stars', textContent: '★'.repeat(u[k]) }) : null,
      descText ? el('span', { className: 'slot-desc', textContent: descText }) : null,
      k ? el('button', { className: 'sell-btn', disabled: done, onclick: e => { e.stopPropagation(); act(() => sellEquippedPart(rig, k), 'sell')(); }, textContent: `Sell +${sellVal}` }) : null
    );
    tile.style.setProperty('--cat', slotInfo.col || '#577277');
    return tile;
  });

  // Mobile tap-to-inspect slot detail bar (keeps 5 equipped slots + shop cards all visible on one phone screen)
  const inspKey = selectedSlotKey ? partInSlot(u, selectedSlotKey) : null;
  const inspPart = inspKey ? PARTS[inspKey] : null;
  const inspPrimary = selectedSlotKey === 'weapon' && !inspKey && kind !== 'stock';
  const mobileSlotDetail = (inspPart || inspPrimary) ? el('div', { className: 'slot-detail-bar' },
    el('div', { style: 'flex:1' },
      el('b', { textContent: inspPart ? `${inspPart.name}${u[inspKey] > 1 ? ` (Lv.${u[inspKey]})` : ''}` : `${BOTS[kind].name} (${BOTS[kind].role})` }),
      el('span', { textContent: inspPart ? inspPart.text : BOTS[kind].text })
    ),
    inspPart ? el('button', {
      disabled: done,
      onclick: act(() => { selectedSlotKey = ''; return sellEquippedPart(rig, inspKey); }, 'sell'),
      textContent: `Sell +${Math.max(1, Math.floor(inspPart.cost * 0.5 * u[inspKey]))}`,
    }) : null
  ) : null;

  // Clear learned habits bar (shown once your bot has fought and adapted its tactics)
  const habits = summarizeHabits(rig.weights, rig.locked);
  const habitStrip = habits.length ? el('div', { className: 'habit-strip' },
    el('span', { className: 'habit-label', textContent: 'BOT ADAPTED (from winning exchanges):' }),
    ...habits.map(h => el('span', { className: 'habit-pill', title: 'Your bot learned this habit by winning exchanges with it. Click Keep to lock it in.' },
      el('span', { textContent: `${h.dir === 'high' ? '▲' : '▼'} ${h.text}` }),
      el('button', { disabled: done, onclick: act(() => { rig.locked[h.key] = !rig.locked[h.key]; }), textContent: h.locked ? 'Kept' : 'Keep' })
    ))
  ) : null;

  const myCol = (paint && PLAYER_PAINTS[paint]) ? PLAYER_PAINTS[paint].hex : BOTS[kind].c;
  const benchBot = el('div', { className: 'bench-bot' },
    staticBotPic(kind, u, paint, 'bench-pic'),
    el('span', { className: 'bench-name', textContent: BOTS[kind].name }),
    el('div', { className: 'bench-stats' },
      el('span', {}, el('b', { textContent: stats.hp }), ' HP'),
      el('span', {}, el('b', { textContent: stats.mass + 't' }), ' Wt'),
      el('span', {}, el('b', { textContent: stats.speed }), ' Spd')
    )
  );
  benchBot.style.setProperty('--c', myCol);

  const remSecs = Math.max(0, Math.ceil((shopEndsAt - performance.now()) / 1000));
  const fmtTimer = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  menu(() => [
    el('div', { className: 'board' },
      el('div', { className: 'board-top' },
        !role ? btn('← Title', () => { snd.ui('back'); startDemoFight(false); titleMenu(); }, 'ghost') : null,
        el('span', { className: 'stage-pill', textContent: stageLabel }),
        el('div', { className: 'stage-arena' },
          getArena(arena).label,
          el('small', { textContent: `· ${evName} (at 30s)` })
        ),
        !done ? el('span', { className: 'timer-pill' + (remSecs <= 15 ? ' warn' : ''), id: 'shopTimer', textContent: `⏱ ${fmtTimer(remSecs)}` }) : null,
        M.bg ? el('span', { className: 'heart-bank' }, el('span', { className: 'h-ico', textContent: '♥' }), el('span', { textContent: `${M.bg.entrants[0].lives}` })) : null,
        el('span', { className: 'coin-bank' }, el('span', { className: 'coin-dot' }), el('span', { textContent: `${rig.scrap}` }))
      ),
      el('div', { className: 'lobby-rail' },
        el('div', { className: 'rail-title', textContent: M.bg ? 'LOBBY (8 BOTS)' : 'MATCH' }),
        ...railItems,
        scoutTarget ? el('div', { className: 'rail-scout' },
          el('b', { textContent: `${scoutTarget.name} · ${BOTS[scoutTarget.kind].name}` }),
          formatPartList(scoutTarget.ups)
        ) : null
      ),
      el('div', { className: 'shop-shelf' },
        el('div', { className: 'shelf-grid' }, ...shopCards),
        el('div', { className: 'shelf-acts' },
          el('button', {
            className: 'reroll-btn',
            disabled: done || rig.scrap < 1,
            onclick: act(() => { rig.scrap -= 1; rig.offers = rollShopOffers(kind, rig, 4, maxTier); }),
          }, el('span', { textContent: 'Reroll' }), el('span', { className: 'coin-dot' }), el('span', { textContent: '1' })),
          done
            ? say1('Waiting for other players...')
            : btn(M.bg ? `FIGHT HEAT ${M.bg.heat}` : 'FIGHT', () => { snd.ui('start'); readyShop(); }, 'main fight-btn')
        )
      ),
      el('div', { className: 'workbench' },
        benchBot,
        el('div', { className: 'bench-slots' },
          el('div', { className: 'slot-grid' }, ...slotTiles),
          mobileSlotDetail,
          habitStrip
        )
      )
    ),
  ], true);
}

function readyShop() {
  M.seats[me].ups = { ...rig.ups };
  if (M.bg) {
    M.bg.entrants[0].ups = { ...rig.ups };
    M.bg.entrants[0].rig = rig;
  }
  M.picks[me] = 'ok';
  if (role === 'guest') send({ p: [M.round, rig.ups] });
  if (!role) nextRound();
  else partsMenu();
}

function scoutCards() {
  return M.seats.map((s, i) => {
    if (i === me) return null;
    const isCareerShop = M.phase === 'shop' && M.mode === 'career';
    const status = isCareerShop
      ? (M.picks[i] ? formatPartList(s.ups) : 'Shopping...')
      : M.picks[i] ? `Picked ${MODES[M.mode].ups[M.picks[i]][0]}` : 'Choosing...';
    const comboNames = isCareerShop && M.picks[i]
      ? activeCombos(s.ups).map(c => c.name).join(' · ')
      : '';
    return tint(el('div', {},
      el('b', { textContent: `${label(s)}${!M.ladder && !M.bg ? ` (${s.wins}W)` : ''}` }),
      el('span', { textContent: `${BOTS[s.kind].name} · ${BOTS[s.kind].role}` }),
      el('small', { textContent: status }),
      comboNames ? el('small', { style: 'color:var(--gold)', textContent: `Combo: ${comboNames}` }) : null
    ), s.kind);
  }).filter(Boolean);
}

const showTook = () => $('#took')?.replaceChildren(...scoutCards());

// ---------- Menus & DOM Helpers ----------
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
};
const btn = (textContent, onclick, className = '') => el('button', { textContent, onclick, className });
const say1 = textContent => el('p', { textContent });
const dock = (...kids) => el('div', { className: 'dock' }, ...kids);
const big = c => { c.className = 'big'; return c; };
const tint = (e, k) => { e.style.setProperty('--c', BOTS[k].c); return e; };

let spinners = [];
function portrait(kind, u = {}, paint = 0) {
  const c = createBoxCanvas();
  spinners.push({ g: c.getContext('2d'), vox: buildVoxels(kind, u, paint), kind });
  return c;
}

function menu(make, isBoard = false) {
  const name = e => e.getAttribute('aria-label') || e.textContent;
  const m = $('#menu');
  const was = m.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' ? name(document.activeElement) : null;
  paused = false;
  $('#pause').hidden = demo || M.phase === 'over';
  spinners = [];
  m.classList.toggle('board-mode', !!isBoard);
  m.replaceChildren(...make().filter(Boolean));
  m.hidden = false;
  m.scrollTop = 0;
  document.body.classList.add('inmenu');
  if (was) [...m.querySelectorAll('button')].find(e => name(e) === was)?.focus();
  // Push a browser history guard whenever leaving the title screen so Android Back gesture navigates in-app
  const onTitle = !isBoard && !!m.querySelector('.hero-top');
  if (!onTitle && !history.state?.sub) {
    try { history.pushState({ sub: true }, ''); } catch {}
  }
}

function pauseMenu() {
  if (demo || M.phase === 'over') return;
  menu(() => [dock(
    el('h2', { textContent: role ? 'Menu' : 'Paused' }),
    role ? say1('The match continues while this menu is open.') : '',
    el('div', { className: 'acts' },
      btn('Resume', unpause, 'main'),
      role === 'host' ? btn('Back to lobby', toLobby) : null,
      role ? btn('Leave game', leave) : btn('Quit to title', () => { startDemoFight(); titleMenu(); })
    )
  )]);
  paused = true;
}

function unpause() {
  if (M.phase === 'shop') return M.mode === 'career' ? partsMenu() : quickShopMenu();
  paused = false;
  $('#menu').hidden = true;
  document.body.classList.remove('inmenu');
  document.activeElement?.blur();
}

function dial(name, list, on, pick) {
  const i = Math.max(0, list.findIndex(q => q[0] === on));
  const go = d => () => pick(list[(i + d + list.length) % list.length][0]);
  const arrow = (t, d, lbl) => {
    const b = btn(t, go(d));
    b.setAttribute('aria-label', `${lbl} ${name}`);
    return b;
  };
  const can = pick && list.length > 1;
  return el('div', { className: 'dial' },
    el('span', { textContent: name }),
    can ? arrow('<', -1, 'Previous') : null,
    el('b', { textContent: list[i][1] }),
    can ? arrow('>', 1, 'Next') : null
  );
}

let redraw = () => {};
const setMode = k => { M.mode = k; store.set('mode', k); startDemoFight(); redraw(); };
const modeDial = () => dial('Mode', Object.entries(MODES).map(([k, m]) => [k, m.label]), M.mode, setMode);
const countDial = (on, least = 2) => dial('Bots', [2, 3, 4].filter(n => n >= least).map(n => [n, String(n)]), on, k => { store.set('count:' + M.mode, k); startDemoFight(); redraw(); });
const lengthDial = () => M.mode === 'career' ? dial('First to', [2, 3, 4].map(n => [n, `${n} wins`]), store.get('need', 3), k => { store.set('need', k); redraw(); }) : null;
const arenaDial = can => dial('Arena', Object.entries(ARENAS).filter(([, a]) => a.modes.includes(M.mode)).map(([k, a]) => [k, a.label]), arena, can && (k => { store.set('arena:' + M.mode, k); startDemoFight(); redraw(); }));
const myPick = () => { const ks = MODES[M.mode].kinds, k = store.get('kind:' + M.mode); return ks.includes(k) ? k : ks[0]; };

function picker(on, pick, kinds = MODES[M.mode].kinds, paint = 0) {
  return el('div', { className: 'picker' },
    el('div', { className: 'faces', style: `grid-template-columns:repeat(${kinds.length},1fr)` }, ...kinds.map(k => {
      const e = tint(el('button', { onclick: () => pick(k) }, portrait(k, {}, k === on ? paint : 0)), k);
      e.setAttribute('aria-label', BOTS[k].name);
      e.setAttribute('aria-pressed', k === on);
      return e;
    })),
    tint(el('div', { className: 'about' },
      big(portrait(on, {}, paint)),
      el('div', {},
        el('div', {}, el('b', { textContent: BOTS[on].name }), el('span', { className: 'role-tag', textContent: BOTS[on].role })),
        say1(BOTS[on].text)
      )
    ), on)
  );
}

function titleMenu() {
  M = { phase: 'menu', mode: 'career', seats: [], round: 0, ladder: null, bg: null };
  me = 0; role = null;
  $('#shout').replaceChildren();
  if (!demo || !fight) startDemoFight(false);
  else { snd.hush = false; snd.setDemoQuiet(true); }
  redraw = titleMenu;
  const savedBg = loadBgRun();

  menu(() => [
    el('div', { className: 'hero-top' },
      el('div', { className: 'tv-tag' },
        el('span', { className: 'live-dot' }),
        el('span', { textContent: `LIVE FROM THE STUDIO · ${window.CLANKER_VERSION || 'v4'}` })
      ),
      el('h1', { textContent: 'CLANKER DOME' })
    ),
    el('div', { className: 'hero-bottom' },
      el('div', { className: 'hero-cta' },
        savedBg ? btn(`RESUME HEAT ${savedBg.heat} (♥${savedBg.entrants[0].lives})`, () => {
          snd.ui('start');
          M.mode = 'career';
          store.set('mode', 'career');
          setupBgHeat(savedBg, savedBg.offers);
        }, 'main') : null,
        btn(savedBg ? 'NEW BATTLEGROUNDS' : 'PLAY BATTLEGROUNDS (8-BOT)', () => {
          snd.ui('start');
          M.mode = 'career';
          store.set('mode', 'career');
          bgDraftMenu();
        }, savedBg ? 'alt' : 'main'),
        !savedBg ? btn('MULTIPLAYER LOBBY', () => { snd.wake(); M.mode = 'career'; store.set('mode', 'career'); togetherMenu(); }, 'alt') : null
      ),
      el('div', { className: 'hero-submodes' },
        savedBg ? btn('Multiplayer Lobby', () => { snd.wake(); M.mode = 'career'; store.set('mode', 'career'); togetherMenu(); }, 'ghost') : null,
        btn('Solo Ladder', () => { snd.wake(); M.mode = 'career'; store.set('mode', 'career'); ladderPickMenu(); }, 'ghost'),
        btn('Quick Bots', () => { snd.wake(); M.mode = 'bots'; store.set('mode', 'bots'); pickMenu(); }, 'ghost'),
        btn('Spinning Tops', () => { snd.wake(); M.mode = 'tops'; store.set('mode', 'tops'); pickMenu(); }, 'ghost')
      )
    ),
  ]);
}

function setupBgHeat(bg, savedOffers = null) {
  bg.arena = bgArenaForHeat(bg.seed, bg.heat - 1);
  bg.pods = makeBgPods(bg);
  const myPod = bg.pods.find(p => p.some(e => e.id === 0)) || bg.pods[0];
  arena = bg.arena;
  const seats = myPod.map(e => freshSeat(e.kind, {
    cpu: e.cpu,
    name: e.name,
    ups: { ...e.ups },
    lives: e.lives,
    wins: e.wins,
    weights: e.weights,
    locked: e.locked,
    paint: e.paint || 0,
  }));
  me = myPod.findIndex(e => e.id === 0);
  if (me < 0) me = 0;
  M = {
    phase: 'shop',
    mode: 'career',
    seats,
    round: bg.heat - 1,
    need: 99,
    ladder: null,
    bg,
    bgPod: myPod,
    offers: seats.map(() => ['ok']),
    picks: seats.map((s, i) => (i === me ? null : 'ok')),
    earn: seats.map(() => 0),
  };
  rig = bg.entrants[0].rig;
  if (Array.isArray(savedOffers) && savedOffers.length) {
    rig.offers = savedOffers;
    lastBoughtSlot = '';
    shopEndsAt = performance.now() + 120000;
    partsMenu();
  } else {
    openShop(false);
  }
  saveBgRun(bg);
}

function bgResultsMenu(bg, heatNum, place, dmgTaken, scrapGained, notes) {
  snd.hush = true;
  const placeWord = ['1st Place!', '2nd Place', '3rd Place', '4th Place'][place - 1] || `${place}th Place`;
  const aliveCount = bg.entrants.filter(e => !e.eliminated).length;
  const elimNotes = notes.filter(n => n.includes('ELIMINATED'));
  const sorted = bg.entrants.slice().sort((a, b) => b.lives - a.lives);

  menu(() => [dock(
    el('h2', { textContent: `Heat ${heatNum} Results` }),
    el('div', { className: 'results-banner' },
      el('div', {},
        el('b', { textContent: placeWord }),
        el('span', { textContent: dmgTaken ? `Took ${dmgTaken} tournament damage · ${bg.entrants[0].lives}♥ remaining` : `No damage taken · ${bg.entrants[0].lives}♥ remaining` })
      ),
      el('span', { className: 'pill gold', textContent: `+${scrapGained} Scrap (${bg.entrants[0].rig.scrap} total)` })
    ),
    elimNotes.length
      ? el('div', { className: 'results-notes' }, ...elimNotes.map(t => el('div', { textContent: t })))
      : null,
    el('div', { className: 'scout-title', style: 'flex:0 0 100%;text-align:left', textContent: `TOURNAMENT STANDINGS (${aliveCount}/8 ALIVE)` }),
    el('div', { className: 'bg-standings' },
      ...sorted.map(ent => {
        const cls = 'bg-card' + (ent.id === 0 ? ' me' : '') + (ent.eliminated ? ' dead' : '');
        return tint(el('div', { className: cls },
          el('b', { textContent: ent.name }),
          el('span', { className: 'hearts', textContent: ent.eliminated ? 'OUT' : `♥${ent.lives}` })
        ), ent.kind);
      })
    ),
    el('div', { className: 'acts' },
      btn('← Back to Title', () => { snd.ui('back'); startDemoFight(); titleMenu(); }),
      btn(`Open Garage for Heat ${bg.heat}`, () => { snd.ui('start'); setupBgHeat(bg); }, 'main')
    )
  )]);
}

// Clean 3-option Primary Weapon Draft screen (fits all 3 on one mobile screen)
function bgDraftMenu() {
  M = { phase: 'menu', mode: 'career', seats: [], round: 0, ladder: null, bg: null };
  me = 0; role = null;
  if (!demo || !fight) startDemoFight(true);
  else snd.hush = true;
  redraw = bgDraftMenu;
  const choices = ROBOT_KINDS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const pick = k => () => {
    snd.ui('convert');
    const bg = createBattlegrounds(k, cleanText(myName) || 'You');
    setupBgHeat(bg);
  };
  menu(() => [dock(
    el('div', { className: 'draft-top' },
      btn('← Back', () => { snd.ui('back'); titleMenu(); }, 'ghost'),
      el('h2', { textContent: 'CHOOSE YOUR CLANKER' })
    ),
    say1('Pick 1 of 3 starter bots to enter the 8-bot tournament.'),
    el('div', { className: 'draft-grid' }, ...choices.map(k => {
      const b = BOTS[k];
      const card = el('button', { className: 'draft-card', onclick: pick(k) },
        staticBotPic(k, {}, 'gold', 'draft-pic'),
        el('div', { className: 'draft-body' },
          el('div', { className: 'draft-head' },
            el('div', { className: 'mini-ico' }, partIcon(k)),
            el('div', {},
              el('b', { textContent: b.role }),
              el('small', { textContent: b.name })
            )
          ),
          el('span', { className: 'draft-desc', textContent: b.text })
        ),
        el('span', { className: 'draft-cta', textContent: 'Pick' })
      );
      card.style.setProperty('--c', b.c);
      return card;
    }))
  )]);
}

function ladderPickMenu() {
  M = { phase: 'menu', mode: 'career', seats: [], round: 0, ladder: null };
  me = 0; role = null;
  arena = LADDER_STAGES[0].arena;
  startDemoFight();
  redraw = ladderPickMenu;
  const kind = myPick();
  const launch = () => {
    snd.wake();
    const st = LADDER_STAGES[0];
    const seats = [
      freshSeat(kind, { cpu: false, name: 'You' }),
      ...st.rivals.map(r => freshSeat(r.kind, { cpu: true, name: r.name, ups: { ...r.ups } })),
    ];
    beginMatch(seats, { stage: 0, lives: 3 });
  };
  menu(() => [dock(
    el('h2', { textContent: 'Solo Career Ladder' }),
    say1('Fight through 5 escalating heats. You start with 7 scrap and 3 repair lives.'),
    picker(kind, k => { store.set('kind:career', k); ladderPickMenu(); }),
    el('div', { className: 'side' },
      el('div', { className: 'dial' }, el('span', { textContent: 'Format' }), el('b', { textContent: '5 Heats' })),
      el('div', { className: 'dial' }, el('span', { textContent: 'Lives' }), el('b', { textContent: '3 Repairs' })),
      el('div', { className: 'acts' }, btn('Back', titleMenu), btn('Enter Garage', launch, 'main'))
    )
  )]);
}

function pickMenu() {
  M = { phase: 'menu', mode: M.mode, seats: [], round: 0, ladder: null };
  me = 0; role = null;
  $('#shout').replaceChildren();
  startDemoFight();
  redraw = soloMenu;
  soloMenu();
}

function soloMenu() {
  const kind = myPick();
  const go = () => {
    snd.wake();
    const n = howMany();
    const rest = MODES[M.mode].kinds.filter(k => k !== kind);
    beginMatch([
      freshSeat(kind, { cpu: false, name: 'You' }),
      ...Array.from({ length: n - 1 }, () => freshSeat(rest.splice(Math.floor(rnd(rest.length)), 1)[0])),
    ]);
  };
  menu(() => [dock(
    picker(kind, k => { store.set('kind:' + M.mode, k); soloMenu(); }),
    el('div', { className: 'side' },
      arenaDial(true),
      countDial(howMany()),
      lengthDial(),
      el('div', { className: 'acts' }, btn('Back', titleMenu), btn('Fight', go, 'main'))
    )
  )]);
}

function quickShopMenu() {
  const mine = M.offers[me] || [];
  const all = MODES[M.mode].ups;
  const picked = M.picks[me];
  const w = M.last === me ? 'Round won!' : M.last < 0 ? 'Draw' : `Round to ${label(M.seats[M.last])}`;
  menu(() => [dock(
    el('h2', { textContent: `${w} (${M.seats[me].wins}/${M.need})` }),
    say1(picked ? 'Waiting for the others...' : 'Pick one upgrade for your bot.'),
    (() => {
      const d = el('div', { className: 'cards' }, ...mine.map(k => {
        const have = M.seats[me].ups[k];
        const e = el('button', {
          disabled: !!picked,
          onclick: () => {
            snd.tone(520, 1040, 0.25, 0.18, 'square');
            if (role === 'guest') send({ p: [M.round, k] });
            M.picks[me] = k;
            if (!role) nextRound();
            else quickShopMenu();
          },
        }, el('b', { textContent: all[k][0] }), el('span', { textContent: all[k][1] }), have ? el('span', { textContent: `Owned: ${have}` }) : null);
        e.setAttribute('aria-pressed', k === picked);
        return e;
      }));
      d.style.setProperty('--n', 3);
      return d;
    })(),
    el('div', { className: 'seats', id: 'took' }, ...scoutCards())
  )]);
}

function endMenu() {
  const s = M.seats[M.last] || M.seats[me];
  const isChamp = M.bg
    ? !M.bg.entrants[0].eliminated
    : M.ladder
    ? M.ladder.stage >= LADDER_STAGES.length
    : M.last === me;
  const again = () => M.bg ? bgDraftMenu() : M.ladder ? ladderPickMenu() : beginMatch(M.seats.map(q => ({ ...q, ups: {}, wins: 0 })));
  menu(() => {
    const c = portrait(s.kind, s.ups);
    big(c);
    return [dock(
      el('h2', { textContent: isChamp ? 'CHAMPION OF THE CLANKER DOME!' : (M.bg || M.ladder) ? 'ELIMINATED' : `${label(s)} wins the match` }),
      c,
      say1(M.bg
        ? (isChamp ? `Survived ${M.bg.heat} heats to win the 8-bot tournament (Seed ${M.bg.seed}).` : `Knocked out in Heat ${M.bg.heat} (Seed ${M.bg.seed}).`)
        : M.ladder
        ? (isChamp ? 'You conquered all 5 heats of the Clanker Dome ladder.' : `Reached ${LADDER_STAGES[M.ladder.stage].name}.`)
        : M.seats.map((q, i) => `${i === me ? 'You' : label(q)}: ${q.wins}`).join(' · ')
      ),
      role === 'guest' ? say1('Stay here while the host starts a rematch or returns to the lobby.') : '',
      el('div', { className: 'row' },
        role === 'guest' ? null : btn(M.bg ? 'New Battlegrounds' : M.ladder ? 'New Ladder Run' : 'Fight Again', again, 'main'),
        role === 'host' ? btn('Back to Lobby', toLobby) : null,
        role ? btn('Leave', leave) : btn('Title', () => { startDemoFight(); titleMenu(); })
      )
    )];
  });
}

// ---------- Multiplayer Lobby ----------
let net = null, room = null, hostId = '', seen = 0, out = {}, sentAt = 0, lostAt = 0, lobbyKey = '', gameCode = '', myKind = '', myName = store.get('name', '');
const cleanText = (v, n = 14) => String(v ?? '').replace(/[^\p{L}\p{N} _.!-]/gu, '').slice(0, n);
const others = () => (room ? room.peers().filter(p => !p.sameTab) : []);
const send = patch => { Object.assign(out, patch); room?.presence(patch); };

function nameInput() {
  const i = el('input', { type: 'text', id: 'name', maxLength: 14, placeholder: 'Your name', value: myName });
  i.setAttribute('aria-label', 'Your name');
  i.oninput = () => {
    myName = cleanText(i.value);
    store.set('name', myName);
    if (role === 'guest') send({ n: myName });
  };
  return i;
}

async function togetherMenu() {
  redraw = togetherMenu;
  M.phase = 'menu';
  if (!fight || !demo || demoMode !== M.mode) startDemoFight();
  if (!net) {
    menu(() => [dock(el('h2', { textContent: 'Connecting...' }), say1('Looking for local LAN server or Claude room...'), btn('Back', titleMenu))]);
    const n = await connectNet();
    if (redraw !== togetherMenu) return;
    net = n;
    if (!net) {
      menu(() => [dock(
        el('h2', { textContent: 'No multiplayer server found' }),
        say1('Run `node server.js` in the Bot Pit folder and open http://localhost:8791 so friends on your network can join.'),
        btn('Back', titleMenu)
      )]);
      return;
    }
  }
  lobbyKey = '';
  const list = el('div', { className: 'list', id: 'games' });
  const hint = say1(net.where === 'lan' ? 'Share the printed network address with friends on your LAN.' : 'Share this artifact page with friends to join.');
  menu(() => [dock(
    el('h2', { textContent: 'Multiplayer Lobby' }),
    nameInput(),
    list,
    hint,
    el('div', { className: 'acts' }, btn('Back', titleMenu), btn('Host a Lobby', hostGame, 'main'))
  )]);
}

function listOpenGames() {
  const boxEl = $('#games');
  if (!boxEl || !net) return;
  const open = net.lobby.peers().filter(p => !p.sameTab && p.presence?.game && /^[a-z0-9]{4,12}$/.test(p.presence.game.code));
  const key = JSON.stringify(open.map(p => p.presence.game));
  if (key === lobbyKey) return;
  lobbyKey = key;
  boxEl.replaceChildren(...(open.length ? open.map(p => {
    const g = p.presence.game;
    return el('div', {},
      el('span', { textContent: `${cleanText(g.name) || 'Host'} · ${MODES[g.mode]?.label || 'Career'} (${safeNum(g.n, 0, 9)}/${safeNum(g.of, 0, 9)})` }),
      btn('Join', () => joinGame(p.peer, g.code))
    );
  }) : [el('div', { textContent: 'No open lobbies yet. Host one to start!' })]));
}

async function hostGame() {
  const code = Math.random().toString(36).slice(2, 8).padEnd(6, 'x');
  try { room = await net.join('pit-' + code); } catch { return failedJoin(); }
  role = 'host'; me = 0; out = {}; eventNo = 0; myKind = myPick(); gameCode = code;
  toLobby();
}

function toLobby() {
  M = { phase: 'lobby', mode: M.mode, of: howMany(), seats: [], round: 0, ladder: null };
  $('#shout').replaceChildren();
  startDemoFight();
  lobbyMenu();
}

async function joinGame(peer, code) {
  try { room = await net.join('pit-' + code); } catch { return failedJoin(); }
  role = 'guest'; hostId = peer; seen = 0; out = {}; lostAt = 0;
  M = { phase: 'joining', mode: 'career', seats: [], round: 0, ladder: null };
  send({ n: myName, k: '', at: Date.now() });
  redraw = () => {};
  menu(() => [dock(el('h2', { textContent: 'Joining lobby...' }), btn('Leave', leave))]);
}

function failedJoin() {
  role = null; room = null;
  menu(() => [dock(el('h2', { textContent: 'Could not open lobby' }), btn('Back', togetherMenu))]);
}

function leave() {
  room?.leave();
  room = null;
  net?.lobby.presence({ game: null });
  role = null; me = 0;
  M = { phase: 'menu', mode: M.mode, seats: [], round: 0, ladder: null };
  startDemoFight();
  togetherMenu();
}

function fillSeats() {
  const ks = MODES[M.mode].kinds;
  const came = others().sort((a, b) => safeNum(a.presence?.at, 0, 1e15) - safeNum(b.presence?.at, 0, 1e15)).slice(0, M.of - 1);
  M.seats = [
    freshSeat(myKind, { cpu: false, name: cleanText(myName) || 'Host' }),
    ...came.map((p, i) => freshSeat(ks.includes(p.presence?.k) ? p.presence.k : ks[(i + 1) % ks.length], { cpu: false, name: cleanText(p.presence?.n) || `Player ${i + 2}`, peer: p.peer })),
  ];
  while (M.seats.length < M.of) M.seats.push(freshSeat(ks[M.seats.length % ks.length], { name: '' }));
}

function lobbyMenu() {
  redraw = lobbyMenu;
  if (role === 'host') {
    const ks = MODES[M.mode].kinds;
    M.of = Math.max(howMany(), Math.min(4, others().length + 1));
    if (!ks.includes(myKind)) myKind = myPick();
    if (demoMode !== M.mode) startDemoFight();
    fillSeats();
  }
  const mine = M.seats[me];
  if (!mine) return;
  const isHost = role === 'host';
  const choose = k => {
    if (!isHost) return send({ k });
    myKind = k; store.set('kind:' + M.mode, k); fillSeats(); lobbyMenu();
  };
  menu(() => [dock(
    el('div', { className: 'seats' }, ...M.seats.map((s, i) => tint(el('div', {},
      el('b', { textContent: s.cpu ? 'CPU Bot' : s.name + (i === me ? ' (you)' : '') }),
      el('span', { textContent: `${BOTS[s.kind].name} · ${BOTS[s.kind].role}` })
    ), s.kind))),
    picker(mine.kind, choose),
    el('div', { className: 'side' },
      isHost ? modeDial() : dial('Mode', [[0, MODES[M.mode].label]], 0),
      arenaDial(isHost),
      isHost ? countDial(M.of, others().length + 1) : null,
      isHost ? lengthDial() : null,
      isHost ? null : say1('Waiting for host to start...'),
      el('div', { className: 'acts' }, btn('Leave', leave), isHost ? btn('Start Match', () => { snd.wake(); beginMatch(M.seats); }, 'main') : null)
    )
  )]);
}

const sharedState = () => ({
  a: arena, f: M.phase, m: M.mode, r: M.round, l: M.last ?? -1, w: M.need,
  e: M.phase === 'shop' ? M.earn : 0,
  o: M.phase === 'shop' ? M.offers : 0,
  k: M.phase === 'shop' ? M.picks : 0,
  wo: wildState ? wildState.offers : 0,
  s: M.seats.map(s => [s.kind, s.ups, s.wins, s.cpu ? 1 : 0, s.name, s.peer || '']),
});

function hostTurn(now) {
  if (M.phase === 'lobby') {
    const snap = () => JSON.stringify(M.seats.map(s => [s.kind, s.name, s.cpu, s.peer]));
    const was = snap();
    fillSeats();
    if (snap() !== was) lobbyMenu();
  }
  const here = new Map(others().map(p => [p.peer, p.presence || {}]));
  M.seats.forEach((s, i) => {
    if (!s.peer || s.cpu) return;
    const p = here.get(s.peer);
    const b = fight.bots[i];
    if (!p) {
      s.gone ??= now;
      if (now - s.gone > 4000 && M.phase !== 'lobby') {
        s.cpu = true; s.name = '';
        if (b) b.cpu = true;
        if (M.picks && !M.picks[i]) M.picks[i] = pickOf(M.offers[i]);
      }
      return;
    }
    s.gone = null;

    // Live non-blocking wild card pick from guest
    if (wildState && !wildState.applied[i] && Array.isArray(p.w) && p.w[0] === M.round && wildState.offers[i]?.includes(p.w[1])) {
      wildState.picks[i] = p.w[1];
      wildState.applied[i] = true;
      fight.playWildCard(b, p.w[1]);
    }

    if (M.phase === 'shop' && M.mode === 'career') {
      if (Array.isArray(p.p) && p.p[0] === M.round && !M.picks[i]) {
        s.ups = sanitizeBuild(p.p[1], s.kind);
        M.picks[i] = 'ok';
      }
    } else if (M.phase === 'shop' && Array.isArray(p.p) && p.p[0] === M.round && M.offers[i]?.includes(p.p[1])) {
      M.picks[i] = p.p[1];
    }
  });

  if (M.phase === 'shop') {
    const k = M.picks.join();
    if (k !== M.tookKey) { M.tookKey = k; showTook(); }
    if (M.picks.every(Boolean)) M.allT ??= now;
    const timeout = M.mode === 'career' ? 120000 : 25000;
    const grace = M.mode === 'career' ? 1200 : 2000;
    if (now - M.allT > grace || now - M.shopT > timeout) nextRound();
  }

  if (now - sentAt < 45) return;
  sentAt = now;
  events = events.filter(ev => now - ev[0] < 900);
  const evList = [];
  let bytes = 0;
  for (let i = events.length - 1; i >= 0; i--) {
    const sz = JSON.stringify(events[i][1]).length;
    if ((bytes += sz) > 1700) break;
    evList.unshift(events[i][1]);
  }
  room.presence({ g: sharedState(), s: demo ? null : packFight(fight), e: evList });

  const humans = M.seats.filter(s => !s.cpu).length;
  if (M.phase === 'lobby') {
    net.lobby.presence({ game: humans < M.of ? { code: gameCode, name: cleanText(myName) || 'Host', mode: M.mode, n: humans, of: M.of } : null });
  } else if (M.listed !== false) {
    M.listed = false;
    net.lobby.presence({ game: null });
  }
}

function readShared(g) {
  if (!g || !MODES[g.m] || !Array.isArray(g.s)) return null;
  const m = MODES[g.m];
  const cleanUps = u => Object.fromEntries(Object.keys(m.ups).filter(k => safeNum(u?.[k]) > 0).map(k => [k, safeNum(u[k], 0, 9)]));
  const seats = g.s.slice(0, 4).map(([k, u, w, c, n, p]) => freshSeat(m.kinds.includes(k) ? k : m.kinds[0], { ups: cleanUps(u), wins: safeNum(w, 0, 5), cpu: !!c, name: cleanText(n), peer: String(p) }));
  return {
    arena: ARENAS[g.a]?.modes.includes(g.m) ? g.a : 'pit',
    phase: g.f, mode: g.m, round: safeNum(g.r), need: safeNum(g.w, 2, 4) || 3,
    earn: Array.isArray(g.e) ? g.e.map(v => safeNum(v, 0, 40)) : [],
    last: safeNum(g.l), seats,
    got: Array.isArray(g.k) ? g.k.slice(0, 4).map(k => (Object.hasOwn(m.ups, k) ? k : null)) : [],
    offers: Array.isArray(g.o) ? g.o.slice(0, 4).map(o => (Array.isArray(o) ? o.filter(k => m.ups[k]) : [])) : [],
    wo: Array.isArray(g.wo) ? g.wo : null,
  };
}

function guestTurn(now, real) {
  const h = room.peers().find(p => p.peer === hostId);
  const p = h?.presence;
  if (!p?.g) {
    lostAt ||= now;
    if (now - lostAt > 6000) {
      leave();
      menu(() => [dock(el('h2', { textContent: 'The host left' }), btn('Back', togetherMenu))]);
    }
    return;
  }
  lostAt = 0;
  const g = readShared(p.g);
  if (!g) return;
  const myPeer = room.peers().find(q => q.sameTab)?.peer;
  const seat = g.seats.findIndex(s => s.peer === myPeer);
  const key = JSON.stringify([g.arena, g.mode, g.phase === 'intro' ? 'fight' : g.phase, g.round, g.phase === 'lobby' ? g.seats : 0, seat]);

  if (seat < 0) {
    if (M.phase !== 'full') {
      M.phase = 'full'; M.key = '';
      menu(() => [dock(el('h2', { textContent: 'Lobby full' }), say1('Waiting for a seat to open.'), btn('Leave', leave))]);
    }
    return;
  }

  if (key !== M.key) {
    const picks = g.offers.map(() => null);
    M = { ...g, key, picks, ladder: null };
    me = seat; arena = g.arena;
    if (g.phase === 'lobby') {
      if (!demo || stage !== arena || fight.bots.length !== g.seats.length || demoMode !== g.mode) startDemoFight();
      lobbyMenu();
    } else if (g.phase === 'shop') {
      g.mode === 'career' ? openShop(true) : quickShopMenu();
    } else if (g.phase === 'over') {
      if (g.last === me) snd.crowd(1.6);
      endMenu();
    } else {
      startRound();
    }
  }

  // Non-blocking wild card sync for guests
  if (g.wo && !wildState && M.phase === 'fight') {
    wildState = { offers: g.wo, picks: g.seats.map(() => null), applied: g.seats.map(() => false), endsAt: now + 9000 };
    renderWildBar();
  } else if (!g.wo && wildState) {
    wildState = null;
    $('#wildbar').hidden = true;
  }

  if (g.phase === 'shop') {
    const k = g.got.join();
    if (g.mode === 'career') g.seats.forEach((s, i) => { if (i !== me && M.seats[i]) M.seats[i].ups = s.ups; });
    if (k !== M.tookKey) {
      M.tookKey = k;
      M.picks = M.picks.map((q, i) => (i === me ? q : g.got[i] || null));
      showTook();
    }
  }

  if (g.phase === 'intro' || g.phase === 'fight') M.phase = g.phase;
  if (demo || !p.s || p.s.b?.length !== fight.bots.length) return;
  unpackFight(fight, p.s, real);
  if (Array.isArray(p.e)) {
    for (const q of p.e) {
      if (!Array.isArray(q) || !(q[0] > seen) || !HAPPENS[q[1]] || !q[2]) continue;
      seen = q[0];
      const d = unpackEvent(fight, q[2]);
      if (d) happen(q[1], d);
    }
  }
}

// ---------- Frame Update & HUD ----------
let hudKey = '';
function updateHud() {
  if (demo) return;
  const key = JSON.stringify([fight.bots.map(o => [Math.round(o.hp), o.item, o.fired, o.out, o.card, o.burn > 0]), Math.floor(fight.t), fight.pitsOpen, M.phase, M.round]);
  if (key === hudKey) return;
  hudKey = key;

  [...$('#hud').children].forEach((d, i) => {
    const o = fight.bots[i];
    if (!o) return;
    d.classList.toggle('out', o.out);
    const lateBar = d.querySelector('.bar i.late');
    const hpBar = d.querySelector('.bar i.hp');
    const pct = `scaleX(${o.out ? 0 : Math.min(1, o.left)})`;
    if (lateBar) {
      lateBar.style.background = o.lastBy?.c || '#ebede9';
      lateBar.style.transform = pct;
    }
    if (hpBar) hpBar.style.transform = pct;
    d.lastChild.textContent = o.out
      ? 'Out'
      : [o.card, o.item && ITEMS[o.item], o.burn > 0 && 'On fire', o.fired && 'Angry'].filter(Boolean).join(' · ');
  });

  const clk = $('#clock');
  if (fight.event === 'house' && !fight.houseSpawned) {
    const rem = Math.max(0, Math.ceil(30 - fight.t));
    clk.textContent = `HOUSE ROBOT IN ${rem}s`;
    clk.className = rem <= 5 ? 'warn' : '';
  } else if (fight.event === 'house' && fight.house) {
    clk.textContent = `${fight.house.name} ACTIVE!`;
    clk.className = 'danger';
  } else if (fight.event === 'walls' && !fight.wallsClosing) {
    const rem = Math.max(0, Math.ceil(30 - fight.t));
    clk.textContent = `WALLS CLOSE IN ${rem}s`;
    clk.className = rem <= 5 ? 'warn' : '';
  } else if (fight.wallsClosing) {
    clk.textContent = 'WALLS CLOSING!';
    clk.className = 'danger';
  } else if (!OPT.holes || !fight.arena.holes.length) {
    clk.textContent = `${Math.floor(fight.t)}s`;
    clk.className = '';
  } else if (!fight.pitsOpen) {
    const rem = Math.max(0, Math.ceil(fight.pitOpenAt - fight.t));
    clk.textContent = `PIT RELEASE IN ${rem}s`;
    clk.className = rem <= 4 ? 'warn' : '';
  } else if (!fight.late && OPT.grow) {
    const rem = Math.max(0, Math.ceil(fight.lateAt - fight.t));
    clk.textContent = `PITS OPEN · ${rem}s`;
    clk.className = '';
  } else {
    clk.textContent = 'SUDDEN DEATH !!';
    clk.className = 'danger';
  }
  updateChantBar();
}

function tick(real) {
  if (paused && !role) { snd.bed(0); return; }
  air += real;
  const now = performance.now();
  let dt = real;
  if (stop > 0) { stop -= real; dt = 0; }
  else {
    slowT -= real;
    if (slowT <= 0) slow += (1 - slow) * Math.min(1, real * 7);
    dt *= slow;
  }

  if (role === 'guest') {
    try { guestTurn(now, real); } catch (e) { console.warn('bad message', e); }
  }

  const quiet = demo || M.phase !== 'fight';
  const motor = quiet ? 0 : fight.bots.reduce((s, b) => s + (b.out ? 0 : Math.hypot(b.vx, b.vy) + Math.abs(b.w) * 4 + (b.kind === 'spin' ? b.rpm * 90 : 0)), 0) / fight.bots.length / 100;
  snd.bed(motor, real, quiet);

  // Sync built-in studio music mood with current game state
  const inDanger = !demo && M.phase === 'fight' && fight && (fight.house || fight.wallsClosing || fight.late || (fight.pitsOpen && fight.t > fight.pitOpenAt));
  snd.setMusic(
    M.phase === 'shop' ? 'shop'
      : (!demo && (M.phase === 'fight' || M.phase === 'intro')) ? (inDanger ? 'danger' : 'fight')
      : 'menu'
  );

  if (role !== 'guest' || demo) {
    if (M.phase === 'intro') {
      const w = wait;
      wait -= real;
      if (w > 1.9 && wait <= 1.9) { shout('2', 0.65); snd.tone(392, 392, 0.22, 0.14, 'triangle'); }
      else if (w > 1.2 && wait <= 1.2) { shout('1', 0.65); snd.tone(440, 440, 0.24, 0.14, 'triangle'); }
      else if (w > 0.5 && wait <= 0.5) {
        shout(M.mode === 'tops' ? 'SPIN!' : 'CLANK!', 0.75);
        snd.clang(1.0);
        snd.thud(0.95);
        snd.crowd(1);
      }
      if (wait <= 0) M.phase = 'fight';
    } else if (dt) {
      const simDt = dt * (demo ? 1 : simSpeed);
      const steps = Math.ceil(simDt * 120);
      for (let i = 0; i < steps && !fight.wildNow; i++) fight.step(simDt / steps);
      if (fight.wildNow) demo ? fight.playAllWildCards() : triggerWildBar();
    }
    if (fight.done) {
      if ((after += real) > 2.6 && (demo || M.phase === 'fight')) {
        demo ? startDemoFight() : roundOver();
      }
    } else {
      after = 0;
    }
  } else {
    after = fight.done ? after + real : 0;
  }

  if (wildState) tickWildBar(now);
  if (M.phase === 'shop' && shopEndsAt > 0 && !M.picks?.[me]) {
    const tEl = $('#shopTimer');
    const rem = Math.max(0, Math.ceil((shopEndsAt - now) / 1000));
    if (tEl) {
      tEl.textContent = `⏱ ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
      tEl.classList.toggle('warn', rem <= 15);
    }
    if (rem <= 0 && !role) {
      shopEndsAt = 0;
      readyShop();
    }
  }
  if (role === 'host') { try { hostTurn(now); } catch (e) { console.warn('host sync error', e); } }
  if ($('#games')) listOpenGames();

  if (dt) moveBits(dt * (demo ? 1 : simSpeed));
  else for (const w of waves) w[2] += real * 0.4;

  shake = Math.max(0, shake - real * 2.1);
  punch *= Math.exp(-7 * real);
  flash *= Math.exp(-6 * real);
  split = Math.max(0, split - real * 14);
  crowdFlash += ((fight.done ? 0.7 : 0) - crowdFlash) * Math.min(1, real * 3);

  drawAll(dt);

  const c = screen.cam;
  const f = focus && after < 2.3 ? focus : null;
  const n = fight.bots.length;
  const mobileZoom = !demo && window.innerWidth < 760 ? 1.24 : 1;
  const mid = f
    ? [sx(f.x), sy(f.y) - 6, 1.75]
    : [CX + (fight.bots.reduce((s, b) => s + b.x, 0) / n) * 0.14, CY + 2 + (fight.bots.reduce((s, b) => s + b.y, 0) / n) * 0.1, mobileZoom];
  if (demo && !f) mid[1] += M.phase === 'menu' && $('#menu h1') ? 0 : 34;
  c.forEach((v, i) => (c[i] += (mid[i] - v) * Math.min(1, real * (f ? 6 : 4))));

  const q = calm ? 0 : shake * shake * 3.5;
  const spots = Array.from({ length: 4 }, (_, i) => {
    const o = fight.bots[i];
    return o && !o.fall?.gone ? [sx(o.x), sy(o.y), 50, 0.95] : [0, 0, 1, 0];
  });

  screen.draw({
    lens: [c[0] + Math.round(rnd(-q, q)), c[1] + Math.round(rnd(-q, q)), c[2] * (1 + (calm ? 0 : punch))],
    air, kick: calm ? 0 : split, flash, dim: demo ? 0.78 : 1,
    hole: Array.from({ length: 4 }, (_, i) => {
      const h = fight.arena.holes[i];
      if (!h || !OPT.holes || !fight.pitsOpen) return [0, 0, 0, 0];
      return [sx(h[0]), sy(h[1]), fight.r, fight.late ? 0.35 + 0.3 * Math.sin(air * 9) : 0];
    }),
    wave: Array.from({ length: 6 }, (_, i) => waves[i] || [0, 0, 0, 0]),
    spot: [...spots, [CX + Math.sin(air * 0.7) * 190, CY + Math.cos(air * 0.9) * 90, 58, 0.7], [CX - Math.sin(air * 0.6 + 1) * 190, CY + Math.sin(air * 0.8) * 90, 58, 0.6]],
  });

  for (const s of spinners) {
    paintBot(s.g, s.vox, { yaw: air * 1.1, tum: 0, kind: s.kind, spin: air * 9, arm: Math.max(0, Math.sin(air * 2.4)) ** 6 });
  }
  updateHud();
}

// ---------- Debug Panel ----------
const SWITCHES = {
  aiDebug: 'Utility AI live overlay',
  crates: 'Scrap / item crates',
  saws: 'Floor saws',
  holes: 'Arena pits',
  grow: 'Sudden death pit widening',
  comeback: 'Losing bot comeback buff',
  freeze: 'Hit-stop and slow motion',
  shake: 'Screen shake',
  numbers: 'Damage numbers',
};

function debugPanel() {
  const keep = () => store.set('debug', OPT);
  const slider = (k, name, min, max) => {
    const v = el('span', { textContent: `${OPT[k]}x` });
    const i = el('input', { type: 'range', min, max, step: 0.1, value: OPT[k], oninput: () => { OPT[k] = +i.value; v.textContent = `${OPT[k]}x`; keep(); } });
    return el('label', {}, name, i, v);
  };
  $('#debug').replaceChildren(
    el('h2', { textContent: 'Debug' }),
    ...Object.entries(SWITCHES).map(([k, name]) => {
      const i = el('input', { type: 'checkbox', checked: OPT[k], onchange: () => { OPT[k] = i.checked; if (fight && !OPT.crates) fight.crates = []; keep(); } });
      return el('label', {}, i, name);
    }),
    slider('speed', 'Base sim speed', 0.4, 2),
    slider('damage', 'Damage scale', 0.2, 2.5),
    el('div', { className: 'row' },
      btn('Open pits now', () => { if (fight && !fight.pitsOpen) { fight.pitsOpen = true; say('pits', {}); } }),
      btn('Win round', () => { if (!demo && role !== 'guest' && fight) fight.bots.forEach((b, i) => { if (i !== me) { b.hooks = 0; fight.knockout(b, b.isTop ? 'topple' : 'wreck'); } }); }),
      btn('Reset', () => { Object.assign(OPT, DEFAULT_OPTIONS); keep(); debugPanel(); })
    )
  );
}

// ---------- Audio Mixer Popover ----------
function renderAudioPop() {
  const save = () => {
    store.set('audio', AUDIO);
    snd.setVolumes(AUDIO.music, AUDIO.sfx);
    snd.setMuted(AUDIO.muted);
    $('#audioOpen').textContent = AUDIO.muted ? 'Audio (off)' : 'Audio';
  };
  const mkRow = (lbl, key) => {
    const val = el('span', { className: 'volv', textContent: `${Math.round(AUDIO[key] * 100)}%` });
    const inp = el('input', {
      type: 'range', min: 0, max: 1, step: 0.05, value: AUDIO[key],
      oninput: () => {
        AUDIO[key] = +inp.value;
        AUDIO.muted = false;
        val.textContent = `${Math.round(AUDIO[key] * 100)}%`;
        snd.wake();
        save();
      },
    });
    return el('label', {}, el('span', { textContent: lbl }), inp, val);
  };
  $('#audioPop').replaceChildren(
    el('h3', { textContent: 'Audio' }),
    mkRow('SFX/UI', 'sfx'),
    el('div', { className: 'row' },
      btn(AUDIO.muted ? 'Unmute' : 'Mute', () => { AUDIO.muted = !AUDIO.muted; save(); renderAudioPop(); }),
      btn('Close', () => { $('#audioPop').hidden = true; })
    )
  );
}

// Wake Web Audio & play subtle UI relay click on any button press
window.addEventListener('pointerdown', e => {
  snd.wake();
  const b = e.target?.closest?.('button');
  if (b && !b.disabled) snd.ui('click');
}, { capture: true });

// ---------- Controls ----------
$('#speedBtn').onclick = e => { setFightSpeed(simSpeed === 1 ? 2 : 1); e.currentTarget.blur(); };
$('#debugOpen').onclick = e => { $('#audioPop').hidden = true; $('#debug').hidden = !$('#debug').hidden; if (!$('#debug').hidden) debugPanel(); e.currentTarget.blur(); };
$('#pause').onclick = e => { paused ? unpause() : pauseMenu(); e.currentTarget.blur(); };
$('#audioOpen').onclick = e => {
  $('#debug').hidden = true;
  const pop = $('#audioPop');
  pop.hidden = !pop.hidden;
  if (!pop.hidden) renderAudioPop();
  e.currentTarget.blur();
};
$('#audioOpen').textContent = AUDIO.muted ? 'Audio (off)' : 'Audio';

onkeydown = e => {
  if (e.target.type === 'text') return;
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) paused ? unpause() : pauseMenu(); return; }
  if (paused) return;
  if (e.code === 'Backquote') { $('#debugOpen').click(); return; }
  if (e.code === 'Space' && $('#menu').hidden && !demo && role !== 'guest') {
    e.preventDefault();
    if (!e.repeat) setFightSpeed(simSpeed === 1 ? 2 : 1);
    return;
  }
  const n = +e.key;
  if (n >= 1 && n <= 3 && !$('#wildbar').hidden && wildState) {
    const k = wildState.offers[me]?.[n - 1];
    if (k && k !== 'none') chooseWildCard(k);
    return;
  }
  if (n && !$('#menu').hidden) {
    document.querySelectorAll('#menu .cards button, #menu .faces button')[n - 1]?.click();
  }
};

// Boot (auto-resume active Battlegrounds run if the page refreshed mid-tournament)
const bootBg = loadBgRun();
if (bootBg) {
  M.mode = 'career';
  startDemoFight();
  setupBgHeat(bootBg, bootBg.offers);
} else {
  titleMenu();
}
let last = performance.now();
let drawn = last;
const stepFrame = now => {
  const d = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  tick(d);
};
const loop = now => {
  drawn = now;
  stepFrame(now);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
setInterval(() => {
  const now = performance.now();
  if ((role || $('#games')) && now - drawn > 200) stepFrame(now);
}, 50);

// Register network-first Service Worker for Android/iOS PWA installability
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Android swipe-back / browser Back button navigates cleanly inside the app instead of leaving the page
window.addEventListener('popstate', () => {
  if (!$('#debug').hidden) { $('#debug').hidden = true; history.pushState({ sub: true }, ''); return; }
  if (!$('#audioPop').hidden) { $('#audioPop').hidden = true; history.pushState({ sub: true }, ''); return; }
  if (paused) { unpause(); history.pushState({ sub: true }, ''); return; }
  if (!demo && (M.phase === 'fight' || M.phase === 'intro')) {
    pauseMenu();
    history.pushState({ sub: true }, '');
    return;
  }
  const onTitle = !!$('#menu .hero-top');
  if (!onTitle) {
    snd.ui('back');
    if (role) leave();
    else { startDemoFight(false); titleMenu(); }
  }
});

// Live version check: if GitHub Pages publishes a newer version.json, surface a 1-tap Update button
function checkAppUpdate() {
  if (!window.CLANKER_VERSION) return;
  fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d?.v || d.v === window.CLANKER_VERSION || $('#updateBtn')) return;
      const b = btn(`Update ${d.v}`, () => {
        const u = new URL(location.href);
        u.searchParams.set('v', d.v);
        location.replace(u.toString());
      }, 'main');
      b.id = 'updateBtn';
      $('#corner').prepend(b);
    })
    .catch(() => {});
}
checkAppUpdate();
setInterval(checkAppUpdate, 30000);

window.botpit = { tick, get fight() { return fight; }, get match() { return M; }, OPT };
}
