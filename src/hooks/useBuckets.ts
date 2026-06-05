import { useCallback, useEffect, useMemo, useState } from "react";
import type { BucketCredentials } from "@/types";
import { storage } from "@/lib/storage";
import { uid } from "@/lib/utils";
import {
  clearAllConnectionStatuses,
  forgetConnectionStatus,
} from "@/hooks/useConnectionStatus";
import {
  clearAllBucketStats,
  forgetBucketStats,
} from "@/hooks/useBucketStats";

export interface UseBucketsApi {
  buckets: BucketCredentials[];
  activeBucket: BucketCredentials | null;
  setActiveBucketId: (id: string | null) => void;
  addBucket: (data: Omit<BucketCredentials, "id" | "createdAt">) => BucketCredentials;
  updateBucket: (id: string, patch: Partial<BucketCredentials>) => void;
  removeBucket: (id: string) => void;
  /**
   * Apply an import: add new connections and replace existing ones by id.
   * `addedCount` and `updatedCount` are returned for the toast.
   */
  importBuckets: (incoming: BucketCredentials[]) => {
    added: number;
    updated: number;
  };
  /** Wipes everything from local storage. */
  clearAll: () => void;
}

export function useBuckets(): UseBucketsApi {
  const [buckets, setBuckets] = useState<BucketCredentials[]>(() => storage.loadBuckets());
  const [activeBucketId, setActiveBucketIdState] = useState<string | null>(
    () => storage.loadSettings().activeBucketId,
  );

  // Persist whenever the list changes.
  useEffect(() => {
    storage.saveBuckets(buckets);
  }, [buckets]);

  // Persist active selection.
  useEffect(() => {
    storage.saveSettings({ activeBucketId });
  }, [activeBucketId]);

  // Sync across tabs: react to localStorage changes from other tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "r2-explorer:buckets") {
        setBuckets(storage.loadBuckets());
      }
      if (e.key === "r2-explorer:settings") {
        setActiveBucketIdState(storage.loadSettings().activeBucketId);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setActiveBucketId = useCallback((id: string | null) => {
    setActiveBucketIdState(id);
  }, []);

  const addBucket: UseBucketsApi["addBucket"] = useCallback((data) => {
    const created: BucketCredentials = {
      ...data,
      id: uid("b-"),
      createdAt: new Date().toISOString(),
    };
    setBuckets((list) => [...list, created]);
    setActiveBucketIdState((cur) => cur ?? created.id);
    return created;
  }, []);

  const updateBucket: UseBucketsApi["updateBucket"] = useCallback((id, patch) => {
    setBuckets((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  const removeBucket: UseBucketsApi["removeBucket"] = useCallback((id) => {
    setBuckets((list) => list.filter((b) => b.id !== id));
    setActiveBucketIdState((cur) => (cur === id ? null : cur));
    forgetConnectionStatus(id);
    forgetBucketStats(id);
  }, []);

  /**
   * Merge an imported list into the current buckets, matching by id (or by
   * equivalent endpoint when ids differ - see planImport in
   * lib/connectionExport.ts). Returns counts for UI feedback.
   */
  const importBuckets: UseBucketsApi["importBuckets"] = useCallback(
    (incoming) => {
      let added = 0;
      let updated = 0;
      setBuckets((list) => {
        const next = [...list];
        for (const c of incoming) {
          // Prefer id match; otherwise match equivalent endpoint+key pair.
          let idx = next.findIndex((b) => b.id === c.id);
          if (idx === -1) {
            idx = next.findIndex(
              (b) =>
                b.accountId === c.accountId &&
                b.bucketName === c.bucketName &&
                b.accessKeyId === c.accessKeyId,
            );
          }
          if (idx === -1) {
            next.push(c);
            added++;
          } else {
            // Preserve the existing id so other state keyed by id (stats,
            // connection status, the active bucket) keeps working.
            next[idx] = { ...c, id: next[idx].id };
            updated++;
          }
        }
        return next;
      });
      return { added, updated };
    },
    [],
  );

  const clearAll = useCallback(() => {
    storage.clearAll();
    setBuckets([]);
    setActiveBucketIdState(null);
    clearAllConnectionStatuses();
    clearAllBucketStats();
  }, []);

  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === activeBucketId) ?? null,
    [buckets, activeBucketId],
  );

  // If the active id points to a bucket that no longer exists, fall back to the first.
  useEffect(() => {
    if (activeBucketId && !buckets.find((b) => b.id === activeBucketId)) {
      setActiveBucketIdState(buckets[0]?.id ?? null);
    }
  }, [buckets, activeBucketId]);

  return {
    buckets,
    activeBucket,
    setActiveBucketId,
    addBucket,
    updateBucket,
    removeBucket,
    importBuckets,
    clearAll,
  };
}
