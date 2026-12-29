const SYNC_BASE = '/api/sync';
const STORAGE_PREFIX = 'restaurant-pos:store:v2:';

const getSyncClientId = () => {
  if (typeof window === 'undefined') return 'server';
  if (!window.__RESTAURANT_SYNC_CLIENT_ID) {
    window.__RESTAURANT_SYNC_CLIENT_ID = `cli-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
  return window.__RESTAURANT_SYNC_CLIENT_ID;
};

let latestRemoteRev = 0;
let syncInitialized = false;

const applyRemoteEntry = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(value);
    const storageKey = `${STORAGE_PREFIX}${key}`;
    const current = window.localStorage.getItem(storageKey);
    if (current === serialized) return;
    window.localStorage.setItem(storageKey, serialized);
    window.dispatchEvent(new CustomEvent('restaurant-pos:remote-sync', {
      detail: { key, serialized, value },
    }));
  } catch (err) {
    console.warn(`[sync] Failed applying remote key "${key}":`, err);
  }
};

export const pushSyncKey = async (key, value, options = {}) => {
  if (typeof window === 'undefined') return;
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
    }
  } catch {
    // Offline or standalone static build without sync server — keep working locally
  }
};

export const resetRemoteSyncStore = async (state = {}) => {
  if (typeof window === 'undefined') return;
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

export const startRealtimeSync = () => {
  if (typeof window === 'undefined' || syncInitialized) return () => {};
  syncInitialized = true;
  const myId = getSyncClientId();
  let es = null;
  let pollTimer = null;
  let stopped = false;

  const pullInitialAndSeed = async () => {
    try {
      const res = await fetch(`${SYNC_BASE}/state`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.latestRev) latestRemoteRev = data.latestRev;
      const serverKeys = data?.keys || {};

      // Apply all keys present on server
      Object.entries(serverKeys).forEach(([k, entry]) => {
        if (entry && Object.prototype.hasOwnProperty.call(entry, 'value')) {
          applyRemoteEntry(k, entry.value);
        }
      });

      // Push any local keys missing on server (e.g., initial seed from PC)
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
    } catch {
      // ignore if sync server unavailable
    }
  };

  const pollUpdates = async () => {
    if (stopped) return;
    try {
      const res = await fetch(`${SYNC_BASE}/poll?since=${latestRemoteRev}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.updates)) {
        data.updates.forEach(entry => {
          if (entry.rev > latestRemoteRev) latestRemoteRev = entry.rev;
          if (entry.clientId !== myId) {
            applyRemoteEntry(entry.key, entry.value);
          }
        });
      }
      if (data?.latestRev && data.latestRev > latestRemoteRev) {
        latestRemoteRev = data.latestRev;
      }
    } catch {
      // ignore
    }
  };

  pullInitialAndSeed().then(() => {
    if (stopped) return;
    // Use short-lived polling (1.5s) instead of long-lived SSE so free tunnels/mobile proxies never hit 502 socket limits
    pollTimer = window.setInterval(pollUpdates, 1500);
  });

  return () => {
    stopped = true;
    syncInitialized = false;
    es?.close();
    if (pollTimer) window.clearInterval(pollTimer);
  };
};
