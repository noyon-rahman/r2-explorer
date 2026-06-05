/**
 * Compact bucket switcher rendered in the explorer header. Lets the user
 * jump between connections without opening the sidebar - especially useful
 * on small screens where the sidebar is hidden behind a hamburger menu.
 */

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Database, Plus } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import type { BucketCredentials } from "@/types";

interface BucketSwitcherProps {
  buckets: BucketCredentials[];
  activeBucketId: string;
  onAddBucket: () => void;
}

export function BucketSwitcher({
  buckets,
  activeBucketId,
  onAddBucket,
}: BucketSwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape, just like a real menu.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const active = buckets.find((b) => b.id === activeBucketId);
  if (!active) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex max-w-[160px] items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition sm:max-w-[200px]",
          "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
          "dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
        )}
        title="Switch bucket"
      >
        <Database className="h-3.5 w-3.5 flex-shrink-0 text-brand-500 dark:text-brand-400" />
        <span className="truncate">{active.name}</span>
        <ChevronDown className="h-3 w-3 flex-shrink-0 text-slate-400 dark:text-slate-500" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg animate-scale-in dark:border-slate-700 dark:bg-slate-800"
        >
          <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Connections
          </p>
          <div className="scrollbar-thin max-h-72 overflow-y-auto">
            {buckets.map((b) => {
              const isActive = b.id === activeBucketId;
              return (
                <Link
                  key={b.id}
                  to="/explorer/$bucketId"
                  params={{ bucketId: b.id }}
                  search={{ path: undefined }}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 text-sm transition",
                    isActive
                      ? "bg-brand-50 text-brand-700 dark:bg-slate-700 dark:text-brand-300"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700",
                  )}
                >
                  <Database
                    className={cn(
                      "h-4 w-4 flex-shrink-0",
                      isActive
                        ? "text-brand-600 dark:text-brand-400"
                        : "text-slate-400 dark:text-slate-500",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{b.name}</span>
                    <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {b.bucketName}
                    </span>
                  </span>
                  {isActive ? (
                    <Check className="h-3.5 w-3.5 flex-shrink-0 text-brand-600 dark:text-brand-400" />
                  ) : null}
                </Link>
              );
            })}
          </div>
          <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onAddBucket();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Plus className="h-4 w-4" />
            Add connection
          </button>
        </div>
      )}
    </div>
  );
}
