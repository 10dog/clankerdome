// Career economy, 4-slot hardware + AI Habits helpers, and combo-aware CPU shopper.
// Depends on data.js being loaded first.

function defaultWeights() {
  const w = {};
  for (const k of TACTIC_KEYS) w[k] = 1.0;
  return w;
}

function createRig(scrap = 0) {
  return {
    scrap,
    ups: {},
    offers: [],
    weights: defaultWeights(),
    locked: {}, // locked tactic weights won't drift during fights
  };
}

function maxPartLevel(key) {
  const p = PARTS[key];
  return p?.slot === 'brain' || p?.convertsTo ? 1 : 3;
}

function activeCombos(ups) {
  return COMBOS.filter(c => c.check(ups));
}

function hasCombo(ups, id) {
  const c = COMBOS.find(x => x.id === id);
  return c ? !!c.check(ups) : false;
}

function partInSlot(ups, slot) {
  return Object.keys(ups).find(k => PARTS[k]?.slot === slot) || null;
}

function partCost(rig, key) {
  const p = PARTS[key];
  if (!p) return 99;
  // Duplicate upgrade costs slightly less than a fresh part
  return rig.ups[key] ? Math.max(4, p.cost - 1) : p.cost;
}

function shopTierForHeat(heat = 1) {
  return heat <= 1 ? 1 : heat <= 2 ? 2 : 3;
}

function rollShopOffers(kind, rig, count = 4, maxTier = 3) {
  const eligible = Object.keys(PARTS).filter(k => {
    const p = PARTS[k];
    if ((p.tier || 1) > maxTier) return false;
    if (p.only && p.only !== kind) return false;
    const lv = rig.ups[k] || 0;
    return lv < maxPartLevel(k);
  });

  // Weight toward duplicates (upgrades), current tier, and empty slots
  const scored = eligible.map(k => {
    const p = PARTS[k];
    let w = Math.random();
    if (rig.ups[k]) w += 0.4;
    if (!partInSlot(rig.ups, p.slot)) w += 0.25;
    if ((p.tier || 1) === maxTier) w += 0.18;
    return [w, k];
  }).sort((a, b) => b[0] - a[0]).map(v => v[1]);

  // Stock Rig gets 3 Primary Weapon choices + 1 basic chassis/drive part
  if (kind === 'stock') {
    const convs = eligible.filter(k => PARTS[k].convertsTo).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(v => v[1]).slice(0, 3);
    const general = scored.filter(k => !PARTS[k].convertsTo);
    return [...new Set([...convs, ...general])].slice(0, count);
  }

  // Guarantee at least one class weapon mod once Tier 2+ is unlocked
  const ownWeapon = eligible.find(k => PARTS[k].only === kind && (!rig.ups[k] || rig.ups[k] < 3));
  return [...new Set([ownWeapon, ...scored])].filter(Boolean).slice(0, count);
}

// Buying a duplicate upgrades it; buying a new part in a full slot replaces (and refunds 50% scrap)
// Returns { ok, convertedTo } if a Stock Rig bolted on a primary weapon kit
function buyShopPart(rig, key) {
  const p = PARTS[key];
  const cost = partCost(rig, key);
  if (!p || rig.scrap < cost || !rig.offers.includes(key)) return false;

  rig.scrap -= cost;
  rig.offers = rig.offers.filter(q => q !== key);

  if (p.convertsTo) {
    // Primary weapon kit transforms the blank chassis without filling its weapon-mod slot
    rig.offers = rig.offers.filter(q => !PARTS[q]?.convertsTo);
    return { ok: true, convertedTo: p.convertsTo };
  }

  if (rig.ups[key]) {
    rig.ups[key] = Math.min(maxPartLevel(key), rig.ups[key] + 1);
    return { ok: true };
  }

  const existing = partInSlot(rig.ups, p.slot);
  if (existing) {
    const refund = Math.max(2, Math.floor(PARTS[existing].cost * 0.5));
    rig.scrap += refund;
    delete rig.ups[existing];
  }
  rig.ups[key] = 1;
  return { ok: true };
}

function sellEquippedPart(rig, key) {
  const p = PARTS[key];
  if (!p || !rig.ups[key]) return false;
  const lv = rig.ups[key];
  const refund = Math.max(2, Math.floor(p.cost * 0.5 * lv));
  rig.scrap += refund;
  delete rig.ups[key];
  return true;
}

