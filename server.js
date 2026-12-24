// Zero-dependency LAN server for Bot Pit: run `node server.js` and open the printed URL.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = +process.env.PORT || 8791;
const FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/src/data.js': 'src/data.js',
  '/src/career.js': 'src/career.js',
  '/src/sim.js': 'src/sim.js',
  '/src/art.js': 'src/art.js',
  '/src/net.js': 'src/net.js',
  '/src/game.js': 'src/game.js',
};

const lines = new Map();
const rooms = new Map();

function broadcast(msg) {
  const payload = `data: ${JSON.stringify(msg)}\n\n`;
  for (const [id, res] of lines) {
    if (!msg.room || msg.room === 'lobby' || rooms.get(msg.room)?.has(id)) {
      res.write(payload);
    }
  }
}

function dropPeer(id, room) {
  const r = rooms.get(room);
  if (!r?.delete(id)) return;
  if (!r.size) rooms.delete(room);
  broadcast({ id, room, p: null });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const q = url.searchParams;

  if (url.pathname === '/bus' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 24576) req.destroy();
    });
    req.on('end', () => {
      let msg;
      try { msg = JSON.parse(body); } catch { res.writeHead(400).end(); return; }
      const { id, room, p } = msg || {};
      if (typeof id !== 'string' || typeof room !== 'string' || id.length > 20 || room.length > 48 || (rooms.size > 200 && !rooms.has(room))) {
        res.writeHead(400).end();
        return;
      }
      if (p === null) {
        dropPeer(id, room);
      } else if (lines.has(id)) {
        if (!rooms.has(room)) rooms.set(room, new Map());
        rooms.get(room).set(id, p);
        broadcast({ id, room, p });
      }
      res.writeHead(204).end();
    });
    return;
  }

  if (url.pathname === '/bus') {
    if (q.has('hello')) {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('botpit');
      return;
    }
    if (q.has('room')) {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify([...(rooms.get(q.get('room')) || [])]));
      return;
    }
    const id = q.get('id');
    if (!id) { res.writeHead(400).end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(':\n\n');
    lines.set(id, res);
    for (const [who, p] of rooms.get('lobby') || []) {
      res.write(`data: ${JSON.stringify({ id: who, room: 'lobby', p })}\n\n`);
    }
    req.on('close', () => {
      if (lines.get(id) !== res) return;
      lines.delete(id);
      for (const room of [...rooms.keys()]) dropPeer(id, room);
    });
    return;
  }

  const rel = FILES[url.pathname];
  if (!rel) { res.writeHead(404).end(); return; }
  const mime = rel.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
  fs.createReadStream(path.join(__dirname, rel)).pipe(res);
}).listen(PORT, () => {
  console.log(`Bot Pit server running:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const iface of Object.values(os.networkInterfaces()).flat()) {
    if (iface.family === 'IPv4' && !iface.internal) {
      console.log(`  Network: http://${iface.address}:${PORT}`);
    }
  }
});
