// Unified headless simulation for Robot Wars (Career + Quick Bots) and Spinning Tops.
// Zero DOM or rendering dependencies; emits semantic events through say(kind, data).
// Depends on data.js and career.js.

class Bot {
  constructor(kind, ups = {}, seat = 0, total = 2, arena = ARENAS.pit, isCareer = false) {
    this.kind = kind;
    this.ups = { ...ups };
    this.seat = seat;
    this.isCareer = isCareer;
    this.isTop = false;

    const q = BOT_STATS[kind] || BOT_STATS.flip;
    const n = k => this.ups[k] || 0;
    const angle = Math.PI + (seat / total) * TAU;

    if (isCareer) {
      this.max = q.hp + 28 * n('plate') + (n('plate') ? 6 : 0) - (n('light') ? 12 : 0);
      this.mass = q.mass + 0.18 * n('plate') + 0.28 * n('tracks');
      this.top = q.top * (1 + 0.12 * n('motor') + 0.15 * n('light') - (n('tracks') ? 0.06 : 0));
      this.turn = q.turn * (1 + 0.2 * n('tyres') + 0.14 * n('light'));
      this.grip = 1 + 0.45 * n('tyres') + (hasCombo(this.ups, 'juggernaut') ? 0.35 : 0);
      this.hooks = n('winch') ? 1 : 0;
      this.cdMax = q.cd * (0.8 ** (n('tank') + n('steam') + n('sawrev') + n('piston')));
      this.spinUp = 2.4 * (1 + (n('tooth') ? 0.12 : 0));
      this.power = 1 + 0.22 * n('tooth') + 0.10 * n('pike') + 0.2 * n('diamond') + 0.22 * n('tip');
      this.reach = q.reach + 5 * n('arms') + 6 * n('stroke');
      this.wide = q.wide + 4 * n('arms') + 2 * n('stroke');
      this.nostick = n('pike') > 0;
      this.dmg = q.dmg * (kind === 'grab' ? 1 + 0.42 * n('crush') : kind === 'ram' ? 1 + 0.28 * n('teeth') : 1);
      this.ram = 1 + 0.45 * n('motor') + 0.18 * n('teeth');
      this.holdFor = 1.5;
      if (n('light')) this.boost = 1.6; // Nitro Frame opening surge!
    } else {
      this.max = q.hp + 22 * n('plate');
      this.mass = q.mass + 0.18 * n('plate');
      this.top = q.top * (1 + 0.15 * n('motor'));
      this.turn = q.turn * (1 + 0.2 * n('tyres'));
      this.grip = 1 + 0.35 * n('tyres');
      this.hooks = n('hook');
      this.cdMax = q.cd * (0.8 ** n('reload'));
      this.spinUp = 2.4 * (0.8 ** n('reload'));
      this.power = 1 + 0.2 * (n('spring') + n('blade') + n('head') + n('plough'));
      this.reach = q.reach;
      this.wide = q.wide;
      this.nostick = false;
      this.dmg = q.dmg;
      this.ram = 1 + 0.5 * n('spikes');
      this.holdFor = 1.5 * (1 + 0.4 * n('bite'));
    }

    this.hp = this.max;
    this.frontArmor = q.frontArmor || 0;

    // Position & motion
    this.x = Math.cos(angle) * arena.ax * 0.5;
    this.y = Math.sin(angle) * arena.ay * 0.55;
    this.yaw = angle + Math.PI;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.w = 0;
    this.tum = 0;
    this.vt = 0;

    // Combat timers & status
    this.stun = 0;
    this.over = 0;
    this.arm = 0;
    this.pierced = 0;
    this.white = 0;
    this.sawed = 0;
    this.safe = 0;
    this.wind = 0;
    this.boost = 0;
    this.shield = 0;
    this.slick = 0;
    this.itemT = 0;
    this.rpm = kind === 'flip' ? 1 : 0;
    this.still = 0;
    this.jump = 0;
    this.cd = 1.0;
    this.empty = false;

    // AI & state
    this.plan = 'line';
    this.planT = rnd(0.4, 1.1);
    this.way = seat % 2 ? -1 : 1;
    this.keep = rnd(0.85, 1.18);
    this.item = null;
    this.hold = null;
    this.heldBy = null;
    this.fall = null;
    this.mark = null;
    this.markT = 0;
    this.dead = false;
    this.fired = false;
    this.flung = false;
    this.dropped = false;
    this.cpu = true;

    // Career-specific runtime state & Utility AI + Bandit learning
    this.brain = isCareer ? (Object.keys(this.ups).find(k => PARTS[k]?.slot === 'brain') || '') : '';
    this.wild = null;
    this.bounty = false;
    this.dealt = 0;
    this.taken = 0;
    this.scrapPicked = 0;
    this.burn = 0;
    this.burnT = 0;
    this.calm = 0;
    this.limp = 0;
    this.lastBy = null;
    this.bloodlust = 0;
    this.hitStreak = 0;
    this.hitStreakT = 0;
    this.slipDebuff = 0;
    this.broken = [];
    this.shedAt = isCareer ? [0.62, 0.32] : [];
    this.weights = defaultWeights();
    this.locked = {};
    this.ai = {
      tactic: 'brawl',
      scores: { brawl: 0.5, flank: 0.4, pitPush: 0.3, kite: 0.2, bail: 0.1, opportunist: 0.2 },
      timer: rnd(0.3, 0.8),
      winDealt: 0,
      winTaken: 0,
    };
    this.timers = {
      nail: rnd(1.8, 3.2),
      pull: rnd(4, 7),
      layer: rnd(4, 7),
      horn: rnd(4, 7),
      jets: 0.8,
      pulse: 0,
      react: 0,
      spaced: 0,
      flame: 0,
      turbo: 0,
    };
  }

  get left() {
    return this.hp / this.max;
  }

  // Lower health = flies further on impacts (smash-style knockback scaling)
  get weak() {
    return 0.55 + (this.isTop ? 1.2 : 0.95) * (1 - this.left);
  }

  get dir() {
    return [Math.cos(this.yaw), Math.sin(this.yaw)];
  }

  get out() {
    return this.dead || !!this.fall;
  }

  get ready() {
    if (this.kind === 'spin') return this.rpm > 0.62;
    if (this.kind === 'flip') return !this.empty && this.cd <= 0.25;
    return this.cd <= 0.25;
  }

  combo(id) {
    return this.isCareer && hasCombo(this.ups, id);
  }

  lv(key) {
    if (!this.isCareer) return 0;
    return this.broken.includes(key) ? 0 : (this.ups[key] || 0);
  }

  get gadgets() {
    if (!this.isCareer) return [];
    return Object.keys(this.ups).filter(k => PARTS[k]?.slot === 'gadget' && !this.broken.includes(k));
  }
}

class Top extends Bot {
  constructor(kind, ups = {}, seat = 0, total = 2, arena = ARENAS.bowl) {
    super(kind, ups, seat, total, arena, false);
    this.isTop = true;
    const q = (this.kit = TOP_STATS[kind] || TOP_STATS.comet);
    const n = k => this.ups[k] || 0;
    const angle = Math.PI + (seat / total) * TAU + 0.4;
    const far = Math.min(arena.ax, arena.ay) * 0.5;

    this.max = this.hp = 105 + 25 * n('bearing');
    this.mass = q.mass * (1 + 0.3 * n('lead'));
    this.ram = q.ram * (1 + 0.2 * n('edge'));
    this.speed = q.speed;
    this.dashV = q.dash;
    if (kind === 'leech') this.way = -this.way;

    this.most = 2 + n('extra');
    this.charges = this.most;
    this.every = q.every * (0.7 ** n('quick'));
    this.dash = 0;
    this.pull = 0;
    this.think = rnd(1.0, 2.2);
    this.phase = rnd(TAU);
    this.lean = 0;
    this.prec = rnd(TAU);
    this.x = Math.cos(angle) * far;
    this.y = Math.sin(angle) * far;
  }
}

class Fight {
  constructor(bots, arena, opt = DEFAULT_OPTIONS, say = () => {}, isCareer = false) {
    this.bots = bots;
    this.arena = arena;
    this.opt = opt;
    this.say = say;
    this.isCareer = isCareer;

    this.lateAt = isCareer ? 72 : LATE_TIME;
    this.event = arena.round ? 'pits' : (arena.event || 'pits');
    this.pitOpenAt = arena.round ? 0 : (this.event === 'pits' ? PIT_OPEN_TIME : 28);
    this.pitsOpen = this.pitOpenAt <= 0;
    this.wallShrink = 0;
    this.wallsClosing = false;
    this.house = null;
    this.houseSpawned = false;
    this.t = 0;
    this.r = HOLE_RADIUS;
    this.done = null;
    this.late = false;
    this.crates = [];
    this.things = [];
    this.shots = []; // real projectiles (e.g., nail gun)
    this.crateT = 4;
    this.ids = 0;

    // Career wild-card drop
    this.goldAt = 1e9; // mid-round wild card popup disabled to keep fights clean & watchable
    this.wildNow = false;
    this.carded = !isCareer;
  }

  get holes() {
    return this.opt.holes && this.pitsOpen ? this.arena.holes : [];
  }

  get saws() {
    return this.opt.saws ? this.arena.saws : [];
  }

  nearHole(x, y) {
    let best = [[x + 1e4, y], 1e4];
    for (const h of this.holes) {
      const d = Math.hypot(h[0] - x, h[1] - y);
      if (d < best[1]) best = [h, d];
    }
    return best;
  }

  // Utility AI target selection: emergent multi-bot awareness without forced dumb target swaps
  pickTarget(b) {
    const live = this.bots.filter(e => e !== b && !e.out);
    if (!live.length) return (b.mark = null);
    if (b.mark && live.includes(b.mark) && this.t < b.markT) return b.mark;

    const score = e => {
      let s = Math.hypot(e.x - b.x, e.y - b.y) + rnd(0, 65);
      // Gentle pull toward central melee so 4-bot heats don't split into two isolated 1v1 corners
      if (live.length >= 2) s += Math.hypot(e.x, e.y) * 0.28;
      if (b.mark === e) s -= 22;
      if (e.stun > 0 || e.over > 0 || e.heldBy) s -= 90;
      // Avoid walking straight back into someone who just smacked you twice in a row (unless Counter-Punch)
      if (b.brain !== 'grudge' && b.loopBy === e && b.loopHits >= 2 && live.length >= 2) s += 150;

      const [, holeDist] = this.nearHole(e.x, e.y);
      const nearOthers = live.filter(o => o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 96).length;

      if (b.kind === 'ram') {
        s -= nearOthers * 95;
        if (this.pitsOpen && holeDist < 120) s -= 115;
      } else if (b.kind === 'flip') {
        if (this.pitsOpen && holeDist < 130) s -= 95;
      } else if (b.kind === 'spin' && b.ready) {
        s -= nearOthers * 75;
      } else if (b.kind === 'grab') {
        s -= nearOthers * 20;
      } else if (b.kind === 'axe') {
        if (e.stun > 0 || e.over > 0) s -= 65;
      }

      // AI Chip targeting biases
      if (b.brain === 'grudge' && e === b.lastBy) s -= 520;
      else if (b.brain === 'pitboss' && this.pitsOpen && holeDist < 140) s -= 160;
      else if (b.brain === 'vulture' && (e.left < 0.45 || e.stun > 0 || e.over > 0)) s -= 260;
      else if (b.brain === 'brawler') s -= nearOthers * 80;
      return s;
    };

    b.markT = this.t + rnd(1.4, 2.6);
    b.mark = live.reduce((best, e) => (score(e) < score(best) ? e : best), live[0]);
    return b.mark;
  }

