export type SyncState = "synced" | "syncing" | "pending";
export type Identity = { username: string } | null;

const legacyKey = "echo-english:v1";
const guestKey = `${legacyKey}:guest`;
let stateKey = guestKey;
let identity: Identity = null;
let ready = false;
let muted = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let syncState: SyncState = "synced";
const listeners = new Set<() => void>();
let snapshot = { identity, ready, syncState };

function notify() { snapshot = { identity, ready, syncState }; for (const listener of listeners) listener(); }
function setSyncState(value: SyncState) { syncState = value; notify(); }
export function subscribeSession(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
export function getSessionSnapshot() { return snapshot; }
export function getStateKey() { return stateKey; }
export function isSessionReady() { return ready; }

export function activateGuest() {
  identity = null;
  stateKey = guestKey;
  if (!localStorage.getItem(guestKey) && localStorage.getItem(legacyKey)) localStorage.setItem(guestKey, localStorage.getItem(legacyKey)!);
  ready = true;
  notify();
}

function dataForSync(value: string) {
  const parsed = JSON.parse(value) as Record<string, unknown>;
  delete parsed.enrichment;
  return JSON.stringify(parsed);
}
async function putState(value: string, keepalive = false) {
  const response = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: dataForSync(value), updatedAt: Date.now() }), keepalive });
  if (!response.ok) throw new Error("同步失败");
}
export function stateChanged() {
  if (!identity || !ready || muted) return;
  setSyncState("pending");
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try { setSyncState("syncing"); await putState(localStorage.getItem(stateKey) ?? "{}"); setSyncState("synced"); }
    catch { setSyncState("pending"); }
  }, 1500);
}
export async function syncBeforeExit() {
  if (!identity || !ready) return;
  const value = localStorage.getItem(stateKey);
  if (!value) return;
  try { await putState(value, true); } catch { setSyncState("pending"); }
}

export async function signIn(username: string) {
  muted = true;
  const previousGuest = localStorage.getItem(guestKey) ?? localStorage.getItem(legacyKey);
  const userKey = `${legacyKey}:user:${username.toLowerCase()}`;
  const localUser = localStorage.getItem(userKey);
  identity = { username };
  stateKey = userKey;
  ready = false;
  notify();
  try {
    const response = await fetch("/api/state", { credentials: "same-origin" });
    if (!response.ok) throw new Error("读取云端进度失败");
    const remote = await response.json() as { data: string | null; updatedAt: number };
    if (remote.data) {
      localStorage.setItem(userKey, remote.data);
    } else if (localUser || previousGuest) {
      localStorage.setItem(userKey, localUser ?? previousGuest!);
      await putState(localStorage.getItem(userKey)!);
    }
    ready = true;
    muted = false;
    setSyncState("synced");
  } catch (error) {
    identity = null;
    stateKey = guestKey;
    ready = true;
    muted = false;
    notify();
    throw error;
  }
}

export function signOutLocal() {
  clearTimeout(timer);
  identity = null;
  stateKey = guestKey;
  ready = true;
  setSyncState("synced");
}
