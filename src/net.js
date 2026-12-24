// Simple zero-dependency networking for multiplayer lobbies.
// Works both over LAN (server.js SSE + POST) and inside a Claude artifact room (window.claude.use('room')).
// Host runs the simulation and broadcasts compact snapshots + events; guests send lobby/shop/wild-card choices.

class LanRoom {
  constructor(lan, name) {
    this.lan = lan;
    this.name = name;
    this.mine = {};
    this.all = new Map();
    this.busy = false;
    this.dirty = false;
    this.gone = false;
  }

  presence(patch) {
    for (const k in patch) {
      if (patch[k] === null) delete this.mine[k];
      else this.mine[k] = patch[k];
    }
    this.dirty = true;
    this.flush();
    return Promise.resolve();
  }

  async flush() {
    if (this.busy) return;
    this.busy = true;
    while (this.dirty && !this.gone) {
      this.dirty = false;
      try {
        await fetch('bus', {
          method: 'POST',
          body: JSON.stringify({ id: this.lan.id, room: this.name, p: this.mine }),
        });
      } catch {
        await new Promise(r => setTimeout(r, 300));
      }
      await new Promise(r => setTimeout(r, 25));
    }
    this.busy = false;
  }

  peers() {
    return [...this.all].map(([peer, presence]) => ({
      peer,
      presence,
      sameTab: peer === this.lan.id,
    }));
  }

  leave() {
    this.gone = true;
    this.lan.rooms.delete(this.name);
    return fetch('bus', {
      method: 'POST',
      body: JSON.stringify({ id: this.lan.id, room: this.name, p: null }),
    }).catch(() => {});
  }
}

class LanClient {
  constructor() {
    this.id = Math.random().toString(36).slice(2, 12);
    this.rooms = new Map();
    this.lobby = this.open('lobby');
    this.src = new EventSource('bus?id=' + this.id);
    this.src.onmessage = e => {
      const { id, room, p } = JSON.parse(e.data);
      const targets = room ? [this.rooms.get(room)] : [...this.rooms.values()];
      for (const r of targets) {
        if (!r) continue;
        if (p) r.all.set(id, p);
        else r.all.delete(id);
      }
    };
    this.src.onopen = () => {
      for (const r of this.rooms.values()) r.presence({});
    };
  }

  open(name) {
    const r = new LanRoom(this, name);
    this.rooms.set(name, r);
    return r;
  }

  async join(name) {
    const r = this.open(name);
    const existing = await (await fetch('bus?room=' + encodeURIComponent(name))).json();
    for (const [id, p] of existing) {
      if (!r.all.has(id)) r.all.set(id, p);
    }
    await r.presence({});
    return r;
  }
}

async function connectNet() {
  try {
    const r = await fetch('bus?hello');
    if (r.ok && (await r.text()) === 'botpit') {
      const lan = new LanClient();
      return { lobby: lan.lobby, join: n => lan.join(n), where: 'lan' };
    }
  } catch {}

  if (!window.claude?.use) return null;
  const room = await Promise.race([
    window.claude.use('room'),
    new Promise(r => setTimeout(() => r(null), 90000)),
  ]);
  if (!room) return null;
  return { lobby: room, join: n => room.join(n), where: 'claude' };
}

// Compact state serialization
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const safeNum = (v, lo = -1e4, hi = 1e4) => (Number.isFinite(v) ? clamp(v, lo, hi) : 0);

function packFight(f) {
  return {
    t: r2(f.t),
    r: r1(f.r),
    L: +f.late,
    w: f.done ? (f.done.winner ? f.done.winner.seat : -1) : null,
    b: f.bots.map(b => [
      r1(b.x), r1(b.y), r1(b.z), r2(wrap(b.yaw)), r2(b.tum), r1(b.w), r1(b.hp),
      r2(b.arm), r2(b.isTop ? b.charges : b.rpm), r1(Math.max(0, b.cd)),
      b.item ? ITEM_KEYS.indexOf(b.item) : -1,
      b.fall ? f.arena.holes.indexOf(b.fall.h) : -1,
      (b.dead ? 1 : 0) |
        (b.fall?.gone ? 2 : 0) |
        (b.stun > 0 ? 4 : 0) |
        (b.over > 0 ? 8 : 0) |
        (b.pierced > 0 ? 16 : 0) |
        (b.shield > 0 ? 32 : 0) |
        (b.boost > 0 ? 64 : 0) |
        (b.fired ? 128 : 0) |
        (b.wind > 0 ? 256 : 0) |
        (b.heldBy ? 512 : 0) |
        (b.dash > 0 ? 1024 : 0) |
        (b.safe > 0 ? 2048 : 0) |
        (b.burn > 0 ? 4096 : 0),
      r1(b.vx), r1(b.vy),
    ]),
    c: f.crates.map(c => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.z), +!!c.gold]),
    m: f.things.map(m => [m.k === 'oil' ? 1 : 0, Math.round(m.x), Math.round(m.y), r1(m.t)]),
    p: f.shots.slice(0, 12).map(s => [Math.round(s.x), Math.round(s.y), Math.round(s.vx), Math.round(s.vy)]),
  };
}