  // Bandit weight reinforcement: nudge the active tactic's weight based on net exchange outcome
  updateBandit(b, bonus = 0) {
    if (!b.isCareer || b.isTop || b.out) return;
    const t = b.ai.tactic;
    if (!t || b.locked[t]) {
      b.ai.winDealt = b.dealt;
      b.ai.winTaken = b.taken;
      return;
    }
    const dDealt = b.dealt - b.ai.winDealt;
    const dTaken = b.taken - b.ai.winTaken;
    b.ai.winDealt = b.dealt;
    b.ai.winTaken = b.taken;

    const reward = (dDealt - dTaken * 1.05) + bonus;
    if (Math.abs(reward) < 2) return;
    const delta = clamp(reward * 0.011, -0.14, 0.14);
    b.weights[t] = clamp((b.weights[t] ?? 1.0) + delta, 0.48, 1.75);
  }

  // Utility AI tactic scorer: evaluates 6 tactics from live arena context * learned bandit weights
  chooseTactic(b, e) {
    const live = this.bots.filter(o => o !== b && !o.out);
    const far = Math.hypot(e.x - b.x, e.y - b.y) || 1;
    const nearMe = live.filter(o => Math.hypot(o.x - b.x, o.y - b.y) < 96).length;
    const [, holeDist] = this.nearHole(e.x, e.y);
    const vulnerable = live.find(o => o.stun > 0.25 || o.over > 0.2 || o.heldBy || o.left < 0.35);

    // Raw context utilities in [0..1]
    const raw = {
      brawl: 0.56
        + (b.ready ? 0.26 : -0.10)
        + (b.kind === 'axe' || b.kind === 'ram' || b.kind === 'saw' ? 0.14 : 0)
        + (b.bloodlust > 0 ? 0.28 : 0)
        + (b.left < 0.32 ? -0.22 : 0)
        + (b.brain === 'brawler' ? 0.25 : 0)
        + (b.brain === 'grudge' && e === b.lastBy ? 0.24 : 0),

      flank: 0.34
        + (e.frontArmor > 0.12 || e.kind === 'axe' || e.kind === 'lance' ? 0.24 : 0)
        + (b.kind === 'grab' || b.kind === 'flip' || b.kind === 'saw' ? 0.16 : 0)
        + (b.left < 0.32 ? 0.24 : 0)
        + (b.brain === 'flanker' ? 0.32 : 0)
        + (far > 55 && far < 170 ? 0.10 : 0),

      pitPush: this.pitsOpen
        ? (holeDist < 145 ? 0.62 : holeDist < 210 ? 0.28 : 0.08)
          + (b.kind === 'flip' || b.kind === 'ram' || b.kind === 'grab' ? 0.18 : 0)
          + (b.brain === 'pitboss' ? 0.34 : 0)
        : 0.02,

      kite: (!b.ready ? 0.44 : 0.04)
        + (b.kind === 'spin' && !b.ready ? 0.30 : 0)
        + (b.kind === 'flip' && b.empty ? 0.28 : 0)
        - (b.bloodlust > 0 ? 0.3 : 0),

      bail: (nearMe >= 2 && b.left < 0.55 ? 0.42 + (1 - b.left) * 0.28 : 0.04)
        + (b.kind === 'spin' && !b.ready ? 0.16 : 0)
        - (b.kind === 'ram' ? 0.25 : 0)
        - (b.brain === 'brawler' ? 0.45 : 0),

      opportunist: vulnerable
        ? 0.56 + (b.brain === 'vulture' ? 0.34 : 0) + (b.ready ? 0.16 : 0)
        : 0.05,
    };

    // Multiply by learned bandit weights + hysteresis so bots commit smoothly without mid-charge stuttering
    const scores = {};
    let bestTactic = 'brawl';
    let bestScore = -1;
    for (const k of TACTIC_KEYS) {
      const w = b.weights[k] ?? 1.0;
      const keepBonus = b.ai.tactic === k ? 0.09 : 0;
      const val = Math.max(0, raw[k]) * w + keepBonus + rnd(0, 0.04);
      scores[k] = val;
      if (val > bestScore) {
        bestScore = val;
        bestTactic = k;
      }
    }

    if (bestTactic !== b.ai.tactic) {
      this.updateBandit(b);
      b.ai.tactic = bestTactic;
    }
    b.ai.scores = scores;
    if (bestTactic === 'opportunist' && vulnerable) b.mark = vulnerable;
    return bestTactic;
  }

  hurt(b, rawDamage, why, by = null) {
    if (b.out || this.done) return;
    if (b.shield > 0) {
      this.say('block', { b });
      return;
    }

    let d = rawDamage;

    // Attacker modifiers (AI chips, bloodlust, wild cards)
    if (by && by !== b) {
      if (by.wild === 'gamble') d *= rnd(0.5, 2.0);
      if (by.wild === 'overclk') d *= 1.25;
      if (by.wild === 'huge') d *= 1.18;
      if (by.bloodlust > 0) d *= 1.2;
      if (by.brain === 'grudge' && by.lastBy === b) d *= 1.2;
      else if (by.brain === 'flanker') {
        const dx = b.x - by.x, dy = b.y - by.y, l = Math.hypot(dx, dy) || 1;
        const fromBehind = (b.dir[0] * (dx / l) + b.dir[1] * (dy / l)) > 0.25;
        if (fromBehind) d *= 1.18;
      } else if (by.brain === 'brawler') {
        const near = this.bots.filter(o => o !== by && !o.out && Math.hypot(o.x - by.x, o.y - by.y) < 105).length;
        if (near >= 2) d *= 1.16;
      }
    }

    // Defender modifiers (honest armour & status — no hidden matchup tables)
    if (b.lv('spaced') && d > 3.5 && why !== 'burn' && b.timers.spaced <= 0) {
      b.timers.spaced = 12 - 2.2 * b.lv('spaced');
      this.say('panel', { b });
      return;
    }
    if (b.wild === 'overclk') d *= 1.2;
    if (b.bounty) d *= 1.3;
    if (b.pierced > 0) d *= 1.2;
    if (b.hold && by && by !== b.hold.e) d *= 0.65;
    if (b.safe > 0 && why !== 'bite' && why !== 'burn') d *= 0.55;
    d *= this.opt.damage;

    const prevHp = b.hp;
    b.hp = Math.max(0, b.hp - d);
    const dealt = prevHp - b.hp;
    b.calm = 0;
    b.white = 0.09;
    b.taken += dealt;
    this.say('hurt', { b, d: dealt, why });

    if (by && by !== b && dealt > 0) {
      by.dealt += dealt;
      by.loopHits = 0;
      b.loopHits = b.loopBy === by ? (b.loopHits || 0) + 1 : 1;
      b.loopBy = by;
      if (b.loopHits >= 2) {
        b.way *= -1;
        b.ai.tactic = 'flank';
        b.ai.timer = 1.0;
        b.markT = 0; // break head-on hit loops by flanking wide or switching target
      }
      // Spiked Armour reflects thorn damage on close melee contact
      if (b.lv('plate') && why !== 'burn' && why !== 'thorn' && Math.hypot(by.x - b.x, by.y - b.y) < 58) {
        this.hurt(by, 2.2 * b.lv('plate'), 'thorn', b);
      }
      b.lastBy = by;
      if (by.wild === 'vamp') by.hp = Math.min(by.max, by.hp + dealt * 0.35);
      // Berserker AI chip: taking 2 hits within 3.5s triggers Bloodlust
      if (b.brain === 'berserk' && why !== 'burn' && why !== 'bite' && b.bloodlust <= 0) {
        b.hitStreak = b.hitStreakT > 0 ? b.hitStreak + 1 : 1;
        b.hitStreakT = 3.5;
        if (b.hitStreak >= 2) {
          b.bloodlust = 4.2;
          b.hitStreak = 0;
          this.say('fired', { b });
        }
      }
      // Immediate counter-punch target lock for Grudge chip
      if (b.brain === 'grudge' && !by.out) {
        b.mark = by;
        b.markT = this.t + 3.0;
      }
    }

    if (b.hp <= 0) {
      this.knockout(b, 'wreck');
      return;
    }

    // Career part shedding at health thresholds
    while (b.shedAt.length && b.left < b.shedAt[0]) {
      b.shedAt.shift();
      this.shedPart(b);
    }

    // Reactive armour & shock ring trigger reliably on solid hits
    if (dealt >= 5 && why !== 'burn' && why !== 'bite') {
      if (b.lv('react') && by && by !== b && b.timers.react <= 0) {
        b.timers.react = 4.2;
        this.shove(b, by, 175);
        this.say('bang', { x: (b.x + by.x) / 2, y: (b.y + by.y) / 2 });
        this.hurt(by, 5 + 4 * b.lv('react'), 'mine', b);
      }
      if (b.lv('pulse') && b.timers.pulse <= 0) {
        b.timers.pulse = 7.5;
        this.say('stomp', { b });
        for (const e of this.bots) {
          if (e !== b && !e.out && Math.hypot(e.x - b.x, e.y - b.y) < 105) {
            this.shove(b, e, 130 + 25 * b.lv('pulse'));
            this.hurt(e, 3 + 3.5 * b.lv('pulse'), 'zap', b);
          }
        }
      }
    }
  }

  shedPart(b) {
    const g = b.gadgets;
    if (g.length && Math.random() < 0.45) {
      const k = pickOf(g);
      b.broken.push(k);
      this.say('shed', { b, n: PARTS[k].name });
    } else if (Math.random() < 0.5) {
      b.limp = (Math.random() < 0.5 ? 1 : -1) * 0.45;
      b.top *= 0.93;
      this.say('shed', { b, n: 'wheel' });
    } else {
      this.say('shed', { b, n: 'panel' });
    }
  }

