/**
 * Persistent sidebar shown on every page. Uses TanStack Router <Link> for
 * navigation so each page is a real URL the user can bookmark and share.
 */

import { useState } from "react";
import {
  BookOpen,
  Database,
  HardDrive,
  Home,
  Plus,
  Pencil,
  Trash2,
  Lock,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { GithubIcon } from "@/components/ui/GithubIcon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { BucketCredentials } from "@/types";

interface SidebarProps {
  buckets: BucketCredentials[];
  /** Resolved from the current /explorer/$bucketId route, or null. */
  activeBucketId: string | null;
  onAdd: () => void;
  onEdit: (b: BucketCredentials) => void;
  onClearAll: () => void;
  /** Mobile sidebar visibility */
  open: boolean;
  onCloseMobile: () => void;
}

const navLinkClass =
  "mb-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition";
const navLinkActiveClass =
  "bg-brand-50 text-brand-700 [&_svg]:text-brand-600 dark:bg-slate-800 dark:text-brand-300 dark:[&_svg]:text-brand-400";
const navLinkInactiveClass =
  "text-slate-700 hover:bg-slate-50 [&_svg]:text-slate-400 dark:text-slate-300 dark:hover:bg-slate-800 dark:[&_svg]:text-slate-500";

export function Sidebar({
  buckets,
  activeBucketId,
  onAdd,
  onEdit,
  onClearAll,
  open,
  onCloseMobile,
}: SidebarProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <>
      {/* Backdrop for mobile */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-slate-900/40 transition-opacity dark:bg-black/60 sm:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-full w-72 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 sm:static sm:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <Link
            to="/"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-sm">
              <Database className="h-4 w-4" strokeWidth={2.5} />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                R2 Explorer
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Cloudflare R2 file manager
              </span>
            </span>
          </Link>
        </div>

        <nav className="px-3 pt-3" aria-label="Primary">
          <Link
            to="/"
            onClick={onCloseMobile}
            activeOptions={{ exact: true }}
            className={navLinkClass}
            activeProps={{ className: navLinkActiveClass }}
            inactiveProps={{ className: navLinkInactiveClass }}
          >
            <Home className="h-4 w-4 flex-shrink-0" />
            <span className="font-medium">Home</span>
          </Link>
          <Link
            to="/buckets"
            onClick={onCloseMobile}
            className={navLinkClass}
            activeProps={{ className: navLinkActiveClass }}
            inactiveProps={{ className: navLinkInactiveClass }}
          >
            <HardDrive className="h-4 w-4 flex-shrink-0" />
            <span className="font-medium">Connections</span>
          </Link>
          <Link
            to="/docs"
            onClick={onCloseMobile}
            className={navLinkClass}
            activeProps={{ className: navLinkActiveClass }}
            inactiveProps={{ className: navLinkInactiveClass }}
          >
            <BookOpen className="h-4 w-4 flex-shrink-0" />
            <span className="font-medium">Documentation</span>
          </Link>
        </nav>

        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Buckets
          </p>
          <button
            onClick={onAdd}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Add connection"
            title="Add connection"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {buckets.length === 0 ? (
            <div className="mx-2 rounded-md border border-dashed border-slate-200 px-3 py-6 text-center dark:border-slate-700">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No connections yet.
              </p>
              <Button size="sm" onClick={onAdd} className="mt-3">
                <Plus className="h-3.5 w-3.5" />
                Add a bucket
              </Button>
            </div>
          ) : (
            buckets.map((b) => {
              const active = b.id === activeBucketId;
              return (
                <div key={b.id} className="group relative">
                  <Link
                    to="/explorer/$bucketId"
                    params={{ bucketId: b.id }}
                    // Explicitly reset search params: switching to a different
                    // bucket should not carry over the previous bucket's
                    // `?path=...`, since it points to a folder that doesn't
                    // exist in the new bucket.
                    search={{ path: undefined }}
                    onClick={onCloseMobile}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left transition",
                      active
                        ? "bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800",
                    )}
                  >
                    <Database
                      className={cn(
                        "h-4 w-4 flex-shrink-0",
                        active
                          ? "text-brand-600 dark:text-brand-400"
                          : "text-slate-400 dark:text-slate-500",
                      )}
                    />
                    <div className="min-w-0 flex-1 pr-6">
                      <p className="truncate text-sm font-medium">{b.name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {b.bucketName}
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(b);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 opacity-0 transition hover:bg-slate-200 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-slate-700"
                    aria-label={`Edit ${b.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Theme
            </span>
            <ThemeToggle />
          </div>

          {buckets.length > 0 ? (
            confirmClear ? (
              <div className="space-y-2 rounded-md bg-red-50 p-2 dark:bg-red-950/40">
                <p className="text-xs text-red-700 dark:text-red-300">
                  Remove all saved credentials from this browser?
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                  >
                    Yes, clear
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear local credentials
              </button>
            )
          ) : null}
          <div className="mt-2 flex items-center justify-between px-2">
            <span className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
              <Lock className="h-3 w-3" />
              Stored locally
            </span>
            <a
              href="https://github.com/noyonalways/r2-explorer"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
            >
              <GithubIcon className="h-3 w-3" />
              Source
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
