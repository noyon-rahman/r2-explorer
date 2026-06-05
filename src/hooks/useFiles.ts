import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { S3Client } from "@aws-sdk/client-s3";

import type {
  BucketCredentials,
  ExplorerEntry,
  FileEntry,
  KindFilter,
  SortConfig,
  ViewMode,
} from "@/types";
import { storage } from "@/lib/storage";
import {
  createR2Client,
  errorMessage,
  listEntries,
  searchObjectsRecursive,
} from "@/lib/r2Client";
import { fileKind } from "@/lib/utils";

interface UseFilesArgs {
  bucket: BucketCredentials | null;
  /** Externally controlled prefix (e.g. driven by the URL). */
  prefix: string;
}

export interface RecursiveProgress {
  scanned: number;
  matched: number;
  truncated: boolean;
}

export interface UseFilesApi {
  client: S3Client | null;
  prefix: string;
  /** Raw entries from the current page (excluding recursive results). */
  entries: ExplorerEntry[];
  /** Filtered + sorted view based on search, kind filter, and recursion. */
  visibleEntries: ExplorerEntry[];
  loading: boolean;
  error: string | null;
  loadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;

  // Search & filtering
  search: string;
  setSearch: (s: string) => void;
  kindFilter: KindFilter;
  setKindFilter: (k: KindFilter) => void;

  // Recursive search across the whole bucket prefix
  recursive: boolean;
  setRecursive: (on: boolean) => void;
  recursiveProgress: RecursiveProgress | null;
  recursiveLoading: boolean;
  cancelRecursive: () => void;

  // Sort & view
  sort: SortConfig;
  setSort: (s: SortConfig) => void;
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;

  // Selection
  selection: Set<string>;
  toggleSelected: (key: string) => void;
  /**
   * Select every visible entry between (and including) two indices. Used to
   * implement Shift+click range-select. Indices refer to `visibleEntries`.
   */
  selectRange: (fromIndex: number, toIndex: number) => void;
  selectMany: (keys: string[]) => void;
  clearSelection: () => void;
  selectAllVisible: () => void;
  isAllVisibleSelected: boolean;
  isSomeVisibleSelected: boolean;
  /** Anchor index for Shift+click range select. Updated by the parent on
   *  every plain (non-shift) toggle. */
  selectionAnchor: number | null;
  setSelectionAnchor: (idx: number | null) => void;
}