  knockout(b, how) {
    if (b.wild === 'again' && how !== 'hole') {
      b.wild = null;
      b.hp = b.max * 0.30;
      b.safe = 1.6;
      b.stun = 0;
      this.say('again', { b });
      return;
    }

    b.dead = how !== 'hole';
    b.eliminatedAt = this.t;
    this.releaseHold(b);
    const alive = this.bots.filter(o => !o.out);
    if (alive.length <= 1 && !this.done) {
      this.done = { winner: alive[0] || null, loser: b, how, t: this.t };
    }
    this.say(how === 'hole' ? 'fall' : how, { b, last: !!this.done });

    if (b.wild === 'boom' && how !== 'hole') {
      b.wild = null;
      this.say('bang', { x: b.x, y: b.y });
      for (const e of this.bots) {
        if (e !== b && !e.out && Math.hypot(e.x - b.x, e.y - b.y) < 115) {
          this.shove(b, e, 210);
          this.hurt(e, 32, 'mine', b);
        }
      }
    }
  }

  releaseHold(b) {
    if (b.hold) {
      b.hold.e.heldBy = null;
      b.hold = null;
    }
    if (b.heldBy) {
      b.heldBy.hold = null;
      b.heldBy = null;
    }
  }

  shove(from, target, force) {
    if (target.shield > 0) return;
    this.releaseHold(target);
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const k = (force * target.weak) / target.mass;
    target.vx += (dx / d) * k;
    target.vy += (dy / d) * k;
    target.stun = Math.max(target.stun, 0.32);
  }

  launch(e, vx, vy, vz, turns = 0) {
    if (e.shield > 0) {
      e.vx += vx * 0.3;
      e.vy += vy * 0.3;
      return;
    }
    this.releaseHold(e);
    e.vx = vx;
    e.vy = vy;
    e.vz = vz;
    e.z = Math.max(e.z, 1);
    e.over = 0;
    e.wind = 0;
    e.vt = e.isTop ? 0 : (Math.PI * turns) / ((2 * vz) / GRAVITY);
    e.w = e.isTop ? e.w : rnd(-5, 5);
    e.flung = true;
  }

  step(dt) {
    dt *= this.opt.speed;
    this.t += dt;

    // Pit release: hatches open partway through the round
    if (!this.pitsOpen && this.t >= this.pitOpenAt && !this.done) {
      this.pitsOpen = true;
      if (this.opt.holes && this.arena.holes.length) this.say('pits', {});
    }

    // Varied Heat Event: House Robot release at 30s (after a real opening brawl)
    if (this.event === 'house' && !this.houseSpawned && this.t >= 30 && !this.done) {
      this.houseSpawned = true;
      const hk = this.arena.houseKind || 'clank';
      const spec = HOUSE_ROBOTS[hk] || HOUSE_ROBOTS.clank;
      this.house = {
        key: hk,
        name: spec.name,
        kind: hk === 'overlord' ? 'house_overlord' : 'house_clank',
        rare: spec.rare,
        x: -this.arena.ax + 34,
        y: -this.arena.ay + 34,
        z: 0,
        vx: 0,
        vy: 0,
        yaw: 0.6,
        arm: 0,
        cd: 0.5,
        mass: spec.mass,
        top: spec.top,
        dmg: spec.dmg,
        patrol: 0,
      };
      this.say('house', { h: this.house });
    }

    // Varied Heat Event: Closing Walls start crushing inward at 30s
    if (this.event === 'walls' && this.t >= 30 && !this.done) {
      if (!this.wallsClosing) {
        this.wallsClosing = true;
        this.say('walls', {});
      }
      this.wallShrink = Math.min(this.arena.ax * 0.42, (this.t - 30) * 4.4);
    }

    // Late-round sudden death: holes widen
    if (this.t > this.lateAt && !this.done && this.opt.grow && this.pitsOpen) {
      if (!this.late) {
        this.late = true;
        this.say('late', {});
      }
      this.r = Math.min(86, HOLE_RADIUS + (this.t - this.lateAt) * 1.4);
    }

    // Hard anti-stall decay after 130s
    if (this.t > 130 && !this.done) {
      for (const b of this.bots) {
        if (!b.out) {
          b.hp -= 5 * dt;
          if (b.hp <= 0) this.knockout(b, 'wreck');
        }
      }
    }

    const bestLeft = Math.max(0, ...this.bots.filter(b => !b.out).map(b => b.left));
    const offset = Math.floor(Math.random() * this.bots.length);

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[(i + offset) % this.bots.length];
      const angry = this.opt.comeback && !b.out && bestLeft - b.left > 0.22;
      if (angry && !b.fired) this.say('fired', { b });
      b.fired = angry || b.bloodlust > 0;

      const cdRate = (b.fired ? 1.25 : 1) * (b.wild === 'overclk' ? 1.25 : 1);
      b.cd = Math.max(0, b.cd - dt * cdRate);
      b.stun = Math.max(0, b.stun - dt * b.grip);
      for (const k of ['pierced', 'white', 'sawed', 'safe', 'boost', 'shield', 'slick', 'bloodlust', 'hitStreakT', 'slipDebuff']) {
        b[k] = Math.max(0, b[k] - dt);
      }
      if (b.isCareer) {
        for (const k in b.timers) b.timers[k] -= dt;
        if (!b.out && !this.done) this.runGadgets(b, this.pickTarget(b), dt);
      }
      this.drive(b, this.pickTarget(b), dt);
      this.autoUseItem(b, dt);
    }

    // Bot-bot collisions
    for (let i = 0; i < this.bots.length; i++) {
      for (let j = i + 1; j < this.bots.length; j++) {
        this.collide(this.bots[i], this.bots[j]);
      }
    }