function sanitizeBuild(rawUps, kind) {
  const out = {};
  if (!rawUps || typeof rawUps !== 'object') return out;
  const usedSlots = new Set();
  for (const k of Object.keys(PARTS)) {
    const lv = Math.floor(Number(rawUps[k]));
    const p = PARTS[k];
    if (lv > 0 && (!p.only || p.only === kind) && !usedSlots.has(p.slot)) {
      out[k] = Math.min(maxPartLevel(k), lv);
      usedSlots.add(p.slot);
    }
  }
  return out;
}

function previewStats(kind, ups) {
  const q = BOT_STATS[kind] || BOT_STATS.flip;
  const n = k => ups[k] || 0;
  const hp = Math.round(q.hp + 24 * n('plate') + (n('plate') ? 8 : 0) - (n('light') ? 14 : 0));
  const mass = +(q.mass + 0.16 * n('plate') + 0.28 * n('tracks')).toFixed(2);
  const speed = Math.round(q.top * (1 + 0.11 * n('motor') + 0.09 * n('light') - (n('tracks') ? 0.06 : 0)));
  const combos = activeCombos(ups);
  return { hp, mass, speed, combos };
}

// Summarize top learned habits from a bot's bandit tactic weights
function summarizeHabits(weights = {}, locked = {}) {
  const list = [];
  for (const k of TACTIC_KEYS) {
    const w = weights[k] ?? 1.0;
    const diff = w - 1.0;
    if (Math.abs(diff) >= 0.12 || locked[k]) {
      list.push({
        key: k,
        weight: w,
        locked: !!locked[k],
        dir: diff >= 0 ? 'high' : 'low',
        text: diff >= 0 ? TACTICS[k].high : TACTICS[k].low,
        strength: Math.abs(diff),
      });
    }
  }
  return list.sort((a, b) => (b.locked ? 1 : 0) - (a.locked ? 1 : 0) || b.strength - a.strength).slice(0, 3);
}

function partChoiceScore(kind, rig, key) {
  const p = PARTS[key];
  if (!p) return 0;
  let score = 10;
  if (rig.ups[key]) score += 16; // loves upgrading equipped parts
  if (p.only === kind) score += 12;
  if (!partInSlot(rig.ups, p.slot)) score += 10;
  // Check if buying this completes a mechanical combo
  const test = { ...rig.ups, [key]: (rig.ups[key] || 0) + 1 };
  if (activeCombos(test).length > activeCombos(rig.ups).length) score += 18;
  return score + Math.random() * 4;
}

function runCpuShop(seat, maxTier = 3) {
  const rig = (seat.rig ||= createRig());
  rig.ups = seat.ups;
  rig.offers = rollShopOffers(seat.kind, rig, 4, maxTier);

  for (let step = 0; step < 8; step++) {
    const affordable = rig.offers
      .filter(k => partCost(rig, k) <= rig.scrap)
      .filter(k => PARTS[k].convertsTo || rig.ups[k] || !partInSlot(rig.ups, PARTS[k].slot) || activeCombos({ ...rig.ups, [k]: 1 }).length > activeCombos(rig.ups).length)
      .sort((a, b) => (PARTS[b].convertsTo ? 50 : partChoiceScore(seat.kind, rig, b)) - (PARTS[a].convertsTo ? 50 : partChoiceScore(seat.kind, rig, a)));
    if (affordable.length) {
      const res = buyShopPart(rig, affordable[0]);
      if (res?.convertedTo) seat.kind = res.convertedTo;
      continue;
    }
    if (rig.scrap >= 7) {
      rig.scrap -= 2;
      rig.offers = rollShopOffers(seat.kind, rig, 4, maxTier);
      continue;
    }
    break;
  }
}

function formatPartList(ups) {
  const items = Object.keys(ups)
    .filter(k => PARTS[k])
    .map(k => PARTS[k].name + (ups[k] > 1 ? ` Lv.${ups[k]}` : ''));
  return items.length ? items.join(', ') : 'Stock chassis';
}

// ---------- 8-Bot Battlegrounds Tournament Engine ----------
const BG_START_LIVES = 40;
const BG_PLACE_DMG = [0, 6, 11, 16]; // 1st = 0, 2nd = -6, 3rd = -11, 4th = -16

const BG_PAINTS = ['gold', 'cyan', 'red', 'lime', 'pink', 'violet', 'orange', 'white'];

// Battlegrounds uses the two handcrafted arenas (The Pit & The Hill) with varied 30s heat events
function bgArenaForHeat(seed, heatIndex = 0) {
  const base = heatIndex % 2 === 0 ? ARENAS.pit : ARENAS.hill;
  const r = makeRng((seed * 7919 + heatIndex * 104729 + 31) >>> 0);
  const events = ['pits', 'house', 'walls'];
  const event = events[(heatIndex + Math.floor(r() * 3)) % 3];
  const houseKind = r() < 0.25 ? 'overlord' : 'clank';
  return { ...base, event, houseKind };
}