export function useFiles({ bucket, prefix }: UseFilesArgs): UseFilesApi {
  // ─── Listing state ─────────────────────────────────────────
  const [entries, setEntries] = useState<ExplorerEntry[]>([]);
  const [continuationToken, setContinuationToken] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ─── Filter state ──────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [sort, setSort] = useState<SortConfig>({ key: "name", order: "asc" });
  const [viewMode, setViewModeState] = useState<ViewMode>(() => storage.loadViewMode());

  // ─── Recursive search state ────────────────────────────────
  const [recursive, setRecursiveState] = useState(false);
  const [recursiveResults, setRecursiveResults] = useState<FileEntry[]>([]);
  const [recursiveLoading, setRecursiveLoading] = useState(false);
  const [recursiveProgress, setRecursiveProgress] = useState<RecursiveProgress | null>(null);
  const recursiveAbortRef = useRef<AbortController | null>(null);
  const recursiveDebounceRef = useRef<number | null>(null);

  // ─── Selection state ───────────────────────────────────────
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [selectionAnchor, setSelectionAnchor] = useState<number | null>(null);

  // Reset on bucket change.
  const bucketKey = bucket ? bucket.id : null;
  useEffect(() => {
    setEntries([]);
    setError(null);
    setSelection(new Set());
    setSelectionAnchor(null);
    setContinuationToken(undefined);
    setRecursiveState(false);
    setRecursiveResults([]);
    setRecursiveProgress(null);
    recursiveAbortRef.current?.abort();
  }, [bucketKey]);

  // Build a single client per bucket and dispose on change.
  const clientRef = useRef<S3Client | null>(null);
  const [, setClientGeneration] = useState(0);
  useEffect(() => {
    if (!bucket) {
      clientRef.current?.destroy();
      clientRef.current = null;
      setClientGeneration((g) => g + 1);
      return;
    }
    clientRef.current?.destroy();
    clientRef.current = createR2Client(bucket);
    setClientGeneration((g) => g + 1);
    return () => {
      clientRef.current?.destroy();
      clientRef.current = null;
    };
  }, [bucket]);

  // Discard stale fetch responses when navigation happens mid-flight.
  const generationRef = useRef(0);

  const fetchPage = useCallback(
    async (
      target: { prefix: string; token?: string },
      append: boolean,
    ): Promise<void> => {
      if (!bucket || !clientRef.current) return;
      const gen = ++generationRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await listEntries(
          clientRef.current,
          bucket.bucketName,
          target.prefix,
          target.token,
        );
        if (gen !== generationRef.current) return;
        setEntries((cur) => (append ? [...cur, ...res.entries] : res.entries));
        setContinuationToken(res.continuationToken);
      } catch (e) {
        if (gen !== generationRef.current) return;
        setError(errorMessage(e));
        if (!append) setEntries([]);
      } finally {
        if (gen !== generationRef.current) return;
        if (append) setLoadingMore(false);
        else setLoading(false);
      }
    },
    [bucket],
  );

  // Refetch when bucket or prefix changes.
  useEffect(() => {
    if (!bucket) return;
    setSelection(new Set());
    setSelectionAnchor(null);
    fetchPage({ prefix }, false);
  }, [bucket, prefix, fetchPage]);

  const refresh = useCallback(async () => {
    if (recursive) {
      // In recursive mode, "refresh" re-runs the bucket-wide search.
      runRecursive(search);
      return;
    }
    await fetchPage({ prefix }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPage, prefix, recursive, search]);

  const loadMore = useCallback(async () => {
    if (!continuationToken) return;
    await fetchPage({ prefix, token: continuationToken }, true);
  }, [continuationToken, fetchPage, prefix]);

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    storage.saveViewMode(mode);
  }, []);

  // ─── Recursive search engine ───────────────────────────────
  const runRecursive = useCallback(
    (query: string) => {
      if (!bucket || !clientRef.current) return;
      // Cancel any prior search and start a fresh one.
      recursiveAbortRef.current?.abort();
      const ctrl = new AbortController();
      recursiveAbortRef.current = ctrl;

      setRecursiveLoading(true);
      setRecursiveResults([]);
      setRecursiveProgress({ scanned: 0, matched: 0, truncated: false });

      searchObjectsRecursive(
        clientRef.current,
        bucket.bucketName,
        prefix,
        query,
        {
          signal: ctrl.signal,
          onMatches: (newOnes) => {
            if (ctrl.signal.aborted) return;
            setRecursiveResults((cur) => [...cur, ...newOnes]);
            setRecursiveProgress((p) =>
              p ? { ...p, matched: p.matched + newOnes.length } : null,
            );
          },
          onProgress: (scanned) => {
            if (ctrl.signal.aborted) return;
            setRecursiveProgress((p) =>
              p ? { ...p, scanned } : { scanned, matched: 0, truncated: false },
            );
          },
        },
      )
        .then((res) => {
          if (ctrl.signal.aborted) return;
          setRecursiveProgress({
            scanned: res.scanned,
            matched: res.matches.length,
            truncated: res.truncated,
          });
        })
        .catch(() => {
          // Abort errors are expected; other errors leave the results we got.
        })
        .finally(() => {
          if (recursiveAbortRef.current === ctrl) {
            setRecursiveLoading(false);
          }
        });
    },
    [bucket, prefix],
  );

  const setRecursive = useCallback(
    (on: boolean) => {
      setRecursiveState(on);
      if (!on) {
        recursiveAbortRef.current?.abort();
        setRecursiveResults([]);
        setRecursiveProgress(null);
        setRecursiveLoading(false);
      } else {
        runRecursive(search);
      }
    },
    [runRecursive, search],
  );

  const cancelRecursive = useCallback(() => {
    recursiveAbortRef.current?.abort();
    setRecursiveLoading(false);
  }, []);

  // When recursive mode is on, debounce search-input changes and re-run.
  useEffect(() => {
    if (!recursive) return;
    if (recursiveDebounceRef.current != null) {
      window.clearTimeout(recursiveDebounceRef.current);
    }
    recursiveDebounceRef.current = window.setTimeout(() => {
      runRecursive(search);
    }, 300);
    return () => {
      if (recursiveDebounceRef.current != null) {
        window.clearTimeout(recursiveDebounceRef.current);
      }
    };
  }, [search, recursive, runRecursive]);

  // ─── Visible entries (filter + sort) ───────────────────────
  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();

    // Source list: recursive results when toggle is on, otherwise the
    // current folder's listing.
    const source: ExplorerEntry[] = recursive ? recursiveResults : entries;

    // Apply name search (already applied during recursive scan, but text
    // could include filtering tweaks the user is typing live).
    let list = q
      ? source.filter((e) => e.name.toLowerCase().includes(q))
      : source;

    // Apply kind filter (always passes folders unless we're in recursive
    // mode where folders aren't returned anyway).
    if (kindFilter !== "all") {
      list = list.filter((e) =>
        e.type === "folder"
          ? !recursive
          : fileKind(e.name) === kindFilter,
      );
    }

    const folders = list.filter((e) => e.type === "folder");
    const files = list.filter((e) => e.type === "file");

    const cmp = (a: ExplorerEntry, b: ExplorerEntry) => {
      let result = 0;
      if (sort.key === "name") {
        result = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      } else if (sort.key === "size") {
        const av = a.type === "file" ? a.size : -1;
        const bv = b.type === "file" ? b.size : -1;
        result = av - bv;
      } else if (sort.key === "lastModified") {
        const av = a.type === "file" && a.lastModified ? a.lastModified.getTime() : 0;
        const bv = b.type === "file" && b.lastModified ? b.lastModified.getTime() : 0;
        result = av - bv;
      }
      return sort.order === "asc" ? result : -result;
    };

    folders.sort(cmp);
    files.sort(cmp);
    return [...folders, ...files];
  }, [entries, recursive, recursiveResults, search, sort, kindFilter]);

  // ─── Selection ────────────────────────────────────────────
  const toggleSelected = useCallback((key: string) => {
    setSelection((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const selectRange = useCallback(
    (fromIndex: number, toIndex: number) => {
      const lo = Math.min(fromIndex, toIndex);
      const hi = Math.max(fromIndex, toIndex);
      const range = visibleEntries.slice(lo, hi + 1).map((e) => e.key);
      setSelection((cur) => {
        const next = new Set(cur);
        for (const k of range) next.add(k);
        return next;
      });
    },
    [visibleEntries],
  );

  const selectMany = useCallback((keys: string[]) => {
    setSelection((cur) => {
      const next = new Set(cur);
      for (const k of keys) next.add(k);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelection(new Set());
    setSelectionAnchor(null);
  }, []);

  const selectAllVisible = useCallback(() => {
    setSelection((cur) => {
      const allKeys = visibleEntries.map((e) => e.key);
      const allSelected = allKeys.every((k) => cur.has(k));
      if (allSelected) return new Set();
      return new Set(allKeys);
    });
  }, [visibleEntries]);

  const isAllVisibleSelected =
    visibleEntries.length > 0 &&
    visibleEntries.every((e) => selection.has(e.key));
  const isSomeVisibleSelected =
    !isAllVisibleSelected && visibleEntries.some((e) => selection.has(e.key));

  // hasMore is meaningful only for the regular (non-recursive) listing.
  const hasMore = !recursive && !!continuationToken;

  return {
    client: clientRef.current,
    prefix,
    entries,
    visibleEntries,
    loading: recursive ? recursiveLoading && recursiveResults.length === 0 : loading,
    error,
    loadingMore,
    hasMore,
    loadMore,
    refresh,
    search,
    setSearch,
    kindFilter,
    setKindFilter,
    recursive,
    setRecursive,
    recursiveProgress,
    recursiveLoading,
    cancelRecursive,
    sort,
    setSort,
    viewMode,
    setViewMode,
    selection,
    toggleSelected,
    selectRange,
    selectMany,
    clearSelection,
    selectAllVisible,
    isAllVisibleSelected,
    isSomeVisibleSelected,
    selectionAnchor,
    setSelectionAnchor,
  };
}
