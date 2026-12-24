// Headless balance test runner: node sim-check.js [matches]
// Tests Quick Bots, Spinning Tops, and Career (2-bot and 4-bot lobbies) without DOM/WebGL.

const vm = require('vm');
const fs = require('fs');
const path = require('path');

const load = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
vm.runInThisContext(
  load('src/data.js') + '\n' +
  load('src/career.js') + '\n' +
  load('src/sim.js') + '\n' +
  'globalThis.G = { MODES, ARENAS, DEFAULT_OPTIONS, ROBOT_KINDS, TOP_KINDS, PARTS, WILD_CARDS, createFight, createRig, runCpuShop };'
);

const { MODES, ARENAS, DEFAULT_OPTIONS, ROBOT_KINDS, PARTS, WILD_CARDS, createFight, createRig, runCpuShop } = globalThis.G;
const N = +process.argv[2] || 80;

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const quant = (arr, q) => {
  if (!arr.length) return 0;
  const s = arr.slice().sort((x, y) => x - y);
  return Math.round(s[Math.floor(s.length * q)] || 0);
};

// 1. Quick Bots & Spinning Tops 1v1 round-robin
for (const [mode, arenaKey] of [['bots', 'pit'], ['bots', 'hill'], ['tops', 'bowl']]) {
  const ks = MODES[mode].kinds;
  const wins = Object.fromEntries(ks.map(k => [k, 0]));
  const games = Object.fromEntries(ks.map(k => [k, 0]));
  const times = [];
  const how = {};
  let stuck = 0;

  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      for (let m = 0; m < Math.round(N * 0.6); m++) {
        const pair = m % 2 === 0 ? [ks[i], ks[j]] : [ks[j], ks[i]];
        const seats = pair.map(kind => ({ kind, ups: {}, cpu: true }));
        const f = createFight(mode, arenaKey, seats, DEFAULT_OPTIONS);
        while (!f.done && f.t < 150) f.step(1 / 60);
        if (!f.done) {
          stuck++;
          continue;
        }
        times.push(f.t);
        how[f.done.how] = (how[f.done.how] || 0) + 1;
        games[pair[0]]++;
        games[pair[1]]++;
        if (f.done.winner) wins[pair[f.done.winner.seat]]++;
      }
    }
  }
  const line = ks.map(k => `${k} ${pct(wins[k], games[k])}%`).join(', ');
  console.log(`${mode.padEnd(6)} ${arenaKey.padEnd(4)} | ${line} | secs ${quant(times, 0.1)}/${quant(times, 0.5)}/${quant(times, 0.9)} | stuck ${stuck} | ${JSON.stringify(how)}`);
}

// 2. Career lobby matches (first to 3 wins, 2-bot and 4-bot)
for (const arenaKey of ['pit', 'hill']) {
  for (const n of [2, 4]) {
    const w = {}, s = {}, pw = {}, ps = {};
    const times = [];
    let stuck = 0;
    let rounds = 0;

    for (let m = 0; m < N; m++) {
      const kinds = [...ROBOT_KINDS].sort(() => Math.random() - 0.5).slice(0, n);
      const seats = kinds.map(kind => ({ kind, ups: {}, cpu: true, wins: 0, rig: createRig() }));
      let r = 0;
      while (r++ < 14) {
        const f = createFight('career', arenaKey, seats, DEFAULT_OPTIONS);
        while (!f.done && f.t < 160) {
          f.step(1 / 60);
          if (f.wildNow) {
            const picks = f.bots.map(b => f.wildOptionsFor(b)[0]);
            f.playAllWildCards(picks);
          }
        }
        if (!f.done) {
          stuck++;
          continue;
        }
        rounds++;
        times.push(f.t);
        const winSeat = f.done.winner?.seat;
        seats.forEach((q, j) => {
          s[q.kind] = (s[q.kind] || 0) + 1;
          if (j === winSeat) w[q.kind] = (w[q.kind] || 0) + 1;
          for (const k in q.ups) {
            if (!PARTS[k]) continue;
            ps[k] = (ps[k] || 0) + 1;
            if (j === winSeat) pw[k] = (pw[k] || 0) + 1;
          }
        });
        if (winSeat !== undefined) seats[winSeat].wins++;
        if (seats.some(q => q.wins >= 3)) break;
        const topDmg = Math.max(...f.bots.map(b => b.dealt));
        seats.forEach((q, j) => {
          q.rig.scrap += 7 + (j === winSeat ? 2 : 1) + (f.bots[j].dealt >= topDmg && topDmg > 0 ? 1 : 0);
          runCpuShop(q);
        });
      }
    }
    const botRates = ROBOT_KINDS.map(k => `${k} ${pct(w[k] || 0, s[k] || 0)}%`).join(', ');
    console.log(`career ${arenaKey} ${n}p (fair ${Math.round(100 / n)}%) | ${botRates} | secs ${quant(times, 0.1)}/${quant(times, 0.5)}/${quant(times, 0.9)} | rds ${(rounds / N).toFixed(1)} | stuck ${stuck}`);
  }
}