    // Movement & projectiles
    for (const b of this.bots) this.move(b, dt);
    if (this.house && !this.done) this.stepHouse(dt);
    this.stepShots(dt);
    if (!this.done) this.stepLoot(dt);
  }

  // Patrolling House Robot: punishes edge-campers and limping bots organically
  stepHouse(dt) {
    const h = this.house;
    h.cd = Math.max(0, h.cd - dt);
    h.arm += (0 - h.arm) * Math.min(1, dt * 6);
    h.patrol += dt * 0.55;

    const live = this.bots.filter(b => !b.out);
    if (!live.length) return;

    // Target anyone limping (<35% HP) or within 145px of the House Robot
    let target = live.find(b => b.left < 0.35 && Math.hypot(b.x - h.x, b.y - h.y) < 220)
      || live.find(b => Math.hypot(b.x - h.x, b.y - h.y) < 145);

    const tx = target ? target.x : Math.cos(h.patrol) * (this.arena.ax * 0.68);
    const ty = target ? target.y : Math.sin(h.patrol) * (this.arena.ay * 0.64);
    const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy) || 1;
    const desired = Math.atan2(dy, dx);
    h.yaw += clamp(wrap(desired - h.yaw) * 5, -3.2, 3.2) * dt;
    const spd = target ? h.top * 1.12 : h.top * 0.72;
    h.vx += (Math.cos(h.yaw) * spd - h.vx) * Math.min(1, dt * 4);
    h.vy += (Math.sin(h.yaw) * spd - h.vy) * Math.min(1, dt * 4);
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    [h.x, h.y] = insideArena(this.arena, h.x, h.y, 26);

    for (const b of live) {
      const nx = b.x - h.x, ny = b.y - h.y, dist = Math.hypot(nx, ny) || 1;
      if (dist < BODY_RADIUS + 23 && h.cd <= 0) {
        h.cd = 1.25;
        h.arm = 1.3;
        const ux = nx / dist, uy = ny / dist;
        b.vx = ux * 205 * b.weak / b.mass;
        b.vy = uy * 205 * b.weak / b.mass;
        b.stun = Math.max(b.stun, 0.55);
        this.releaseHold(b);
        this.say('clash', { x: h.x + ux * 22, y: h.y + uy * 22, hit: 210, nx: ux, ny: uy });
        this.hurt(b, h.dmg, 'ram');
      }
    }
  }

  // Smooth multi-pillar avoidance: deflects around any pillar intersecting the line to target
  avoidPillars(b, tx, ty) {
    let lx = tx - b.x;
    let ly = ty - b.y;
    const len = Math.hypot(lx, ly) || 1;
    let bestPillar = null;
    let bestAlong = 1e9;
    let bestOff = 0;

    for (const p of this.arena.pillars) {
      const px = p[0] - b.x;
      const py = p[1] - b.y;
      const along = (px * lx + py * ly) / len;
      const off = (px * ly - py * lx) / len;
      const wide = p[2] + BODY_RADIUS + 10;
      if (along < 0 || along > len + p[2] || Math.abs(off) > wide) continue;
      if (Math.hypot(tx - p[0], ty - p[1]) < p[2]) continue;
      if (along < bestAlong) {
        bestAlong = along;
        bestPillar = p;
        bestOff = off;
      }
    }

    if (!bestPillar) {
      b.roundPillar = null;
      return [tx, ty];
    }
    if (b.roundPillar !== bestPillar) {
      b.roundPillar = bestPillar;
      b.roundSide = bestOff >= 0 ? 1 : -1;
    }
    const px = bestPillar[0] - b.x;
    const py = bestPillar[1] - b.y;
    const d = Math.hypot(px, py) || 1;
    const wide = bestPillar[2] + BODY_RADIUS + 18;
    return [
      bestPillar[0] - (py / d) * b.roundSide * wide,
      bestPillar[1] + (px / d) * b.roundSide * wide,
    ];
  }

  drive(b, e, dt) {
    b.arm += ((b.hold ? 1 : b.wind > 0 ? -0.35 : 0) - b.arm) * Math.min(1, dt * (b.hold ? 30 : b.wind > 0 ? 14 : 5));
    const cdRate = (b.fired ? 1.3 : 1) * (b.wild === 'overclk' ? 1.25 : 1);
    if (b.kind === 'saw') {
      b.rpm = b.dead ? b.rpm * (1 - 2 * dt) : 0.9; // horizontal front saw spins continuously
    }
    if (b.kind === 'spin') {
      b.rpm = b.dead ? b.rpm * (1 - 2 * dt) : Math.min(1, b.rpm + (dt / b.spinUp) * cdRate);
    }
    if (b.kind === 'flip' && !b.dead) {
      b.rpm = Math.min(1, b.rpm + (dt / b.cdMax / 2) * cdRate);
      if (b.rpm >= 0.95) b.empty = false;
    }

    // Hammer bot can strike its way out of a clamp early
    if (b.heldBy && b.kind === 'axe' && b.cd <= 0 && !this.done && b.heldBy.hold?.t < b.heldBy.holdFor * 0.45) {
      const captor = b.heldBy;
      this.releaseHold(b);
      b.arm = 1.3;
      b.cd = b.cdMax;
      captor.stun = 0.35;
      captor.cd = captor.cdMax * 0.7;
      this.say('axe', { b, e: captor });
      this.hurt(captor, b.dmg * b.power * 0.4, 'axe', b);
      captor.safe = 0.7;
      b.safe = 0.6;
      return;
    }

    if (b.out || b.heldBy || b.z > 0.5) return;

    // Self-righting when flipped upside down
    if (b.over > 0) {
      b.over -= dt * b.grip;
      b.vx *= 1 - 1.6 * dt;
      b.vy *= 1 - 1.6 * dt;
      b.w *= 1 - 2 * dt;
      if (b.over <= 0) {
        b.vz = 105;
        b.z = 1;
        b.vt = Math.PI / ((2 * 105) / GRAVITY);
        b.safe = Math.max(b.safe, 0.7);
        this.say('right', { b });
      }
      return;
    }

    if (b.stun > 0) {
      const k = Math.exp(-1.5 * dt);
      b.vx *= k;
      b.vy *= k;
      b.w *= Math.exp(-1.8 * dt);
      b.wind = 0;
      return;
    }

    // Victory spin
    if (this.done || !e) {
      b.w += (7 - b.w) * dt * 4;
      b.vx *= 1 - 3 * dt;
      b.vy *= 1 - 3 * dt;
      return;
    }

    // Utility AI tactic evaluation every ~0.45s (bandit weight updates every ~2.4s)
    b.ai.timer -= dt;
    if (b.ai.timer <= 0) {
      b.ai.timer = rnd(0.4, 0.65);
      this.chooseTactic(b, e);
      if (b.mark && !b.mark.out) e = b.mark;
    }

    const [dx, dy] = b.dir;
    const ex = e.x - b.x;
    const ey = e.y - b.y;
    const far = Math.hypot(ex, ey) || 1;
    let tx = e.x;
    let ty = e.y;
    let go = 1;
    b.planT -= dt;

    const goldCrate = this.crates.find(c => c.gold && c.z < 50);
    const scrapCrate = !b.hold && this.crates.find(c => !c.gold && c.z < 12 && Math.hypot(c.x - b.x, c.y - b.y) < 135 && (c.k === 'scrap' || !b.item));
    const tactic = b.ai.tactic;

    if (b.hold) {
      // Drag clamped victim toward the nearest pit
      const [h] = this.nearHole(b.x + dx * 30, b.y + dy * 30);
      tx = h[0];
      ty = h[1];
      go = 0.45 + 0.55 * (1 - b.hold.e.left);
    } else if (goldCrate && Math.hypot(goldCrate.x - b.x, goldCrate.y - b.y) < 200) {
      tx = goldCrate.x;
      ty = goldCrate.y;
      go = 1.2;
    } else if (scrapCrate && (!b.ready || Math.hypot(scrapCrate.x - b.x, scrapCrate.y - b.y) < 85)) {
      tx = scrapCrate.x;
      ty = scrapCrate.y;
      go = 1.12;
    } else if (b.plan === 'back') {
      go = -0.8;
      if (b.planT <= 0) {
        b.plan = 'line';
        b.planT = rnd(0.5, 1.0);
      }
    } else if (tactic === 'bail') {
      // Peel away from the centre of nearby bots into open floor
      let cx = 0, cy = 0, cnt = 0;
      for (const o of this.bots) {
        if (o !== b && !o.out && Math.hypot(o.x - b.x, o.y - b.y) < 125) {
          cx += o.x; cy += o.y; cnt++;
        }
      }
      if (cnt) {
        const ax = b.x - cx / cnt, ay = b.y - cy / cnt, l = Math.hypot(ax, ay) || 1;
        [tx, ty] = insideArena(this.arena, b.x + (ax / l) * 140, b.y + (ay / l) * 140, 35);
      }
      go = 1.2;
    } else if (tactic === 'kite') {
      if (b.kind === 'axe') {
        go = far < 55 ? -0.3 : 0.4;
      } else if (b.kind === 'ram') {
        // Barge is a relentless plough — never backs away, keeps driving straight through rivals!
        tx = e.x + e.vx * 0.15;
        ty = e.y + e.vy * 0.15;
        go = 1.25;
      } else if (b.kind === 'lance') {
        // Joust holds spear-tip spacing (~52px) to keep poking without overshooting
        go = far < 44 ? -0.35 : far > 65 ? 1.1 : 0.4;
      } else {
        const dist = (b.kind === 'grab' ? 84 : b.kind === 'spin' ? 112 : 126) * b.keep;
        const a = Math.atan2(-ey, -ex) + (b.kind === 'grab' ? 1.05 : 0.75) * b.way;
        tx = (e.x + Math.cos(a) * dist) * 0.8;
        ty = (e.y + Math.sin(a) * dist) * 0.8;
        go = 1.15;
      }
      if (go < 0 && b.kind === 'ram' && insideArena(this.arena, b.x - dx * 40, b.y - dy * 40, 20)[0] !== b.x - dx * 40) {
        go = 0.8;
      }
    } else if (tactic === 'pitPush' && this.pitsOpen) {
      const [h, hd] = this.nearHole(e.x, e.y);
      const ux = (h[0] - e.x) / (hd || 1);
      const uy = (h[1] - e.y) / (hd || 1);
      const lined = (ex * ux + ey * uy) / far;
      if (lined < 0.82 && far > 42) {
        tx = e.x - ux * 62;
        ty = e.y - uy * 62;
        go = 1.15;
      } else {
        tx = e.x + e.vx * 0.14;
        ty = e.y + e.vy * 0.14;
        go = 1.28;
      }
    } else if (tactic === 'flank') {
      const [fx, fy] = e.dir;
      const side = Math.sign(-ex * -fy + -ey * fx) || b.way;
      const inFront = (-ex * fx - ey * fy) / far > 0.35;
      if (far > 44 && (inFront || far > 64)) {
        // Swing wide around front weapons (like Bonk's hammer or Barge's plough) to attack from the flank/rear
        tx = e.x - fx * 44 - fy * 62 * side;
        ty = e.y - fy * 44 + fx * 62 * side;
        go = 1.2;
      } else {
        tx = e.x + e.vx * 0.14;
        ty = e.y + e.vy * 0.14;
        go = 1.28;
      }
    } else {
      // 'brawl' or 'opportunist': commit cleanly to the target
      tx = e.x + e.vx * 0.16;
      ty = e.y + e.vy * 0.16;
      go = 1.25;
    }

    if (!b.hold || this.arena.pillars.length) {
      [tx, ty] = this.avoidPillars(b, tx, ty);
    }

    let gx = tx - b.x;
    let gy = ty - b.y;
    const gl = Math.hypot(gx, gy) || 1;
    gx /= gl;
    gy /= gl;

    // Hazard avoidance (holes + saws)
    if (!b.hold) {
      const s = go < 0 ? -1 : 1;
      const px = b.x + dx * 20 * s + b.vx * 0.22;
      const py = b.y + dy * 20 * s + b.vy * 0.22;
      const hazards = [
        ...this.holes.map(h => [h[0], h[1], this.r + 16]),
        ...this.saws.map((h, i) => [h[0] + sawOffsetX(i, this.t), h[1], 27]),
      ];
      for (const [hx, hy, hr] of hazards) {
        const ax = px - hx;
        const ay = py - hy;
        const d = Math.hypot(ax, ay) || 1;
        if (d > hr) continue;
        const f = (1 - d / hr) * 3.4 + 0.5;
        gx += (ax / d) * f * s;
        gy += (ay / d) * f * s;
        if ((dx * s * -ax) / d + (dy * s * -ay) / d > 0.6) go *= 0.25;
        const near = Math.hypot(b.x - hx, b.y - hy) || 1;
        if (near < hr) {
          b.vx += ((b.x - hx) / near) * 190 * dt;
          b.vy += ((b.y - hy) / near) * 190 * dt;
        }
      }
    }

    if (b.wind > 0) go *= 0.78;
    if (b.boost > 0 && go > 0) go *= 1.7;
    if (b.fired) go *= 1.1;

    const slip = b.slick > 0 ? 0.2 : 1;
    const angleDiff = wrap(Math.atan2(gy, gx) - b.yaw);
    const turnRate = b.turn * (b.hold ? 0.78 : 1);
    if (b.plan !== 'back' || b.hold) {
      b.w += (clamp(angleDiff * 7, -turnRate, turnRate) - b.w) * Math.min(1, 12 * dt * slip);
    } else {
      b.w *= 1 - 5 * dt;
    }

    if (go > 0 && Math.abs(angleDiff) > 1.1) go *= 0.32;

    const vf = b.vx * dx + b.vy * dy;
    const side = -b.vx * dy + b.vy * dx;
    const nf = vf + (go * b.top * (b.hold ? 0.72 : 1) - vf) * Math.min(1, 3.3 * dt * slip);
    const ns = side * Math.exp(-5.5 * dt * slip);
    b.vx = dx * nf - dy * ns;
    b.vy = dy * nf + dx * ns;

    if (b.limp && b.z < 1) {
      b.yaw += b.limp * dt * Math.min(1, Math.hypot(b.vx, b.vy) / 60);
    }

    if (b.hold) {
      this.stepGrip(b, dt);
      return;
    }

    // Unstick if wedged against a wall or pillar
    b.still = Math.hypot(b.vx, b.vy) < 10 && Math.abs(go) > 0.5 ? b.still + dt : 0;
    if (b.still > 0.7) {
      b.still = 0;
      b.plan = b.plan === 'back' ? 'charge' : 'back';
      b.planT = rnd(0.35, 0.7);
      b.way *= -1;
    }

    // Autonomous weapon windup & fire
    const aimDist = b.reach && !e.out && !e.heldBy && e.z < 6
      ? Math.hypot(b.x + dx * b.reach - e.x, b.y + dy * b.reach - e.y)
      : 1e9;

    if (b.wind > 0) {
      b.wind -= dt;
      if (b.wind > 0) return;
      b.wind = 0;
      if (aimDist < b.wide + 8) {
        this.fireWeapon(b, e);
      } else {
        b.cd = b.cdMax * 0.4;
        b.arm = b.kind === 'grab' ? 0.9 : 1.2;
        if (b.kind === 'axe' && !b.nostick) {
          b.stun = 0.58;
          b.w = 0;
          b.vx *= 0.2;
          b.vy *= 0.2;
        }
        this.say('miss', { b });
      }
    } else if (b.reach && b.cd <= 0 && e.safe <= 0 && aimDist < b.wide) {
      b.wind = b.kind === 'saw' ? 0.08 : 0.14;
      this.say('wind', { b });
    }
  }

  pitBossMult(b, e) {
    return b.brain === 'pitboss' && this.pitsOpen && this.nearHole(e.x, e.y)[1] < this.r + 95 ? 1.3 : 1;
  }

  fireWeapon(b, e) {
    if (b.kind === 'flip') this.doFlip(b, e);
    else if (b.kind === 'axe') this.doAxe(b, e);
    else if (b.kind === 'grab') this.doGrab(b, e);
    else if (b.kind === 'saw') this.doSaw(b, e);
    else if (b.kind === 'lance') this.doLance(b, e);
  }

  doSaw(b, e) {
    // Buzzsaw: heavy horizontal front shredder — grinds rapidly in front with minimal knockback
    const [dx, dy] = b.dir;
    if (!(e.shield > 0)) {
      e.vx = e.vx * 0.5 + dx * 18;
      e.vy = e.vy * 0.5 + dy * 18;
      e.pierced = Math.max(e.pierced, b.lv('diamond') ? 4.5 : 2.5);
    }
    b.cd = b.cdMax * rnd(0.9, 1.1);
    this.say('saw', { b, x: (b.x + e.x) / 2, y: (b.y + e.y) / 2 });
    if (b.lv('sawheat')) e.burn = Math.max(e.burn, 2.5 + 0.9 * b.lv('sawheat'));
    this.hurt(e, b.dmg * b.power * rnd(0.85, 1.15), 'saw', b);
    e.safe = 0.28;
  }

  doLance(b, e) {
    // Joust: high-speed forward lunge that skewers and launches the rival back without clipping through
    const [dx, dy] = b.dir;
    b.vx = dx * 85;
    b.vy = dy * 85;
    b.boost = Math.max(b.boost, 0.25);
    const k = (145 + 26 * b.lv('stroke')) * b.power * this.pitBossMult(b, e) * e.weak / e.mass;
    if (!(e.shield > 0)) {
      e.vx = dx * k;
      e.vy = dy * k;
      e.stun = Math.max(e.stun, 0.65);
      e.wind = 0;
      if (e.kind === 'spin') e.rpm *= 0.4;
    }
    this.spent(b, 1.4);
    this.say('lance', { b, e, x: (b.x + e.x) / 2, y: (b.y + e.y) / 2 });
    this.hurt(e, b.dmg * b.power * rnd(0.85, 1.15), 'ram', b);
    e.safe = 1.15;
  }

  spent(b, arm) {
    b.cd = b.cdMax * rnd(0.88, 1.12);
    b.arm = arm;
    if (b.kind === 'ram') {
      // Relentless plough: keep pushing forward into walls/saws instead of backing off
      b.vx *= 0.78;
      b.vy *= 0.78;
      b.plan = 'line';
      b.planT = 0.2;
    } else {
      b.vx *= 0.35;
      b.vy *= 0.35;
      b.plan = 'line';
      b.planT = 0.25;
      b.way *= Math.random() < 0.5 ? -1 : 1;
    }
  }

  doFlip(b, e) {
    const [dx, dy] = b.dir;
    const [h] = this.nearHole(e.x + dx * 60, e.y + dy * 60);
    const hx = h[0] - e.x;
    const hy = h[1] - e.y;
    const hl = Math.hypot(hx, hy) || 1;
    const boost = (1 + 0.3 * b.lv('cannon')) * this.pitBossMult(b, e);
    const out = (94 * b.power * e.weak * boost) / e.mass;
    const vz = 165 * Math.sqrt(b.power / e.mass);

    this.launch(e, dx * out + (hx / hl) * 26 * e.weak, dy * out + (hy / hl) * 26 * e.weak, vz, pickOf([2, 3, 3, 5]));
    this.spent(b, 1.25);
    this.say('flip', { b, e });

    if (e.kind === 'spin') e.rpm *= 0.15;
    if (b.lv('hot') && !e.out) e.burn = Math.max(e.burn, 2 + 1.5 * b.lv('hot'));
    this.hurt(e, b.dmg * b.power * rnd(0.85, 1.15), 'flip', b);
    e.safe = 0.7;

    b.rpm = Math.max(0, b.rpm - 0.5);
    b.cd = 0.48;
    if (b.rpm < 0.45) b.empty = true;
  }

  doAxe(b, e) {
    const [dx, dy] = b.dir;
    const k = (72 * e.weak * this.pitBossMult(b, e)) / e.mass;
    if (!(e.shield > 0)) {
      e.vx = dx * k;
      e.vy = dy * k;
      e.stun = Math.max(e.stun, 0.65);
      e.w = rnd(-4, 4);
    }
    this.spent(b, 1.3);
    this.say('axe', { b, e });
    if (e.kind === 'spin') e.rpm *= 0.35;

    // Overhead hammer ignores front wedge armour naturally
    this.hurt(e, b.dmg * b.power * rnd(0.85, 1.15), 'axe', b);
    e.safe = 0.78;

    const q = b.lv('quake');
    if (q) {
      this.say('stomp', { b: e });
      for (const o of this.bots) {
        if (o !== b && o !== e && !o.out && Math.hypot(o.x - e.x, o.y - e.y) < 95) {
          this.shove(e, o, 110);
          this.hurt(o, 5 * q, 'axe', b);
        }
      }
      this.hurt(e, 2.5 * q, 'axe', b);
    }
    if (b.lv('double') && Math.random() < 0.2 + 0.18 * b.lv('double')) {
      b.cd = 0.35;
      e.safe = 0.25;
      b.plan = 'charge';
      b.planT = 1.0;
    }
  }

  doGrab(b, e) {
    if (e.shield > 0) {
      this.spent(b, 1);
      this.say('block', { b: e });
      return;
    }
    this.releaseHold(e);
    b.hold = { e, t: b.holdFor / Math.max(0.85, e.mass * 1.15), tick: 0 };
    e.heldBy = b;
    e.pierced = 4.5;
    e.over = 0;
    e.wind = 0;
    e.tum = Math.round(e.tum / TAU) * TAU;
    this.say('grab', { b, e });
    this.hurt(e, 5, 'grab', b);
  }

  stepGrip(b, dt) {
    const { e } = b.hold;
    const [dx, dy] = b.dir;
    e.x = b.x + dx * 32;
    e.y = b.y + dy * 32;
    e.z = 7;
    e.vx = b.vx;
    e.vy = b.vy;
    e.vz = 0;

    const [qx, qy] = insideArena(this.arena, e.x, e.y, BODY_RADIUS);
    if (qx !== e.x || qy !== e.y || this.arena.pillars.some(p => Math.hypot(p[0] - e.x, p[1] - e.y) < p[2] + BODY_RADIUS)) {
      b.x -= dx * 60 * dt;
      b.y -= dy * 60 * dt;
    }

    b.hold.t -= dt;
    b.hold.tick -= dt;
    if (b.hold.tick <= 0) {
      b.hold.tick = 0.3;
      this.hurt(e, b.dmg * rnd(0.85, 1.15), 'bite', b);
      if (!b.hold) return;
    }

    const [rim, rd] = this.nearHole(e.x, e.y);
    const overRim = rd < this.r * 0.78;
    const dropIn = overRim && e.left < 0.5;
    if (!overRim && b.hold.t > 0) return;

    this.releaseHold(b);
    this.spent(b, 0);
    e.stun = 0.45;
    e.safe = 0.65;
    this.say('drop', { b, e, over: dropIn });

    if (dropIn) {
      e.dropped = true;
      e.vx = 0;
      e.vy = 0;
      b.vx = -dx * 90;
      b.vy = -dy * 90;
      return;
    }

    const suplex = b.lv('suplex');
    if (suplex && !e.out) {
      this.launch(e, -dx * 125 * this.pitBossMult(b, e), -dy * 125 * this.pitBossMult(b, e), 170, 3);
      this.hurt(e, 7 * suplex, 'land', b);
      this.say('flip', { b, e });
      return;
    }

    const k = (110 * e.weak * this.pitBossMult(b, e)) / e.mass;
    const l = Math.hypot(rim[0], rim[1]) || 1;
    const ox = overRim ? (-rim[0] / l) * 1.4 : dx;
    const oy = overRim ? (-rim[1] / l) * 1.4 : dy;
    e.vx = ox * k;
    e.vy = oy * k;
    e.vz = 75;
    e.w = Math.random() < 0.5 ? 11 : -11;
    e.flung = true;
  }

  doShunt(b, e, nx, ny) {
    const k = (170 * b.power * e.weak * this.pitBossMult(b, e)) / e.mass;
    if (!(e.shield > 0)) {
      e.vx = nx * k;
      e.vy = ny * k;
      e.stun = Math.max(e.stun, 0.42);
      e.w = rnd(-7, 7);
      e.wind = 0;
      if (e.kind === 'spin') e.rpm *= 0.5;
    }
    this.spent(b, 0);
    b.vx = nx * b.top * 0.88; // keep ploughing forward!
    b.vy = ny * b.top * 0.88;
    this.say('clash', { x: b.x + nx * BODY_RADIUS, y: b.y + ny * BODY_RADIUS, hit: 185, nx, ny });
    this.hurt(e, b.dmg * b.power * rnd(0.85, 1.15) * b.ram, 'ram', b);
    e.safe = 0.6;

    const w = b.lv('wedge');
    if (w && !e.out && Math.random() < 0.32 + 0.2 * w) {
      this.launch(e, e.vx, e.vy, 130, 3);
    }
  }

  doBlade(b, e, nx, ny) {
    const p = b.rpm;
    const hitFront = !e.over && -(e.dir[0] * nx + e.dir[1] * ny) > 0.55;
    const armorCut = hitFront ? e.frontArmor : 0;

    if (e.kind === 'ram' && hitFront) {
      // Wedge deflects the horizontal blade
      b.vx = -nx * 125;
      b.vy = -ny * 125;
      b.stun = 0.28;
      b.rpm = Math.max(0.28, 0.14 * b.lv('gyro'));
      this.say('blade', { b, e, x: b.x + nx * BODY_RADIUS, y: b.y + ny * BODY_RADIUS, p: p * 0.5 });
      this.hurt(e, b.dmg * p * (1 - armorCut), 'blade', b);
      e.safe = 0.5;
      return;
    }

    const k = ((60 + 95 * p) * b.power * e.weak * this.pitBossMult(b, e)) / e.mass;
    if (!(e.shield > 0)) {
      e.vx = nx * k;
      e.vy = ny * k;
      e.stun = Math.max(e.stun, 0.25 + 0.28 * p);
      e.w = (Math.random() < 0.5 ? 1 : -1) * rnd(8, 14);
      e.wind = 0;
    }
    b.vx = -nx * 70 * p;
    b.vy = -ny * 70 * p;
    b.stun = 0.14;
    b.rpm = Math.max(0.18, b.lv('gyro') ? 0.25 + 0.16 * b.lv('gyro') : 0.18);
    b.plan = 'back';
    b.planT = 0.38;

    if (b.lv('razor')) {
      e.slick = Math.max(e.slick, 1 + b.lv('razor'));
      if (b.combo('slipdrop')) e.slipDebuff = Math.max(e.slipDebuff, 3.0);
    }
    this.say('blade', { b, e, x: b.x + nx * BODY_RADIUS, y: b.y + ny * BODY_RADIUS, p });
    this.hurt(e, (2.0 + b.dmg * p) * b.power * rnd(0.85, 1.15) * (1 - armorCut), 'blade', b);
    e.safe = 0.65;
  }

  collide(a, b) {
    if (a.out || b.out || a.hold || b.hold || a.heldBy || b.heldBy || Math.abs(a.z - b.z) > 14) return;
    let nx = b.x - a.x;
    let ny = b.y - a.y;
    const d = Math.hypot(nx, ny) || 1;
    if (d > BODY_RADIUS * 2) return;
    nx /= d;
    ny /= d;

    const push = (BODY_RADIUS * 2 - d) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;

    const pairs = Math.random() < 0.5 ? [[a, b, 1], [b, a, -1]] : [[b, a, -1], [a, b, 1]];
    for (const [me, it, s] of pairs) {
      if (me.kind === 'spin' && me.rpm > 0.35 && it.safe <= 0 && me.z < 1 && !me.over) {
        this.doBlade(me, it, nx * s, ny * s);
        return;
      }
    }
    for (const [me, it, s] of pairs) {
      const facing = (me.dir[0] * nx + me.dir[1] * ny) * s > 0.58;
      const closing = ((me.vx - it.vx) * nx + (me.vy - it.vy) * ny) * s > 38;
      if (me.kind === 'ram' && me.cd <= 0 && it.safe <= 0 && !me.over && !me.stun && me.z < 1 && facing && closing) {
        this.doShunt(me, it, nx * s, ny * s);
        return;
      }
    }

    const va = a.vx * nx + a.vy * ny;
    const vb = -(b.vx * nx + b.vy * ny);
    const hit = va + vb;
    if (hit <= 0) return;

    const impulse = (1.7 * hit) / (1 / a.mass + 1 / b.mass);
    a.vx -= (nx * impulse / a.mass) * a.weak;
    a.vy -= (ny * impulse / a.mass) * a.weak;
    b.vx += (nx * impulse / b.mass) * b.weak;
    b.vy += (ny * impulse / b.mass) * b.weak;

    if (hit < 45) return;
    this.say('clash', { x: a.x + nx * BODY_RADIUS, y: a.y + ny * BODY_RADIUS, hit, nx, ny });

    const fa = Math.max(0, a.dir[0] * nx + a.dir[1] * ny) * Math.max(0, va);
    const fb = Math.max(0, -(b.dir[0] * nx + b.dir[1] * ny)) * Math.max(0, vb);
    const sum = fa + fb + 1;
    const base = (hit - 35) * 0.045;

    // Chain Fire combo: burning bots ignite anyone they collide with
    if (a.burn > 0 && b.burn <= 0 && this.bots.some(o => o.combo('inferno'))) b.burn = Math.max(b.burn, 1.6);
    if (b.burn > 0 && a.burn <= 0 && this.bots.some(o => o.combo('inferno'))) a.burn = Math.max(a.burn, 1.6);

    for (const [me, it, f] of [[a, b, fa / sum], [b, a, fb / sum]]) {
      if (hit > 105 && f > 0.55 && it.safe <= 0 && !(it.shield > 0)) {
        it.stun = Math.max(it.stun, (0.25 + hit / 520) * (it.combo('juggernaut') ? 0.5 : 1));
        it.w = (Math.random() < 0.5 ? 1 : -1) * rnd(7, 13);
        it.safe = 0.55;
        if (me.combo('juggernaut') && hit > 115) {
          this.say('stomp', { b: me });
          this.shove(me, it, 95);
        }
      }
      this.hurt(it, base * (0.3 + f) * me.ram * (me.boost > 0 || me.jump > 0 ? 1.8 : 1), 'ram', me);
      if (me.kind === 'ram') {
        // Relentless plough stays pushing forward on collisions
        me.plan = 'line';
      }
    }
  }

  runGadgets(b, e, dt) {
    if (b.burn > 0) {
      b.burn -= dt;
      b.burnT -= dt;
      if (b.burnT <= 0) {
        b.burnT = 0.42;
        this.hurt(b, 2.2, 'burn');
        if (b.out) return;
      }
    }

    b.calm += dt;
    if (b.calm > 3 && b.lv('repair')) {
      b.hp = Math.min(b.max, b.hp + 1.8 * b.lv('repair') * dt);
    }

    if (!e || b.heldBy || b.stun > 0 || b.over > 0 || b.z > 4) return;
    const t = b.timers;
    const ex = e.x - b.x;
    const ey = e.y - b.y;
    const far = Math.hypot(ex, ey) || 1;
    const nearBots = dist => this.bots.filter(o => o !== b && !o.out && Math.hypot(o.x - b.x, o.y - b.y) < dist);

    // Nail gun: real projectile instead of hitscan
    if (b.lv('nail') && t.nail <= 0 && far > 45 && far < 250) {
      t.nail = rnd(2.0, 2.9);
      const speed = 420;
      this.shots.push({
        owner: b,
        x: b.x + (ex / far) * 18,
        y: b.y + (ey / far) * 18,
        vx: (ex / far) * speed,
        vy: (ey / far) * speed,
        dmg: 4 + 3 * b.lv('nail'),
        life: 0.75,
      });
      this.say('nail', { b, e });
    }

    // Flame jet
    if (b.lv('flame') && t.flame <= 0 && far < 88 && (b.dir[0] * ex + b.dir[1] * ey) / far > 0.72) {
      t.flame = 0.35;
      this.say('flame', { b });
      e.burn = Math.max(e.burn, 0.9 + 0.9 * b.lv('flame'));
    }

    // Big magnet (+ Magnet Slam combo briefly roots pulled rivals)
    if (b.lv('pull') && t.pull <= 0 && nearBots(180).length) {
      t.pull = 8.5 - 1.4 * b.lv('pull');
      this.say('pull', { b });
      const pullForce = 195;
      for (const o of nearBots(180)) {
        const x = b.x - o.x;
        const y = b.y - o.y;
        const l = Math.hypot(x, y) || 1;
        o.vx += (x / l) * (pullForce / o.mass);
        o.vy += (y / l) * (pullForce / o.mass);
        o.stun = Math.max(o.stun, b.combo('vortex') ? 0.58 : 0.28);
      }
    }

    // Mine layer
    if (b.lv('layer') && t.layer <= 0) {
      t.layer = 11.5 - 1.8 * b.lv('layer');
      const [x, y] = insideArena(this.arena, b.x - b.dir[0] * 36, b.y - b.dir[1] * 36, 14);
      this.things.push({ id: ++this.ids, k: 'mine', x, y, t: 0.7 });
    }

    // Air horn: disrupts windups and shoves nearby rivals
    if (b.lv('horn') && t.horn <= 0 && nearBots(120).length) {
      t.horn = 10 - 1.8 * b.lv('horn');
      this.say('horn', { b });
      for (const o of nearBots(140)) {
        o.wind = 0;
        this.shove(b, o, 95 + 15 * b.lv('horn'));
      }
      this.releaseHold(b);
    }

    // Side jets: sidestep incoming windups (+ Jet Cycle combo shaves 1s off cooldown)
    if (b.lv('jets') && t.jets <= 0 && nearBots(75).some(o => o.wind > 0)) {
      t.jets = 5.0 - 0.9 * b.lv('jets');
      const side = Math.random() < 0.5 ? 1 : -1;
      const dx = (-ey / far) * side;
      const dy = (ex / far) * side;
      b.vx = dx * 215;
      b.vy = dy * 215;
      b.safe = Math.max(b.safe, 0.3);
      if (b.combo('overclock')) {
        b.cd = Math.max(0, b.cd - 1.0);
        if (b.kind === 'spin' || b.kind === 'flip') b.rpm = Math.min(1, b.rpm + 0.35);
      }
      this.say('dash', { b, dx, dy });
    }

    // Stuck throttle wild card
    if (b.wild === 'turbo' && t.turbo <= 0) {
      t.turbo = 5;
      b.boost = 1.6;
      this.say('use', { b, k: 'boost' });
    }
  }

  stepShots(dt) {
    this.shots = this.shots.filter(s => {
      s.life -= dt;
      if (s.life <= 0) return false;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Arena wall or pillar hit
      const [ix, iy] = insideArena(this.arena, s.x, s.y, 4);
      if (ix !== s.x || iy !== s.y) return false;
      for (const p of this.arena.pillars) {
        if (Math.hypot(p[0] - s.x, p[1] - s.y) < p[2] + 2) return false;
      }

      // Bot hit
      for (const b of this.bots) {
        if (b === s.owner || b.out || b.z > 16) continue;
        if (Math.hypot(b.x - s.x, b.y - s.y) < BODY_RADIUS + 2) {
          this.hurt(b, s.dmg, 'nail', s.owner);
          return false;
        }
      }
      return true;
    });
  }

  hitWall(b, nx, ny, isPillar) {
    const fast = b.vx * nx + b.vy * ny;
    if (fast <= 0) return;
    const bounce = b.isTop && isPillar ? 2.1 : 1.7;
    b.vx -= nx * fast * bounce;
    b.vy -= ny * fast * bounce;
    if (fast > 95) {
      this.say('wall', { b, x: b.x + nx * BODY_RADIUS, y: b.y + ny * BODY_RADIUS, fast });
      this.hurt(b, (fast - 80) * 0.03, 'wall');
    }
  }

  move(b, dt) {
    if (b.fall) {
      const f = b.fall;
      f.t += dt;
      b.vz -= GRAVITY * 0.6 * dt;
      b.z += b.vz * dt;
      const k = Math.min(1, dt * 7);
      b.x += (f.h[0] - b.x) * k;
      b.y += (f.h[1] - b.y) * k;
      b.tum += b.vt * dt;
      b.yaw += b.w * dt;
      if (b.z < -90 && !f.gone) {
        f.gone = true;
        this.say('gone', { b });
      }
      return;
    }

    if (b.heldBy) return;

    if (b.z <= 0) {
      const [gx, gy] = floorSlope(this.arena, b.x, b.y);
      b.vx += gx * dt;
      b.vy += gy * dt;
    }

    const wasHill = this.arena.hill ? Math.hypot(b.x, b.y) / this.arena.hill.r : 0;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.yaw += b.w * dt;

    // Ramp launch over central hill crest
    if (this.arena.hill && b.z <= 0 && !b.dead && !b.over && !b.hold) {
      const nowHill = Math.hypot(b.x, b.y) / this.arena.hill.r;
      const spd = Math.hypot(b.vx, b.vy);
      if (wasHill < 0.4 && nowHill >= 0.4 && spd > 72) {
        b.vz = 55 + Math.min(110, spd * 0.5);
        b.z = 1;
        b.vt = 0;
        b.jump = 1;
        this.say('jump', { b });
      }
    }

    b.jump = Math.max(0, b.jump - dt);
    if (b.dead) {
      b.vx *= 1 - 2 * dt;
      b.vy *= 1 - 2 * dt;
      b.w *= 1 - 2 * dt;
    }

    if (b.z > 0 || b.vz > 0) {
      b.vz -= GRAVITY * dt;
      b.z += b.vz * dt;
      b.tum += b.vt * dt;
      if (b.z <= 0) {
        const impact = -b.vz;
        b.z = 0;
        b.vz = 0;
        b.vt = 0;
        const half = Math.round(b.tum / Math.PI);
        b.tum = (Math.abs(half) % 2) * Math.PI;
        if (!this.checkHole(b)) {
          this.say('land', { b, fast: impact });
          if (b.flung) {
            this.hurt(b, impact * 0.02, 'land');
            b.stun = Math.max(b.stun, 0.25);
          }
          if (b.tum && !b.dead) b.over = 0.9;
        }
        b.flung = false;
      }
    }

    // Walls (including Closing Walls escalation)
    const shrinkX = this.wallShrink || 0;
    const shrinkY = shrinkX * (this.arena.ay / Math.max(1, this.arena.ax));
    const [ix, iy] = this.arena.round
      ? insideArena(this.arena, b.x, b.y, BODY_RADIUS)
      : [
          clamp(b.x, -this.arena.ax + BODY_RADIUS + shrinkX, this.arena.ax - BODY_RADIUS - shrinkX),
          clamp(b.y, -this.arena.ay + BODY_RADIUS + shrinkY, this.arena.ay - BODY_RADIUS - shrinkY),
        ];
    if (this.arena.round) {
      if (ix !== b.x || iy !== b.y) {
        const l = Math.hypot(ix, iy) || 1;
        b.x = ix;
        b.y = iy;
        this.hitWall(b, ix / l, iy / l, false);
      }
    } else {
      if (ix !== b.x) {
        b.x = ix;
        this.hitWall(b, Math.sign(ix), 0, false);
        if (shrinkX > 10 && !b.dead) this.hurt(b, 4.5 * dt, 'wall');
      }
      if (iy !== b.y) {
        b.y = iy;
        this.hitWall(b, 0, Math.sign(iy), false);
        if (shrinkY > 10 && !b.dead) this.hurt(b, 4.5 * dt, 'wall');
      }
    }

    // Pillars
    for (const [px, py, pr] of this.arena.pillars) {
      const nx = px - b.x;
      const ny = py - b.y;
      const d = Math.hypot(nx, ny) || 1;
      if (d < pr + BODY_RADIUS) {
        b.x = px - (nx / d) * (pr + BODY_RADIUS);
        b.y = py - (ny / d) * (pr + BODY_RADIUS);
        this.hitWall(b, nx / d, ny / d, true);
      }
    }

    // Floor saws
    if (b.z < 4 && !b.dead) {
      this.saws.forEach(([sx0, sy0], i) => {
        const dx = b.x - sx0 - sawOffsetX(i, this.t);
        const dy = b.y - sy0;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 25 || b.sawed > 0) return;
        b.sawed = 0.75;
        b.vx = (dx / d) * 130 * b.weak;
        b.vy = (dy / d) * 130 * b.weak;
        b.w = rnd(-12, 12);
        b.stun = Math.max(b.stun, 0.35);
        this.say('saw', { b, x: b.x - dx / 2, y: b.y - dy / 2 });
        this.hurt(b, 9, 'saw');
      });
    }

    if (b.z <= 0 && !b.dead) this.checkHole(b);
  }

  // Honest pit physics: rim grip resists slow accidental drifts, while hard pushes/flips always score
  checkHole(b) {
    if (this.done) return false;
    const [h, d] = this.nearHole(b.x, b.y);
    if (d > this.r * 0.85) return false;

    const speed = Math.hypot(b.vx, b.vy);
    const onRim = d > this.r * 0.45;
    const gripFactor = b.slipDebuff > 0 ? 0.4 : b.grip;
    if (!b.dropped && !b.flung && b.stun <= 0 && b.over <= 0 && onRim && speed < (b.isTop ? 140 : 80) * gripFactor) {
      const l = d || 1;
      b.vx = ((b.x - h[0]) / l) * 85;
      b.vy = ((b.y - h[1]) / l) * 85;
      return false;
    }

    this.releaseHold(b);
    if (b.hooks > 0) {
      b.hooks--;
      const l = Math.hypot(h[0], h[1]) || 1;
      b.vz = 175;
      b.z = 1;
      b.vx = (-h[0] / l) * 110;
      b.vy = (-h[1] / l) * 110;
      b.vt = 0;
      b.tum = 0;
      b.over = 0;
      b.dropped = false;
      b.safe = 1.0;
      this.say('hook', { b, x: h[0], y: h[1] });
      return true;
    }

    b.fall = { h, t: 0, gone: false };
    b.vz = Math.min(b.vz, -10);
    b.vt = rnd(-5, 5);
    b.w = rnd(-6, 6);
    this.knockout(b, 'hole');
    return true;
  }

  stepLoot(dt) {
    // Spawn gold wild-card crate in career mode
    if (this.isCareer && !this.carded && this.t > this.goldAt && !this.crates.some(c => c.gold)) {
      this.goldAt = 1e9;
      for (let i = 0; i < 40; i++) {
        const x = rnd(-this.arena.ax * 0.6, this.arena.ax * 0.6);
        const y = rnd(-this.arena.ay * 0.6, this.arena.ay * 0.6);
        if (floorLift(this.arena, x, y)) continue;
        if (this.arena.pillars.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 34)) continue;
        if (this.nearHole(x, y)[1] < this.r + 34) continue;
        this.crates.push({ id: ++this.ids, x, y, z: 170, k: 'mine', gold: true });
        this.say('gold', { x, y });
        break;
      }
    }

    // Spawn Scrap Crates (Career) or regular crates (Quick Bots / Tops)
    if (this.opt.crates && (this.crateT -= dt) <= 0) {
      this.crateT = rnd(6.5, 9.5);
      if (this.crates.length < Math.max(1, this.bots.length - 2)) {
        for (let i = 0; i < 30; i++) {
          const x = rnd(-this.arena.ax + 45, this.arena.ax - 45);
          const y = rnd(-this.arena.ay + 40, this.arena.ay - 40);
          if (insideArena(this.arena, x, y, 40)[0] !== x) continue;
          if (floorLift(this.arena, x, y)) continue;
          if (this.arena.pillars.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 34)) continue;
          if (this.nearHole(x, y)[1] < this.r + 34) continue;
          if (this.saws.some(s => Math.abs(s[0] - x) < 65 && Math.abs(s[1] - y) < 34)) continue;
          if (this.bots.some(b => Math.hypot(b.x - x, b.y - y) < 60)) continue;
          this.crates.push({ id: ++this.ids, x, y, z: 170, k: this.isCareer ? 'scrap' : pickOf(ITEM_KEYS), gold: false });
          break;
        }
      }
    }

    this.crates = this.crates.filter(c => {
      if (c.z > 0 && (c.z -= 150 * dt) <= 0) {
        c.z = 0;
        this.say('crate', c);
      }
      if (c.z > 6 || c.gold) return true;
      const b = this.bots.find(o => !o.out && !o.heldBy && o.z < 8 && (c.k === 'scrap' || !o.item) && Math.hypot(o.x - c.x, o.y - c.y) < 27);
      if (!b) return true;
      if (c.k === 'scrap') {
        b.scrapPicked += 3;
        b.hp = Math.min(b.max, b.hp + 5);
        this.say('scrap', { b, amount: 3 });
      } else {
        b.item = c.k;
        b.itemT = 0;
        this.say('pickup', { b, k: c.k });
      }
      return false;
    });

    // Gold wild-card crate trigger
    if (this.isCareer && !this.carded) {
      const gold = this.crates.find(c => c.gold && c.z < 6);
      const who = gold && this.bots.find(o => !o.out && !o.heldBy && Math.hypot(o.x - gold.x, o.y - gold.y) < 28);
      if (who || this.t > 32) {
        this.carded = true;
        this.wildNow = true;
        this.crates = this.crates.filter(q => !q.gold);
        if (who) this.say('pickup', { b: who, k: 'wild' });
      }
    }

    // Mines & oil slicks
    this.things = this.things.filter(m => {
      m.t -= dt;
      if (m.k === 'oil') {
        for (const b of this.bots) {
          if (!b.out && b.z < 1 && Math.hypot(b.x - m.x, b.y - m.y) < 30 && !(b.shield > 0)) {
            if (b.slick <= 0) this.say('slip', { b });
            b.slick = 0.35;
          }
        }
        return m.t > 0;
      }
      if (m.t > 0 || !this.bots.some(b => !b.out && b.z < 8 && Math.hypot(b.x - m.x, b.y - m.y) < 25)) return true;
      this.say('bang', { x: m.x, y: m.y });
      for (const b of this.bots) {
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const d = Math.hypot(dx, dy) || 1;
        if (b.out || d > 52) continue;
        this.launch(b, (dx / d) * 95 * b.weak, (dy / d) * 95 * b.weak, 150, 2);
        this.hurt(b, 12, 'mine');
        b.safe = Math.max(b.safe, 0.7);
      }
      return false;
    });
  }

  useItem(b) {
    if (!b.item || b.out || b.heldBy || this.done) return false;
    const k = b.item;
    const [dx, dy] = b.isTop
      ? [b.vx / (Math.hypot(b.vx, b.vy) || 1), b.vy / (Math.hypot(b.vx, b.vy) || 1)]
      : b.dir;
    const [x, y] = insideArena(this.arena, b.x - dx * 36, b.y - dy * 36, 14);
    b.item = null;
    this.say('use', { b, k });

    if (k === 'mine') this.things.push({ id: ++this.ids, k, x, y, t: 0.7 });
    else if (k === 'oil') this.things.push({ id: ++this.ids, k, x, y, t: 10 });
    else if (k === 'shield') b.shield = 4;
    else if (k === 'boost') {
      b.boost = 2.4;
      if (b.isTop) b.charges = b.most + 1;
      else {
        b.plan = 'charge';
        b.planT = 2.4;
      }
    } else if (k === 'zap') {
      for (const e of this.bots) {
        if (e !== b && !e.out && Math.hypot(e.x - b.x, e.y - b.y) < 130 && !(e.shield > 0)) {
          this.releaseHold(e);
          e.stun = Math.max(e.stun, 1.0);
          e.wind = 0;
          if (e.kind === 'spin') e.rpm *= 0.35;
          this.say('zapped', { b: e });
          this.hurt(e, 6, 'zap', b);
        }
      }
    }
    return true;
  }

  // Pure auto-battler: every bot uses picked-up crates intelligently
  autoUseItem(b, dt) {
    if (!b.item) return;
    b.itemT += dt;
    const e = b.mark;
    if (!e || b.itemT < 0.55) return;
    const far = Math.hypot(e.x - b.x, e.y - b.y);
    const k = b.item;
    const shouldUse =
      k === 'shield' ? (far < 72 && (e.ready || e.isTop)) || b.left < 0.32
      : k === 'boost' ? b.ready !== false && far > 55
      : k === 'zap' ? far < 105 && !e.stun
      : (far < 95 && b.itemT > 1.1) || b.itemT > 4.5;
    if (shouldUse) this.useItem(b);
  }

  // Wild cards (Career mode)
  wildOptionsFor(b) {
    if (b.out) return ['none'];
    return Object.keys(WILD_CARDS)
      .map(k => [Math.random(), k])
      .sort((a, b) => a[0] - b[0])
      .slice(0, 3)
      .map(v => v[1]);
  }

  playWildCard(b, key) {
    if (b.out || !WILD_CARDS[key]) return;
    b.wild = key;
    const rivals = this.bots.filter(o => o !== b && !o.out);
    const healthiest = rivals.slice().sort((p, q) => q.hp - p.hp)[0];
    this.say('card', { b, n: WILD_CARDS[key][0] });

    if (key === 'hatch') b.hooks++;
    else if (key === 'huge') {
      b.max += 28;
      b.hp += 28;
      b.mass += 0.38;
      b.top *= 0.93;
    } else if (key === 'bounty' && healthiest) {
      healthiest.bounty = true;
    } else if (key === 'rain') {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.random() * 0.4;
        const [x, y] = insideArena(this.arena, Math.cos(a) * 95, Math.sin(a) * 75, 20);
        this.things.push({ id: ++this.ids, k: 'mine', x, y, t: 1.2 });
      }
    } else if (key === 'emp') {
      for (const o of rivals) {
        if (Math.hypot(o.x - b.x, o.y - b.y) < 170) {
          o.stun = Math.max(o.stun, 1.1);
          o.wind = 0;
          this.releaseHold(o);
          this.say('zapped', { b: o });
        }
      }
    } else if (key === 'copy') {
      b.ups = { ...b.ups };
      for (const o of rivals) {
        const g = o.gadgets.filter(q => !b.lv(q));
        if (g.length) b.ups[pickOf(g)] = 1;
      }
    }
  }

  playAllWildCards(picks) {
    this.wildNow = false;
    this.bots.forEach((b, i) => {
      const k = picks?.[i] || this.wildOptionsFor(b)[0];
      this.playWildCard(b, k);
    });
  }
}