function unpackFight(f, s, dt) {
  if (!s || !Array.isArray(s.b)) return;
  const k = Math.min(1, dt * 20);
  f.t += (safeNum(s.t) - f.t) * (Math.abs(s.t - f.t) > 0.5 ? 1 : k);
  f.r = safeNum(s.r, 0, 200);
  f.late = !!s.L;
  f.done = s.w === null || s.w === undefined ? null : { winner: f.bots[s.w] || null };

  f.bots.forEach((b, i) => {
    const q = s.b[i];
    if (!Array.isArray(q)) return;
    const [x, y, z, yaw, tum, w, hp, arm, aux, cd, item, hole, flags, vx, vy] = q.map(v => safeNum(v));
    const jump = Math.hypot(x - b.x, y - b.y) > 90 ? 1 : k;

    b.x += (x - b.x) * jump;
    b.y += (y - b.y) * jump;
    b.z += (z - b.z) * jump;
    b.vx = vx;
    b.vy = vy;
    b.w = w;
    b.hp = hp;
    b.arm += (arm - b.arm) * Math.min(1, dt * 30);
    b.cd = cd;

    if (b.isTop) {
      b.charges = aux;
      b.yaw += w * dt;
      b.prec += dt * 6 * b.way;
      b.lean += ((flags & 1 ? 0.62 : 0.05 + 0.4 * (1 - b.left) ** 2) - b.lean) * Math.min(1, dt * 5);
    } else {
      b.rpm = aux;
      b.yaw += wrap(yaw - b.yaw) * jump;
    }

    b.tum += (Math.abs(tum - b.tum) > 2.5 ? 1 : k) * (tum - b.tum);
    b.item = ITEM_KEYS[item] || null;
    b.dead = !!(flags & 1);
    b.fall = f.arena.holes[hole] ? { h: f.arena.holes[hole], gone: !!(flags & 2) } : null;
    for (const [name, bit] of [
      ['stun', 4], ['over', 8], ['pierced', 16], ['shield', 32],
      ['boost', 64], ['wind', 256], ['dash', 1024], ['safe', 2048], ['burn', 4096],
    ]) {
      b[name] = flags & bit ? 0.2 : 0;
    }
    b.fired = !!(flags & 128);
    b.heldBy = flags & 512 ? b : null;
    b.white = Math.max(0, b.white - dt);
  });

  f.crates = (s.c || []).slice(0, 8).map(([id, x, y, z, gold]) => ({
    id, x: safeNum(x), y: safeNum(y), z: safeNum(z), gold: !!gold,
  }));
  f.things = (s.m || []).slice(0, 24).map(([o, x, y, t]) => ({
    k: o ? 'oil' : 'mine', x: safeNum(x), y: safeNum(y), t: safeNum(t),
  }));
  f.shots = (s.p || []).slice(0, 12).map(([x, y, vx, vy]) => ({
    x: safeNum(x), y: safeNum(y), vx: safeNum(vx), vy: safeNum(vy),
  }));
}

function packEvent(seqNo, kind, data) {
  const o = {};
  for (const k in data) {
    const v = data[k];
    o[k] = k === 'b' || k === 'e' ? v.seat : typeof v === 'number' ? r2(v) : v;
  }
  return [seqNo, kind, o];
}

function unpackEvent(f, data) {
  const o = {};
  for (const k in data) {
    o[k] = k === 'b' || k === 'e' ? f.bots[data[k]] : typeof data[k] === 'number' ? safeNum(data[k]) : data[k];
  }
  if (('b' in data && !o.b) || ('e' in data && !o.e)) return null;
  return o;
}
