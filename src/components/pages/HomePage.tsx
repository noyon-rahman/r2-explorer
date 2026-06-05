import {
  ArrowRight,
  BookOpen,
  Database,
  FolderTree,
  Lock,
  Plus,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/Button";
import { useBuckets } from "@/hooks/useBuckets";
import { useAppShell } from "@/context/AppShellContext";

const FEATURES = [
  {
    icon: Upload,
    title: "Upload & download",
    body: "Drag-and-drop, bulk uploads, multipart for large files, and one-click downloads.",
  },
  {
    icon: FolderTree,
    title: "Folders & navigation",
    body: "Create folders, browse with breadcrumbs, search and sort however you like.",
  },
  {
    icon: Share2,
    title: "Share with presigned URLs",
    body: "Generate temporary, signed links you can send to anyone. Custom expiry supported.",
  },
  {
    icon: Trash2,
    title: "Bulk operations",
    body: "Multi-select to delete, download, or move many files at once.",
  },
  {
    icon: Database,
    title: "Multiple buckets",
    body: "Save as many R2 connections as you want and switch between them instantly.",
  },
  {
    icon: Lock,
    title: "Privacy first",
    body: "Credentials never leave your browser. Everything is stored in local storage.",
  },
];

export function HomePage() {
  const { buckets } = useBuckets();
  const { openAddBucket } = useAppShell();
  const firstBucket = buckets[0];

  return (
    <div className="flex-1 overflow-auto">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-lg">
            <Database className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
            R2 Explorer
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            A fast, private, client-only file manager for Cloudflare R2.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {firstBucket ? (
              <Link
                to="/explorer/$bucketId"
                params={{ bucketId: firstBucket.id }}
                search={{ path: undefined }}
                className="btn-primary"
              >
                Open {firstBucket.name}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Button onClick={openAddBucket}>
                <Plus className="h-4 w-4" />
                Connect your first bucket
              </Button>
            )}
            <Link to="/docs" className="btn-secondary">
              <BookOpen className="h-4 w-4" />
              Read the docs
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-4">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-slate-800 dark:text-brand-400">
                <f.icon className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {f.title}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {f.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-lg card border border-slate-200 p-5 text-sm text-slate-600 dark:border-slate-800  dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-slate-100">New here?</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Read the documentation for a step-by-step guide to creating R2
            tokens, configuring CORS, and using every feature.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/docs" className="btn-primary text-xs">
              <BookOpen className="h-3.5 w-3.5" />
              Documentation
            </Link>
            <Link to="/buckets" className="btn-secondary text-xs">
              <Database className="h-3.5 w-3.5" />
              Manage connections
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