function createBattlegrounds(playerKind = 'flip', playerName = 'You', seed = Math.floor(Math.random() * 900000) + 100000) {
  const r = makeRng(seed);
  const names = BG_RIVAL_NAMES.slice().sort(() => r() - 0.5);
  const startScrap = 4; // you already drafted your Primary Weapon; 4 coins buys 1 Tier-1 part + 1 reroll
  const entrants = [
    {
      id: 0,
      name: playerName || 'You',
      kind: playerKind,
      paint: BG_PAINTS[0],
      cpu: false,
      lives: BG_START_LIVES,
      maxLives: BG_START_LIVES,
      wins: 0,
      eliminated: false,
      rig: createRig(startScrap),
      ups: {},
      weights: defaultWeights(),
      locked: {},
      lastDelta: 0,
    },
  ];
  for (let i = 1; i < 8; i++) {
    const k = ROBOT_KINDS[(i + Math.floor(r() * 5)) % ROBOT_KINDS.length];
    const entrant = {
      id: i,
      name: names[i - 1],
      kind: k,
      paint: BG_PAINTS[i % BG_PAINTS.length],
      cpu: true,
      lives: BG_START_LIVES,
      maxLives: BG_START_LIVES,
      wins: 0,
      eliminated: false,
      rig: createRig(startScrap),
      ups: {},
      weights: defaultWeights(),
      locked: {},
      lastDelta: 0,
    };
    runCpuShop(entrant, 1);
    entrants.push(entrant);
  }
  return {
    seed,
    heat: 1,
    entrants,
    arena: bgArenaForHeat(seed, 0),
    pods: [],
    lastSummary: [],
  };
}

function makeBgPods(bg) {
  const alive = bg.entrants.filter(e => !e.eliminated);
  if (alive.length <= 1) return [];
  const r = makeRng((bg.seed + bg.heat * 4099) >>> 0);
  const shuffled = alive.slice().sort(() => r() - 0.5);
  if (shuffled.length <= 4) return [shuffled];
  const half = Math.ceil(shuffled.length / 2);
  return [shuffled.slice(0, half), shuffled.slice(half)];
}

// Simulate an off-screen Battlegrounds pod headlessly so all 8 bots evolve realistically
function simulatePodHeadless(pod, arenaObj) {
  const seats = pod.map(e => ({
    kind: e.kind,
    ups: { ...e.ups },
    cpu: true,
    name: e.name,
    weights: e.weights,
    locked: e.locked,
  }));
  const f = createFight('career', arenaObj, seats, DEFAULT_OPTIONS, () => {});
  let t = 0;
  while (!f.done && t < 150) {
    f.step(1 / 30);
    t += 1 / 30;
  }
  const ranked = f.bots
    .map((b, i) => ({ entrant: pod[i], bot: b }))
    .sort((a, b) => {
      if (!a.bot.out && b.bot.out) return -1;
      if (a.bot.out && !b.bot.out) return 1;
      if (!a.bot.out && !b.bot.out) return b.bot.hp - a.bot.hp;
      return (b.bot.eliminatedAt || 0) - (a.bot.eliminatedAt || 0);
    });
  return ranked.map(x => ({ entrant: x.entrant, scrapPicked: x.bot.scrapPicked || 0 }));
}

function applyBgPodResults(bg, rankedEntries) {
  const notes = [];
  rankedEntries.forEach(({ entrant, scrapPicked }, placeIdx) => {
    const dmg = BG_PLACE_DMG[Math.min(placeIdx, BG_PLACE_DMG.length - 1)];
    entrant.lives = Math.max(0, entrant.lives - dmg);
    entrant.lastDelta = -dmg;
    if (placeIdx === 0) entrant.wins++;
    if (entrant.lives <= 0) entrant.eliminated = true;

    const earn = (placeIdx === 0 ? 7 : 6) + (scrapPicked || 0);
    entrant.rig.scrap += earn;
    if (entrant.cpu && !entrant.eliminated) {
      entrant.rig.ups = entrant.ups;
      runCpuShop(entrant, shopTierForHeat(bg.heat + 1));
    }
    notes.push(entrant.eliminated ? `${entrant.name} ELIMINATED!` : `${entrant.name}: #${placeIdx + 1}${dmg ? ` (-${dmg}♥)` : ' (WIN)'}`);
  });
  return notes;
}
