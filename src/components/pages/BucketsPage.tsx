import { useState } from "react";
import {
  ArrowRight,
  Database,
  ExternalLink,
  Pencil,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/Button";
import { useBuckets } from "@/hooks/useBuckets";
import { useToast } from "@/components/ui/Toast";
import { useAppShell } from "@/context/AppShellContext";
import { testConnection } from "@/lib/r2Client";
import {
  formatRelative,
  recordConnectionStatus,
  useConnectionStatus,
  useNow,
} from "@/hooks/useConnectionStatus";
import { BucketStatsPanel } from "@/components/BucketStatsPanel";
import { ImportExportConnections } from "@/components/ImportExportConnections";
import type { BucketCredentials } from "@/types";

export function BucketsPage() {
  const { buckets } = useBuckets();
  const { openAddBucket, openEditBucket } = useAppShell();

  return (
    <div className="flex-1 overflow-auto">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Connections
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              All bucket credentials are kept in your browser&apos;s local
              storage. Add as many as you like.
            </p>
          </div>
          <Button onClick={openAddBucket}>
            <Plus className="h-4 w-4" />
            Add connection
          </Button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Backup:
          </span>
          <ImportExportConnections />
        </div>

        {buckets.length === 0 ? (
          <div className="mt-8 rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Database className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              No connections yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Add your first connection to get started. You&apos;ll need an R2
              API token from the Cloudflare dashboard.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button onClick={openAddBucket}>
                <Plus className="h-3.5 w-3.5" />
                Add connection
              </Button>
              <Link to="/docs" className="btn-secondary text-xs">
                Read the setup guide
              </Link>
            </div>
          </div>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {buckets.map((b) => (
              <BucketCard
                key={b.id}
                bucket={b}
                onEdit={() => openEditBucket(b.id)}
              />
            ))}
          </ul>
        )}

        <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Security reminder</p>
          <p className="mt-1">
            R2 access keys are sensitive. Keep them scoped to a single bucket
            with the minimum permissions you need (read or read/write). You can
            wipe every credential from this device in the sidebar at any time.
          </p>
        </div>
      </div>
    </div>
  );
}

function BucketCard({
  bucket,
  onEdit,
}: {
  bucket: BucketCredentials;
  onEdit: () => void;
}) {
  const { toast } = useToast();
  const [testing, setTesting] = useState(false);
  // The status is read from the persistent store, so it survives navigations
  // and page reloads (and stays in sync between visible cards).
  const entry = useConnectionStatus(bucket.id);
  // Tick once a minute so the "x m ago" label refreshes even if nothing else changes.
  useNow(60_000);

  async function handleTest() {
    setTesting(true);
    const res = await testConnection(bucket);
    setTesting(false);
    if (res.ok) {
      recordConnectionStatus(bucket.id, { ok: true });
      toast({ variant: "success", title: "Connection OK" });
    } else {
      recordConnectionStatus(bucket.id, { ok: false, error: res.error });
      toast({
        variant: "error",
        title: "Connection failed",
        description: res.error,
      });
    }
  }

  const statusBadge = (() => {
    if (!entry) {
      return (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Untested
        </span>
      );
    }
    if (entry.status === "ok") {
      return (
        <span
          className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
          title={`Tested ${formatRelative(entry.testedAt)}`}
        >
          Reachable · {formatRelative(entry.testedAt)}
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300"
        title={entry.error ?? `Tested ${formatRelative(entry.testedAt)}`}
      >
        Unreachable · {formatRelative(entry.testedAt)}
      </span>
    );
  })();

  return (
    <li className="card flex flex-col p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-slate-800 dark:text-brand-400">
          <Database className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {bucket.name}
          </h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {bucket.bucketName}
          </p>
        </div>
        {statusBadge}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="col-span-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="font-medium">Endpoint:</span>
          <code className="truncate font-mono">
            {bucket.accountId.slice(0, 8)}….r2.cloudflarestorage.com
          </code>
        </div>
        {bucket.publicBaseUrl ? (
          <div className="col-span-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="font-medium">Public:</span>
            <a
              className="inline-flex items-center gap-1 truncate text-brand-600 hover:underline dark:text-brand-400"
              href={bucket.publicBaseUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {bucket.publicBaseUrl}
              <ExternalLink className="h-3 w-3 flex-shrink-0" />
            </a>
          </div>
        ) : null}
        <div className="col-span-2 text-slate-500 dark:text-slate-400">
          Added{" "}
          {new Date(bucket.createdAt).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
          {entry?.status === "error" && entry.error ? (
            <>
              <br />
              <span className="text-red-600 dark:text-red-400">
                Last error: {entry.error}
              </span>
            </>
          ) : null}
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/explorer/$bucketId"
          params={{ bucketId: bucket.id }}
          search={{ path: undefined }}
          className="btn-primary text-xs"
        >
          Open
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleTest}
          loading={testing}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {entry ? "Re-test" : "Test"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      </div>

      <BucketStatsPanel bucket={bucket} />
    </li>
  );
}
