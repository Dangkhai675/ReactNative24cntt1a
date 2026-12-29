const SYNC_BASE = '/api/sync';
const STORAGE_PREFIX = 'restaurant-pos:store:v2:';
const DEFAULT_CLOUD_TOPIC = 'vingon-pos-dkhai-demo-2026-v2';
const CLOUD_CHUNK_SIZE = 3000;

const SYNCABLE_KEYS = new Set([
  'tables',
  'tableSessions',
  'bookings',
  'bookingHolds',
  'blockedSlots',
  'bookingWaitlist',
  'bookingNotifications',
  'orders',
  'kitchenOrders',
  'orderItems',
  'kitchenChangeSlips',
  'serviceRequests',
  'paymentClaims',
  'splitPayments',
  'invoices',
  'payments',
  'menuItems',
  'promotions',
  'settings',
  'restaurantInfo',
]);

const getSyncClientId = () => {
  if (typeof window === 'undefined') return 'server';
  if (!window.__RESTAURANT_SYNC_CLIENT_ID) {
    window.__RESTAURANT_SYNC_CLIENT_ID = `cli-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
  return window.__RESTAURANT_SYNC_CLIENT_ID;
};

const getCloudTopic = () => {
  if (typeof window === 'undefined') return DEFAULT_CLOUD_TOPIC;
  try {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room) {
      const clean = room.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      if (clean) {
        window.localStorage.setItem('restaurant-pos:sync-topic', clean);
        return clean;
      }
    }
    return window.localStorage.getItem('restaurant-pos:sync-topic') || DEFAULT_CLOUD_TOPIC;
  } catch {
    return DEFAULT_CLOUD_TOPIC;
  }
};

let syncMode = 'unknown'; // 'local' | 'cloud' | 'unknown'
let latestRemoteRev = 0;
let lastCloudEventId = '';
let syncInitialized = false;
const lastPushedSerialized = new Map();
const chunkBuffers = new Map();

const applyRemoteEntry = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(value);
    const storageKey = `${STORAGE_PREFIX}${key}`;
    const current = window.localStorage.getItem(storageKey);
    if (current === serialized) return;
    lastPushedSerialized.set(key, serialized);
    window.localStorage.setItem(storageKey, serialized);
    window.dispatchEvent(new CustomEvent('restaurant-pos:remote-sync', {
      detail: { key, serialized, value },
    }));
  } catch (err) {
    console.warn(`[sync] Failed applying remote key "${key}":`, err);
  }
};

const pushToCloudRelay = async (key, value) => {
  if (!SYNCABLE_KEYS.has(key)) return;
  const topic = getCloudTopic();
  const payloadStr = JSON.stringify({ t: 'kv', cid: getSyncClientId(), k: key, v: value, ts: Date.now() });
  const prev = lastPushedSerialized.get(key);
  const valStr = JSON.stringify(value);
  if (prev === valStr) return;
  lastPushedSerialized.set(key, valStr);

  try {
    if (payloadStr.length <= CLOUD_CHUNK_SIZE) {
      await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: 'POST',
        body: payloadStr,
      });
      return;
    }
    const chunkId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const total = Math.ceil(payloadStr.length / CLOUD_CHUNK_SIZE);
    if (total > 25) return; // Skip oversized blobs
    for (let i = 0; i < total; i += 1) {
      const slice = payloadStr.slice(i * CLOUD_CHUNK_SIZE, (i + 1) * CLOUD_CHUNK_SIZE);
      await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: 'POST',
        body: JSON.stringify({ t: 'chunk', cid: getSyncClientId(), id: chunkId, i, n: total, d: slice }),
      });
    }
  } catch {
    // ignore transient network errors
  }
};

export const pushSyncKey = async (key, value, options = {}) => {
  if (typeof window === 'undefined') return;
  if (syncMode === 'cloud') {
    await pushToCloudRelay(key, value);
    return;
  }
  try {
    const res = await fetch(`${SYNC_BASE}/set`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        value,
        clientId: getSyncClientId(),
        seedIfMissing: Boolean(options.seedIfMissing),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.rev && data.rev > latestRemoteRev) {
        latestRemoteRev = data.rev;
      }
      return;
    }
  } catch {
    // fallback below if local sync server isn't present
  }
  if (syncMode === 'unknown') {
    syncMode = 'cloud';
    await pushToCloudRelay(key, value);
  }
};

export const resetRemoteSyncStore = async (state = {}) => {
  if (typeof window === 'undefined') return;
  if (syncMode === 'cloud') {
    for (const [k, v] of Object.entries(state)) {
      if (SYNCABLE_KEYS.has(k)) await pushToCloudRelay(k, v);
    }
    return;
  }
  try {
    const res = await fetch(`${SYNC_BASE}/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, clientId: getSyncClientId() }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.latestRev) latestRemoteRev = data.latestRev;
    }
  } catch {
    // ignore
  }
};

