/**
 * Persisted "last test" state for bucket connections.
 *
 * Test results are stored in localStorage under a separate key from the
 * credentials themselves (`r2-explorer:connection-status`). The data is keyed
 * by bucket id so each connection has its own status and timestamp.
 *
 * State is shared in-memory across component instances via a tiny pub-sub so
 * that all visible cards update together and the value survives navigation.
 */

import { useCallback, useEffect, useState } from "react";

export type ConnectionStatus = "ok" | "error";

export interface ConnectionStatusEntry {
  status: ConnectionStatus;
  /** ISO timestamp when the test ran. */
  testedAt: string;
  /** Optional last error message (only when status === "error"). */
  error?: string;
}

const STORAGE_KEY = "r2-explorer:connection-status";

type Store = Record<string, ConnectionStatusEntry>;
type Listener = (store: Store) => void;

let inMemoryStore: Store = readStore();
const listeners = new Set<Listener>();

function readStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Store;
    }
    return {};
  } catch {
    return {};
  }
}

function writeStore(store: Store): void {
  inMemoryStore = store;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota / private mode failures
  }
  for (const fn of listeners) fn(store);
}

/** Record a test result for a bucket. */
export function recordConnectionStatus(
  bucketId: string,
  result: { ok: true } | { ok: false; error: string },
): void {
  const next: Store = { ...inMemoryStore };
  next[bucketId] = result.ok
    ? { status: "ok", testedAt: new Date().toISOString() }
    : { status: "error", testedAt: new Date().toISOString(), error: result.error };
  writeStore(next);
}

/** Forget a bucket's recorded status (e.g. on delete or "Clear all"). */
export function forgetConnectionStatus(bucketId: string): void {
  if (!(bucketId in inMemoryStore)) return;
  const { [bucketId]: _ignored, ...rest } = inMemoryStore;
  void _ignored;
  writeStore(rest);
}

export function clearAllConnectionStatuses(): void {
  writeStore({});
}

/**
 * Subscribe to a single bucket's connection status. Returns the current
 * entry (or undefined) and re-renders consumers whenever it changes.
 */
export function useConnectionStatus(
  bucketId: string,
): ConnectionStatusEntry | undefined {
  const [entry, setEntry] = useState<ConnectionStatusEntry | undefined>(
    () => inMemoryStore[bucketId],
  );

  useEffect(() => {
    const fn: Listener = (store) => setEntry(store[bucketId]);
    listeners.add(fn);
    // Sync the initial value if the store changed before subscription.
    setEntry(inMemoryStore[bucketId]);
    return () => {
      listeners.delete(fn);
    };
  }, [bucketId]);

  // Cross-tab sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      writeStore(readStore());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return entry;
}

/** Returns a memoized "X seconds/minutes/hours ago" formatter. */
export function formatRelative(iso?: string): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  if (diff < 5_000) return "just now";
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

/**
 * Re-renders the consumer at most once per `intervalMs` so relative-time
 * labels (e.g. "2m ago") stay fresh without causing churn.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Hook that returns a setter to record test results. */
export function useRecordConnectionStatus() {
  return useCallback(
    (bucketId: string, result: { ok: true } | { ok: false; error: string }) => {
      recordConnectionStatus(bucketId, result);
    },
    [],
  );
}
