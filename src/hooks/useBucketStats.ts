/**
 * In-memory cache + pub-sub for "compute storage usage" results, keyed by
 * bucket id. The data lives only for the current tab session; we don't
 * persist it because it's expensive to invalidate and stats can grow large.
 *
 * Usage:
 *   const { state, compute, cancel } = useBucketStats(bucket.id);
 *   // state: { status, snapshot?, error? }
 *   compute(bucket); // pass the full BucketCredentials
 */

import { useCallback, useEffect, useState } from "react";

import type { BucketCredentials } from "@/types";
import {
  computeBucketStats,
  createR2Client,
  errorMessage,
  type BucketStats,
} from "@/lib/r2Client";

export type BucketStatsStatus = "idle" | "running" | "done" | "error";

export interface BucketStatsState {
  status: BucketStatsStatus;
  /** Latest snapshot - present while running, after done, and after error. */
  snapshot?: BucketStats;
  error?: string;
  /** ISO timestamp of when the scan finished (or last failed). */
  finishedAt?: string;
}

interface InternalEntry extends BucketStatsState {
  /** Active controller, used to cancel an in-flight scan. */
  controller?: AbortController;
}

type Listener = (entry: BucketStatsState | undefined) => void;

const store = new Map<string, InternalEntry>();
const listeners = new Map<string, Set<Listener>>();

function emit(bucketId: string) {
  const entry = store.get(bucketId);
  // Don't leak the AbortController to consumers.
  const publicState: BucketStatsState | undefined = entry
    ? {
        status: entry.status,
        snapshot: entry.snapshot,
        error: entry.error,
        finishedAt: entry.finishedAt,
      }
    : undefined;
  const set = listeners.get(bucketId);
  if (!set) return;
  for (const fn of set) fn(publicState);
}

function subscribe(bucketId: string, fn: Listener): () => void {
  let set = listeners.get(bucketId);
  if (!set) {
    set = new Set();
    listeners.set(bucketId, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
    if (set && set.size === 0) listeners.delete(bucketId);
  };
}

/** Wipe the cached stats for a single bucket. Called on delete / clear-all. */
export function forgetBucketStats(bucketId: string): void {
  const entry = store.get(bucketId);
  entry?.controller?.abort();
  store.delete(bucketId);
  emit(bucketId);
}

/** Wipe every cached stats entry (used by "Clear local credentials"). */
export function clearAllBucketStats(): void {
  for (const id of Array.from(store.keys())) {
    forgetBucketStats(id);
  }
}

interface UseBucketStatsApi {
  state: BucketStatsState | undefined;
  /** Run a fresh scan; cancels any prior in-flight scan for this bucket. */
  compute: (creds: BucketCredentials) => Promise<void>;
  /** Abort the current scan if one is running. */
  cancel: () => void;
}

export function useBucketStats(bucketId: string): UseBucketStatsApi {
  const [state, setState] = useState<BucketStatsState | undefined>(() => {
    const entry = store.get(bucketId);
    if (!entry) return undefined;
    return {
      status: entry.status,
      snapshot: entry.snapshot,
      error: entry.error,
      finishedAt: entry.finishedAt,
    };
  });

  useEffect(() => {
    return subscribe(bucketId, (s) => setState(s));
  }, [bucketId]);

  const compute = useCallback(
    async (creds: BucketCredentials) => {
      // Cancel any in-flight scan for the same bucket.
      const prior = store.get(bucketId);
      prior?.controller?.abort();

      const controller = new AbortController();
      const entry: InternalEntry = {
        status: "running",
        snapshot: { ...EMPTY_STATS, byExtension: {} },
        controller,
      };
      store.set(bucketId, entry);
      emit(bucketId);

      const client = createR2Client(creds);
      try {
        const final = await computeBucketStats(client, creds.bucketName, "", {
          signal: controller.signal,
          onProgress: (snap) => {
            const cur = store.get(bucketId);
            if (!cur || cur.controller !== controller) return; // stale
            cur.snapshot = snap;
            store.set(bucketId, cur);
            emit(bucketId);
          },
        });
        // If a newer scan replaced ours, drop this result.
        const cur = store.get(bucketId);
        if (!cur || cur.controller !== controller) return;
        store.set(bucketId, {
          status: final.aborted ? "idle" : "done",
          snapshot: final,
          finishedAt: new Date().toISOString(),
        });
        emit(bucketId);
      } catch (e) {
        const cur = store.get(bucketId);
        if (cur && cur.controller === controller) {
          store.set(bucketId, {
            status: "error",
            snapshot: cur.snapshot,
            error: errorMessage(e),
            finishedAt: new Date().toISOString(),
          });
          emit(bucketId);
        }
      } finally {
        client.destroy();
      }
    },
    [bucketId],
  );

  const cancel = useCallback(() => {
    const entry = store.get(bucketId);
    entry?.controller?.abort();
  }, [bucketId]);

  return { state, compute, cancel };
}

const EMPTY_STATS: BucketStats = {
  objectCount: 0,
  totalBytes: 0,
  folderCount: 0,
  byExtension: {},
  lastModified: null,
  aborted: false,
};