const handleCloudMessage = (rawMessage, myId) => {
  if (!rawMessage) return;
  try {
    const msg = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage;
    if (!msg || msg.cid === myId) return;

    if (msg.t === 'kv' && msg.k) {
      applyRemoteEntry(msg.k, msg.v);
      return;
    }
    if (msg.t === 'chunk' && msg.id != null) {
      const buf = chunkBuffers.get(msg.id) || { total: msg.n, parts: Array(msg.n).fill(null), received: 0 };
      if (buf.parts[msg.i] === null) {
        buf.parts[msg.i] = msg.d;
        buf.received += 1;
      }
      chunkBuffers.set(msg.id, buf);
      if (buf.received === buf.total) {
        chunkBuffers.delete(msg.id);
        const full = buf.parts.join('');
        const inner = JSON.parse(full);
        if (inner?.t === 'kv' && inner.k && inner.cid !== myId) {
          applyRemoteEntry(inner.k, inner.v);
        }
      }
    }
  } catch {
    // ignore malformed or non-JSON messages
  }
};

export const startRealtimeSync = () => {
  if (typeof window === 'undefined' || syncInitialized) return () => {};
  syncInitialized = true;
  const myId = getSyncClientId();
  let pollTimer = null;
  let es = null;
  let stopped = false;

  const startLocalSync = async () => {
    try {
      const res = await fetch(`${SYNC_BASE}/state`, { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      syncMode = 'local';
      if (data?.latestRev) latestRemoteRev = data.latestRev;
      const serverKeys = data?.keys || {};

      Object.entries(serverKeys).forEach(([k, entry]) => {
        if (entry && Object.prototype.hasOwnProperty.call(entry, 'value')) {
          applyRemoteEntry(k, entry.value);
        }
      });

      const localKeys = Object.keys(window.localStorage)
        .filter(k => k.startsWith(STORAGE_PREFIX) && k !== `${STORAGE_PREFIX}snapshot`)
        .map(k => k.slice(STORAGE_PREFIX.length));

      for (const k of localKeys) {
        if (!Object.prototype.hasOwnProperty.call(serverKeys, k)) {
          try {
            const val = JSON.parse(window.localStorage.getItem(`${STORAGE_PREFIX}${k}`));
            await pushSyncKey(k, val, { seedIfMissing: true });
          } catch {
            // ignore
          }
        }
      }

      pollTimer = window.setInterval(async () => {
        if (stopped) return;
        try {
          const r = await fetch(`${SYNC_BASE}/poll?since=${latestRemoteRev}`, { cache: 'no-store' });
          if (!r.ok) return;
          const d = await r.json();
          if (Array.isArray(d?.updates)) {
            d.updates.forEach(entry => {
              if (entry.rev > latestRemoteRev) latestRemoteRev = entry.rev;
              if (entry.clientId !== myId) applyRemoteEntry(entry.key, entry.value);
            });
          }
          if (d?.latestRev && d.latestRev > latestRemoteRev) latestRemoteRev = d.latestRev;
        } catch {
          // ignore
        }
      }, 1500);
      return true;
    } catch {
      return false;
    }
  };

  const pollCloud = async (since = '12h') => {
    if (stopped) return;
    const topic = getCloudTopic();
    try {
      const sinceParam = lastCloudEventId || since;
      const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}/json?poll=1&since=${encodeURIComponent(sinceParam)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const text = await res.text();
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      lines.forEach(line => {
        try {
          const evt = JSON.parse(line);
          if (evt.id) lastCloudEventId = evt.id;
          if (evt.event === 'message' && evt.message) {
            handleCloudMessage(evt.message, myId);
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  };

  const startCloudSync = async () => {
    syncMode = 'cloud';
    const topic = getCloudTopic();
    await pollCloud('12h');
    if (stopped) return;
    if (typeof EventSource !== 'undefined') {
      const sinceParam = lastCloudEventId || 'all';
      es = new EventSource(`https://ntfy.sh/${encodeURIComponent(topic)}/sse?since=${encodeURIComponent(sinceParam)}`);
      es.onmessage = (event) => {
        try {
          const evt = JSON.parse(event.data);
          if (evt.id) lastCloudEventId = evt.id;
          if (evt.event === 'message' && evt.message) {
            handleCloudMessage(evt.message, myId);
          }
        } catch {
          // ignore
        }
      };
    }
    pollTimer = window.setInterval(() => pollCloud('30s'), 3500);
  };

  (async () => {
    try {
      const health = await fetch(`${SYNC_BASE}/health`, { cache: 'no-store' });
      const contentType = health.headers.get('content-type') || '';
      if (health.ok && contentType.includes('application/json')) {
        const ok = await startLocalSync();
        if (ok) return;
      }
    } catch {
      // fall through to cloud relay
    }
    await startCloudSync();
  })();

  return () => {
    stopped = true;
    syncInitialized = false;
    es?.close();
    if (pollTimer) window.clearInterval(pollTimer);
  };
};