class TopFight extends Fight {
  hurt(b, d, why) {
    if (b.out || this.done) return;
    if (why !== 'tick' && b.shield > 0) {
      this.say('block', { b });
      return;
    }
    const mult = why === 'tick' || why === 'ram' ? 1 : 0.8;
    b.hp = Math.max(0, b.hp - d * this.opt.damage * mult);
    if (why !== 'tick') {
      b.white = 0.09;
      this.say('hurt', { b, d, why });
    }
    if (b.hp <= 0) this.knockout(b, 'topple');
  }

  dash(b, x, y) {
    if (b.charges < 1 || b.out || b.z > 2 || this.done) return false;
    const dx = x - b.x;
    const dy = y - b.y;
    const l = Math.hypot(dx, dy);
    if (l < 3) return false;
    b.charges--;
    b.vx = b.vx * 0.15 + (dx / l) * b.dashV;
    b.vy = b.vy * 0.15 + (dy / l) * b.dashV;
    b.dash = 0.42;
    b.stun = 0;
    b.cut = null;
    if (b.kind === 'magnet') b.pull = 0.55;
    this.say('dash', { b, dx: dx / l, dy: dy / l });
    return true;
  }

  drive(b, e, dt) {
    if (b.fall) return;
    b.dash = Math.max(0, b.dash - dt);
    b.prec += dt * 6 * b.way;
    b.lean += ((b.dead ? 0.62 : 0.05 + 0.4 * (1 - b.left) ** 2 + Math.min(0.4, b.stun * 0.5)) - b.lean) * Math.min(1, dt * 5);
    b.w = b.dead ? b.w * (1 - 1.6 * dt) : b.way * (9 + 25 * b.left);
    if (b.dead) return;

    if (b.pull > 0) {
      b.pull -= dt;
      for (const o of this.bots) {
        if (o !== b && !o.out && !(o.shield > 0)) {
          const px = b.x - o.x;
          const py = b.y - o.y;
          const l = Math.hypot(px, py) || 1;
          if (l < 150) {
            o.vx += ((px / l) * 520 * dt) / o.mass;
            o.vy += ((py / l) * 520 * dt) / o.mass;
          }
        }
      }
    }

    if (b.charges < b.most) {
      b.charges = Math.min(b.most, b.charges + (dt / b.every) * (this.opt.dashes ?? 1) * (b.fired ? 1.3 : 1));
    }
    if (!this.done) this.hurt(b, b.kit.tire * dt, 'tick');
    if (b.z > 0) return;

    const size = Math.min(this.arena.ax, this.arena.ay);
    const d = Math.hypot(b.x, b.y) || 1;
    const ux = b.x / d;
    const uy = b.y / d;
    const ring = size * (b.kit.ring + 0.13 * Math.sin(this.t * 0.8 + b.phase));
    const v = b.speed * (0.6 + 0.4 * b.left);
    const pull = clamp((ring - d) * 2.2, -170, 170);
    const k = Math.min(1, dt * (b.slick > 0 ? 0.3 : b.dash > 0 ? 0.7 : b.stun > 0 ? 0.8 : 2.6));

    let wx = -uy * v * b.way + ux * pull;
    let wy = ux * v * b.way + uy * pull;
    if (e && (b.kind === 'leech' || b.kind === 'dodger')) {
      const px = e.x - b.x;
      const py = e.y - b.y;
      const l = Math.hypot(px, py) || 1;
      const m = b.kind === 'leech' ? 45 : l < 110 ? -70 : 0;
      wx += (px / l) * m;
      wy += (py / l) * m;
    }
    b.vx += (wx - b.vx) * k;
    b.vy += (wy - b.vy) * k;

    // Gentle slope near holes
    const [h, hd] = this.nearHole(b.x, b.y);
    if (hd < this.r + 22) {
      b.vx += ((h[0] - b.x) / hd) * 140 * dt;
      b.vy += ((h[1] - b.y) / hd) * 140 * dt;
    }

    // Pure auto-battler dash AI for all tops
    if (this.done) return;
    b.think -= dt;
    if (b.charges < 1) return;

    const inward = (b.vx * (h[0] - b.x) + b.vy * (h[1] - b.y)) / (hd || 1);
    if (hd < this.r + 24 && inward > 45 && Math.random() < dt * 5) {
      this.dash(b, b.x * 0.1, b.y * 0.1);
      return;
    }

    if (b.think > 0 || !e || e.z > 0) return;
    const nextThink = () => b.kit.think * rnd(0.8, 1.45);
    const crate = !b.item && this.crates.find(c => c.z < 6 && Math.hypot(c.x - b.x, c.y - b.y) < 95);
    if (crate && Math.random() < 0.5) {
      this.dash(b, crate.x, crate.y);
      b.think = nextThink();
      return;
    }

    const ex = e.x + e.vx * 0.28;
    const ey = e.y + e.vy * 0.28;
    const far = Math.hypot(ex - b.x, ey - b.y);
    const [q, qd] = this.nearHole(ex, ey);
    const aligned = ((ex - b.x) * (q[0] - ex) + (ey - b.y) * (q[1] - ey)) / (far * qd || 1);
    if (far < 205 && (b.kind === 'dodger' ? far < 95 : aligned > 0.72 || b.think < -1.1)) {
      this.dash(b, ex + rnd(-12, 12), ey + rnd(-12, 12));
      b.think = nextThink();
    }
  }

