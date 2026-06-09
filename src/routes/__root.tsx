/**
 * Root route. Hosts the persistent layout (sidebar + outlet), the global
 * bucket-form modal, and the AppShellProvider so any nested route can open
 * dialogs or toggle the mobile sidebar without prop drilling.
 */

import { Suspense, lazy, useMemo, type ReactNode } from "react";
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  useMatchRoute,
} from "@tanstack/react-router";
import { Database, Menu } from "lucide-react";

import { Sidebar } from "@/components/layout/Sidebar";
import { BucketFormModal } from "@/components/BucketFormModal";
import { useToast } from "@/components/ui/Toast";
import { useBuckets } from "@/hooks/useBuckets";
import {
  AppShellProvider,
  useAppShell,
} from "@/context/AppShellContext";
import { NotFoundPage } from "@/components/NotFoundPage";

// Devtools are bundle-heavy, so we lazy-load them in dev only.
const RouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((m) => ({
        default: m.TanStackRouterDevtools,
      })),
    )
  : () => null;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { title: "R2 Explorer" },
      {
        name: "description",
        content:
          "R2 Explorer is a fast, private, client-only file explorer for Cloudflare R2. Manage your buckets, upload, download, share, and organize files — all from your browser.",
      },
      { name: "theme-color", content: "#0f172a" },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundPage,
});

function RootComponent() {
  return (
    <>
      <HeadContent />
      <AppShellProvider>
        <RootShell>
          <Outlet />
        </RootShell>
        {import.meta.env.DEV ? (
          <Suspense fallback={null}>
            <RouterDevtools position="bottom-right" />
          </Suspense>
        ) : null}
      </AppShellProvider>
    </>
  );
}

function RootShell({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const {
    buckets,
    addBucket,
    updateBucket,
    removeBucket,
    clearAll,
  } = useBuckets();

  const {
    bucketModal,
    openAddBucket,
    openEditBucket,
    closeBucketModal,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar,
  } = useAppShell();

  const matchRoute = useMatchRoute();
  const explorerMatch = matchRoute({ to: "/explorer/$bucketId", fuzzy: true });
  const activeBucketId =
    explorerMatch && typeof explorerMatch === "object" && "bucketId" in explorerMatch
      ? (explorerMatch.bucketId as string)
      : null;

  const editingBucket = useMemo(() => {
    if (bucketModal.open && bucketModal.mode === "edit") {
      return buckets.find((b) => b.id === bucketModal.bucketId) ?? null;
    }
    return null;
  }, [bucketModal, buckets]);

  function handleBucketSave(data: Parameters<typeof addBucket>[0]) {
    if (bucketModal.open && bucketModal.mode === "edit") {
      updateBucket(bucketModal.bucketId, data);
      toast({ variant: "success", title: "Connection updated" });
    } else {
      addBucket(data);
      toast({ variant: "success", title: "Connection saved" });
    }
    closeBucketModal();
  }

  function handleBucketDelete() {
    if (!editingBucket) return;
    if (!confirm(`Remove "${editingBucket.name}" from this browser?`)) return;
    removeBucket(editingBucket.id);
    toast({ variant: "success", title: "Connection removed" });
    closeBucketModal();
  }

  return (
    <div className="flex h-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        buckets={buckets}
        activeBucketId={activeBucketId}
        onAdd={openAddBucket}
        onEdit={(b) => openEditBucket(b.id)}
        onClearAll={clearAll}
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 sm:hidden">
          <button
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            onClick={toggleSidebar}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <Database className="h-4 w-4 text-brand-500" />
            R2 Explorer
          </Link>
        </div>

        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>

      <BucketFormModal
        open={bucketModal.open}
        initial={editingBucket}
        onClose={closeBucketModal}
        onSave={handleBucketSave}
        onDelete={editingBucket ? handleBucketDelete : undefined}
      />
    </div>
  );
}
