/**
 * Inline "storage usage" panel rendered inside each BucketCard. Computing
 * stats requires walking every object in the bucket, so the scan is opt-in:
 * the user clicks "Compute storage usage" and a streaming progress indicator
 * shows objects scanned + running total. The result is cached in memory for
 * the rest of the session via `useBucketStats`.
 */

import { Activity, RefreshCcw, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useBucketStats } from "@/hooks/useBucketStats";
import { formatBytes, formatDate } from "@/lib/utils";
import type { BucketCredentials } from "@/types";

interface Props {
  bucket: BucketCredentials;
}

const TOP_EXTENSION_COUNT = 5;

export function BucketStatsPanel({ bucket }: Props) {
  const { state, compute, cancel } = useBucketStats(bucket.id);

  if (!state) {
    return (
      <div className="mt-3 flex items-center justify-between rounded-md border border-dashed border-slate-200 px-3 py-2 dark:border-slate-700">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Storage usage not computed yet.
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void compute(bucket)}
          className="h-6 px-2 text-[11px]"
        >
          <Activity className="h-3 w-3" />
          Compute
        </Button>
      </div>
    );
  }

  if (state.status === "running") {
    const snap = state.snapshot;
    return (
      <div className="mt-3 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 dark:border-brand-900/60 dark:bg-brand-950/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-brand-800 dark:text-brand-200">
            <Spinner className="h-3 w-3 text-brand-500" />
            <span>
              Scanning... {snap?.objectCount.toLocaleString() ?? 0} objects ·{" "}
              {formatBytes(snap?.totalBytes ?? 0)}
            </span>
          </div>
          <button
            type="button"
            onClick={cancel}
            className="rounded p-0.5 text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-900/60"
            aria-label="Cancel scan"
            title="Cancel scan"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 dark:border-red-900/60 dark:bg-red-950/30">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] text-red-700 dark:text-red-300">
            {state.error || "Scan failed"}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void compute(bucket)}
            className="h-6 px-2 text-[11px]"
          >
            <RefreshCcw className="h-3 w-3" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const snap = state.snapshot ?? {
    objectCount: 0,
    totalBytes: 0,
    folderCount: 0,
    byExtension: {} as Record<string, { count: number; bytes: number }>,
    lastModified: null,
    aborted: false,
  };

  // Top file types by total bytes.
  const topExtensions = Object.entries(snap.byExtension)
    .map(([ext, v]) => ({ ext: ext || "(no ext)", ...v }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, TOP_EXTENSION_COUNT);

  // Lightweight stacked bar that visualizes the share of each top type.
  const totalShownBytes = topExtensions.reduce((acc, t) => acc + t.bytes, 0);

  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
      <div className="flex items-start justify-between gap-2">
        <div className="grid flex-1 grid-cols-3 gap-2 text-xs">
          <Stat label="Objects" value={snap.objectCount.toLocaleString()} />
          <Stat label="Size" value={formatBytes(snap.totalBytes)} />
          <Stat label="Top folders" value={String(snap.folderCount)} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void compute(bucket)}
          className="h-6 px-2 text-[11px]"
          aria-label="Refresh stats"
          title="Refresh stats"
        >
          <RefreshCcw className="h-3 w-3" />
        </Button>
      </div>

      {topExtensions.length > 0 && totalShownBytes > 0 && (
        <div className="mt-3">
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            {topExtensions.map((t, i) => (
              <div
                key={t.ext}
                className={STACK_COLORS[i % STACK_COLORS.length]}
                style={{ width: `${(t.bytes / totalShownBytes) * 100}%` }}
                title={`${t.ext} — ${formatBytes(t.bytes)} (${t.count} files)`}
              />
            ))}
          </div>
          <ul className="mt-2 space-y-0.5">
            {topExtensions.map((t, i) => (
              <li
                key={t.ext}
                className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className={`inline-block h-2 w-2 flex-shrink-0 rounded-sm ${STACK_COLORS[i % STACK_COLORS.length]}`}
                    aria-hidden="true"
                  />
                  <span className="font-mono">{t.ext}</span>
                  <span className="text-slate-400 dark:text-slate-500">
                    · {t.count.toLocaleString()} files
                  </span>
                </span>
                <span className="flex-shrink-0 tabular-nums">
                  {formatBytes(t.bytes)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
        {snap.lastModified
          ? `Most recent object: ${formatDate(snap.lastModified)}`
          : "No objects in this bucket."}
        {state.finishedAt
          ? ` · Scanned ${formatDate(state.finishedAt)}`
          : null}
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p
        className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
        title={value}
      >
        {value}
      </p>
    </div>
  );
}

// Rotating colour palette for the stacked bar. Kept short so the same colour
// only repeats in the unlikely case that a bucket has more than 5 distinct
// top file types displayed (we currently cap at 5).
const STACK_COLORS = [
  "bg-brand-500",
  "bg-emerald-500",
  "bg-sky-500",
  "bg-violet-500",
  "bg-amber-500",
];
