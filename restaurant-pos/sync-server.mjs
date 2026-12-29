import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, '.sync-store.json');
const PORT = Number(process.env.SYNC_PORT || 5174);

let store = {
  latestRev: 0,
  keys: {}, // key -> { value, rev, updatedAt, clientId }
};

try {
  if (fs.existsSync(DATA_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.keys) {
      store = parsed;
    }
  }
} catch (err) {
  console.warn('[sync-server] Could not read existing store file:', err.message);
}

let persistTimer = null;
const schedulePersist = () => {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(store), 'utf8');
    } catch (err) {
      console.warn('[sync-server] Failed writing store:', err.message);
    }
  }, 150);
};

const sseClients = new Set();

const broadcastEvent = (payload) => {
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(line);
    } catch {
      sseClients.delete(res);
    }
  }
};

const readJsonBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  let total = 0;
  req.on('data', chunk => {
    total += chunk.length;
    if (total > 8 * 1024 * 1024) {
      reject(new Error('Payload too large'));
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    try {
      const raw = Buffer.concat(chunks).toString('utf8');
      resolve(raw ? JSON.parse(raw) : {});
    } catch (e) {
      reject(e);
    }
  });
  req.on('error', reject);
});

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/sync/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, latestRev: store.latestRev, keyCount: Object.keys(store.keys).length }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/sync/state') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(store));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/sync/poll') {
    const since = Number(url.searchParams.get('since') || 0);
    const updates = [];
    for (const [key, entry] of Object.entries(store.keys)) {
      if (entry.rev > since) {
        updates.push({ key, ...entry });
      }
    }
    updates.sort((a, b) => a.rev - b.rev);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ latestRev: store.latestRev, updates }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/sync/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    res.write(`data: ${JSON.stringify({ type: 'hello', latestRev: store.latestRev })}\n\n`);
    sseClients.add(res);
    const ping = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { clearInterval(ping); sseClients.delete(res); }
    }, 15000);
    req.on('close', () => {
      clearInterval(ping);
      sseClients.delete(res);
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/sync/set') {
    try {
      const body = await readJsonBody(req);
      const { key, value, clientId = '', seedIfMissing = false } = body || {};
      if (!key) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Missing key' }));
        return;
      }
      if (seedIfMissing && Object.prototype.hasOwnProperty.call(store.keys, key)) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, skipped: true, entry: store.keys[key] }));
        return;
      }
      const nextRev = store.latestRev + 1;
      const entry = {
        value,
        rev: nextRev,
        updatedAt: new Date().toISOString(),
        clientId,
      };
      store.latestRev = nextRev;
      store.keys[key] = entry;
      schedulePersist();
      broadcastEvent({ type: 'update', key, ...entry });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rev: nextRev }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/sync/reset') {
    try {
      const body = await readJsonBody(req);
      const { state = {}, clientId = '' } = body || {};
      store = { latestRev: store.latestRev + 1, keys: {} };
      for (const [k, v] of Object.entries(state)) {
        store.latestRev += 1;
        store.keys[k] = {
          value: v,
          rev: store.latestRev,
          updatedAt: new Date().toISOString(),
          clientId,
        };
      }
      schedulePersist();
      broadcastEvent({ type: 'reset', latestRev: store.latestRev, keys: store.keys, clientId });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, latestRev: store.latestRev }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[sync-server] Listening on http://127.0.0.1:${PORT}`);
});