  collide(a, b) {
    if (a.out || b.out || Math.abs(a.z - b.z) > 12) return;
    let nx = b.x - a.x;
    let ny = b.y - a.y;
    const d = Math.hypot(nx, ny) || 1;
    if (d > BODY_RADIUS * 2) return;

    for (const [me, it] of [[a, b], [b, a]]) {
      if (me.kind === 'dodger' && me.dash > 0) {
        if (me.cut !== it) {
          me.cut = it;
          this.say('slice', { b: me, e: it });
          this.hurt(it, 9 * me.ram, 'slice');
        }
        return;
      }
    }

    nx /= d;
    ny /= d;
    const push = (BODY_RADIUS * 2 - d) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;

    const hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (hit <= 0) return;

    const da = a.dash > 0;
    const db = b.dash > 0;
    const impulse = (1.8 * hit + 70) / (1 / a.mass + 1 / b.mass);

    for (const [me, it, s, mine, his] of [[a, b, 1, da, db], [b, a, -1, db, da]]) {
      const k = (impulse / it.mass) * it.weak * 1.1 * me.ram * (mine && !his ? 1.25 : his && !mine ? 0.55 : 1) * (it.shield > 0 ? 0.3 : 1);
      const dmg = ((1.2 + hit * 0.013) * me.ram * (mine ? 1.3 : 1)) / Math.sqrt(it.mass);
      it.vx += nx * s * k - ny * s * me.way * 26;
      it.vy += ny * s * k + nx * s * me.way * 26;
      it.stun = Math.max(it.stun, 0.16 + k / 700);
      this.hurt(it, dmg, 'ram');

      if (mine && me.kind === 'leech' && !me.out && !(it.shield > 0)) {
        this.hurt(it, 3, 'steal');
        me.hp = Math.min(me.max, me.hp + 3.5);
        this.say('steal', { b: me, e: it });
      }
      if (mine && me.kind === 'boulder') {
        this.say('stomp', { b: me });
        for (const o of this.bots) {
          const ox = o.x - me.x;
          const oy = o.y - me.y;
          const l = Math.hypot(ox, oy) || 1;
          if (o === me || o.out || l > 105 || o.shield > 0) continue;
          const p = (95 * o.weak) / o.mass;
          o.vx += (ox / l) * p;
          o.vy += (oy / l) * p;
          o.stun = Math.max(o.stun, 0.3);
        }
      }
    }

    a.dash = 0;
    b.dash = 0;
    this.say('clash', { x: a.x + nx * BODY_RADIUS, y: a.y + ny * BODY_RADIUS, hit: hit + 25, nx, ny });
  }
}

function createFight(mode, arenaKey, seats, opt = DEFAULT_OPTIONS, say = () => {}) {
  const arena = getArena(arenaKey);
  const isTop = mode === 'tops';
  const isCareer = mode === 'career';
  const bots = seats.map((s, i) => {
    const b = isTop
      ? new Top(s.kind, s.ups, i, seats.length, arena)
      : new Bot(s.kind, s.ups, i, seats.length, arena, isCareer);
    b.cpu = !!s.cpu;
    b.alt = seats.findIndex(o => o.kind === s.kind) < i;
    b.pair = seats.slice(0, i).filter(o => o.kind === s.kind).length;
    b.c = BOTS[s.kind][b.alt ? 'alt' : 'c'];
    if (s.weights) b.weights = s.weights;
    if (s.locked) b.locked = s.locked;
    return b;
  });
  return isTop
    ? new TopFight(bots, arena, opt, say, false)
    : new Fight(bots, arena, opt, say, isCareer);
}
