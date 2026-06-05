/**
 * /explorer/$bucketId page.
 *
 * The current folder prefix is encoded in the URL (?path=foo/bar/) so links
 * to deep folders can be bookmarked and shared.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";

import { useBuckets } from "@/hooks/useBuckets";
import { useFiles } from "@/hooks/useFiles";
import { useToast } from "@/components/ui/Toast";
import { useAppShell } from "@/context/AppShellContext";

import { Breadcrumb } from "@/components/Breadcrumb";
import { Toolbar } from "@/components/Toolbar";
import { FileList } from "@/components/FileList";
import { FileGrid } from "@/components/FileGrid";
import { EmptyState } from "@/components/EmptyState";
import { BucketSwitcher } from "@/components/layout/BucketSwitcher";

import { CreateFolderModal } from "@/components/modals/CreateFolderModal";
import { UploadModal } from "@/components/modals/UploadModal";
import { RenameModal } from "@/components/modals/RenameModal";
import { ShareModal } from "@/components/modals/ShareModal";
import { DeleteConfirmModal } from "@/components/modals/DeleteConfirmModal";
import { PreviewModal } from "@/components/modals/PreviewModal";
import { MoveModal } from "@/components/modals/MoveModal";
import { CopyModal } from "@/components/modals/CopyModal";
import { MetadataModal } from "@/components/modals/MetadataModal";

import {
  deleteFolderRecursive,
  deleteObjects,
  errorMessage,
  getObjectBlob,
  getPresignedDownloadUrl,
  listAllFilesRecursive,
} from "@/lib/r2Client";
import { downloadBlob, formatBytes } from "@/lib/utils";
import type { ExplorerEntry, FileEntry } from "@/types";
import { Button } from "@/components/ui/Button";

type DeleteTarget =
  | { kind: "single"; entry: ExplorerEntry }
  | { kind: "bulk"; entries: ExplorerEntry[] };

type CopyTarget =
  | { kind: "single"; entry: ExplorerEntry }
  | { kind: "bulk"; entries: ExplorerEntry[] };

export function ExplorerPage() {
  const { toast } = useToast();
  const { openEditBucket, openAddBucket } = useAppShell();

  const { bucketId } = useParams({ from: "/explorer/$bucketId" });
  const search = useSearch({ from: "/explorer/$bucketId" });
  const navigate = useNavigate();

  const { buckets, setActiveBucketId } = useBuckets();
  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === bucketId) ?? null,
    [buckets, bucketId],
  );

  useEffect(() => {
    if (activeBucket) setActiveBucketId(activeBucket.id);
  }, [activeBucket, setActiveBucketId]);

  const rawPath = (search as { path?: string }).path ?? "";
  const prefix = useMemo(() => {
    if (!rawPath) return "";
    return rawPath.endsWith("/") ? rawPath : rawPath + "/";
  }, [rawPath]);

  const setPrefix = useCallback(
    (p: string) => {
      const normalized = p && !p.endsWith("/") ? p + "/" : p;
      navigate({
        to: "/explorer/$bucketId",
        params: { bucketId },
        search: { path: normalized || undefined },
        replace: false,
      });
    },
    [navigate, bucketId],
  );

  const files = useFiles({ bucket: activeBucket, prefix });

  // ─── Modal state (page-local) ────────────────────────────────
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [uploadState, setUploadState] = useState<{
    open: boolean;
    folderMode: boolean;
    initialFiles?: File[];
  }>({ open: false, folderMode: false });
  const [renameTarget, setRenameTarget] = useState<ExplorerEntry | null>(null);
  const [shareKey, setShareKey] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [copyTarget, setCopyTarget] = useState<CopyTarget | null>(null);
  const [metadataTarget, setMetadataTarget] = useState<FileEntry | null>(null);

  const previewEntry = useMemo(
    () =>
      previewKey
        ? files.entries.find(
            (e) => e.type === "file" && e.key === previewKey,
          ) ?? null
        : null,
    [previewKey, files.entries],
  );

  const selectedEntries = useMemo(() => {
    return files.visibleEntries.filter((e) => files.selection.has(e.key));
  }, [files.visibleEntries, files.selection]);

  const selectionStats = useMemo(() => {
    let bytes = 0;
    let hasFolder = false;
    for (const e of selectedEntries) {
      if (e.type === "file") bytes += e.size;
      else hasFolder = true;
    }
    return { bytes, hasFolder };
  }, [selectedEntries]);

  // Files in the current view used for prev/next preview navigation.
  const previewFiles = useMemo(
    () => files.visibleEntries.filter((e) => e.type === "file"),
    [files.visibleEntries],
  );
  const previewIndex = useMemo(
    () =>
      previewKey ? previewFiles.findIndex((e) => e.key === previewKey) : -1,
    [previewFiles, previewKey],
  );
  const previewPrevKey =
    previewIndex > 0 ? previewFiles[previewIndex - 1].key : null;
  const previewNextKey =
    previewIndex >= 0 && previewIndex < previewFiles.length - 1
      ? previewFiles[previewIndex + 1].key
      : null;

  // ─── Selection handlers ──────────────────────────────────────
  // Selection toggle that handles plain clicks AND Shift+click range select.
  const handleSelectionToggle = useCallback(
    (key: string, options?: { range?: boolean; index?: number }) => {
      if (
        options?.range &&
        typeof options.index === "number" &&
        files.selectionAnchor != null
      ) {
        // Range select: extend from the previous anchor.
        files.selectRange(files.selectionAnchor, options.index);
        return;
      }
      files.toggleSelected(key);
      if (typeof options?.index === "number") {
        files.setSelectionAnchor(options.index);
      }
    },
    [files],
  );

  // ─── Actions ─────────────────────────────────────────────────
  const handleOpenFolder = useCallback(
    (key: string) => setPrefix(key),
    [setPrefix],
  );

  const handlePreview = useCallback((key: string) => {
    setPreviewKey(key);
  }, []);

  const handleDownload = useCallback(
    async (key: string) => {
      if (!files.client || !activeBucket) return;
      try {
        const blob = await getObjectBlob(
          files.client,
          activeBucket.bucketName,
          key,
        );
        const idx = key.lastIndexOf("/");
        const name = idx < 0 ? key : key.slice(idx + 1);
        downloadBlob(blob, name);
      } catch (e) {
        toast({
          variant: "error",
          title: "Download failed",
          description: errorMessage(e),
        });
      }
    },
    [files.client, activeBucket, toast],
  );

  const handleShare = useCallback((key: string) => setShareKey(key), []);

  const handleOpenInNewTab = useCallback(
    async (key: string) => {
      if (!files.client || !activeBucket) return;
      // Open the placeholder window synchronously so popup blockers don't
      // complain about an async-triggered window.open after the await.
      const win = window.open("about:blank", "_blank", "noopener,noreferrer");
      try {
        const url = await getPresignedDownloadUrl(
          files.client,
          activeBucket.bucketName,
          key,
          600,
        );
        if (win) {
          win.location.href = url;
        } else {
          window.open(url, "_blank", "noopener,noreferrer");
        }
      } catch (e) {
        win?.close();
        toast({
          variant: "error",
          title: "Could not open file",
          description: errorMessage(e),
        });
      }
    },
    [files.client, activeBucket, toast],
  );

  const handleRename = useCallback(
    (entry: ExplorerEntry) => setRenameTarget(entry),
    [],
  );
  const handleDeleteSingle = useCallback(
    (entry: ExplorerEntry) => setDeleteTarget({ kind: "single", entry }),
    [],
  );
  const handleCopySingle = useCallback(
    (entry: ExplorerEntry) => setCopyTarget({ kind: "single", entry }),
    [],
  );
  const handleEditMetadata = useCallback((entry: ExplorerEntry) => {
    if (entry.type === "file") setMetadataTarget(entry);
  }, []);

  async function performDelete(target: DeleteTarget) {
    if (!files.client || !activeBucket) return;
    try {
      let count = 0;
      const entries = target.kind === "single" ? [target.entry] : target.entries;
      const fileKeys = entries.filter((e) => e.type === "file").map((e) => e.key);
      const folders = entries.filter((e) => e.type === "folder");

      if (fileKeys.length > 0) {
        await deleteObjects(files.client, activeBucket.bucketName, fileKeys);
        count += fileKeys.length;
      }
      for (const folder of folders) {
        const removed = await deleteFolderRecursive(
          files.client,
          activeBucket.bucketName,
          folder.key,
        );
        count += removed;
      }
      toast({
        variant: "success",
        title: `Deleted ${count} object${count === 1 ? "" : "s"}`,
      });
      files.clearSelection();
      await files.refresh();
    } catch (e) {
      toast({
        variant: "error",
        title: "Delete failed",
        description: errorMessage(e),
      });
      throw e;
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleBulkDownload() {
    if (!files.client || !activeBucket) return;
    if (selectedEntries.length === 0) return;
    if (selectedEntries.length === 1 && selectedEntries[0].type === "file") {
      await handleDownload(selectedEntries[0].key);
      return;
    }

    toast({
      variant: "default",
      title: "Preparing zip...",
      description: "Collecting files. Large folders may take a moment.",
    });

    try {
      const allFiles: { key: string; relative: string }[] = [];
      for (const entry of selectedEntries) {
        if (entry.type === "file") {
          allFiles.push({ key: entry.key, relative: entry.name });
        } else {
          const inner = await listAllFilesRecursive(
            files.client,
            activeBucket.bucketName,
            entry.key,
          );
          for (const f of inner) {
            const trimmedPrefix = entry.key.endsWith("/")
              ? entry.key
              : entry.key + "/";
            const relative = entry.name + "/" + f.key.slice(trimmedPrefix.length);
            allFiles.push({ key: f.key, relative });
          }
        }
      }

      if (allFiles.length === 0) {
        toast({ variant: "warning", title: "Nothing to download" });
        return;
      }

      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let downloadedBytes = 0;
      for (const item of allFiles) {
        const blob = await getObjectBlob(
          files.client,
          activeBucket.bucketName,
          item.key,
        );
        zip.file(item.relative, blob);
        downloadedBytes += blob.size;
      }

      const content = await zip.generateAsync({ type: "blob" });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
      downloadBlob(content, `r2-explorer-${stamp}.zip`);
      toast({
        variant: "success",
        title: `Zipped ${allFiles.length} files`,
        description: formatBytes(downloadedBytes),
      });
    } catch (e) {
      toast({
        variant: "error",
        title: "Bulk download failed",
        description: errorMessage(e),
      });
    }
  }

  function handleBulkDelete() {
    if (selectedEntries.length === 0) return;
    setDeleteTarget({ kind: "bulk", entries: selectedEntries });
  }

  function handleBulkMove() {
    if (selectedEntries.length === 0) return;
    setMoveOpen(true);
  }

  function handleBulkCopy() {
    if (selectedEntries.length === 0) return;
    setCopyTarget({ kind: "bulk", entries: selectedEntries });
  }

  function handleDropFiles(droppedFiles: File[]) {
    setUploadState({ open: true, folderMode: false, initialFiles: droppedFiles });
  }

  // Entries passed to the active CopyModal: a single entry or the selection.
  const copyEntries = useMemo(() => {
    if (!copyTarget) return [] as ExplorerEntry[];
    return copyTarget.kind === "single" ? [copyTarget.entry] : copyTarget.entries;
  }, [copyTarget]);

  // ─── Keyboard shortcuts ──────────────────────────────────────
  const anyModalOpen =
    createFolderOpen ||
    uploadState.open ||
    !!renameTarget ||
    !!shareKey ||
    !!previewKey ||
    !!deleteTarget ||
    moveOpen ||
    !!copyTarget ||
    !!metadataTarget;

  useEffect(() => {
    if (!activeBucket) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditable =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable;
      if (anyModalOpen) return;

      if ((e.metaKey || e.ctrlKey) && (e.key === "a" || e.key === "A")) {
        if (isEditable) return;
        e.preventDefault();
        files.selectAllVisible();
        return;
      }

      if (isEditable) return;

      if (e.key === "Escape") {
        if (files.selection.size > 0) {
          e.preventDefault();
          files.clearSelection();
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedEntries.length === 0) return;
        e.preventDefault();
        setDeleteTarget({ kind: "bulk", entries: selectedEntries });
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeBucket, anyModalOpen, files, selectedEntries]);

  // ─── No bucket / not found ───────────────────────────────────
  if (!activeBucket) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="max-w-md text-center">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Connection not found
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            We couldn&apos;t find a bucket connection with id{" "}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{bucketId}</code> in this
            browser.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={openAddBucket}>Add a connection</Button>
            <Link to="/buckets" className="btn-secondary">
              Manage connections
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ─── Render ──────────────────────────────────────────────────
  return (
    <>
      <header className="hidden items-center gap-3 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 sm:flex sm:px-5">
        <Breadcrumb
          bucketName={activeBucket.name}
          prefix={files.prefix}
          onNavigate={setPrefix}
        />
        <div className="ml-auto flex items-center gap-2">
          {buckets.length > 1 ? (
            <BucketSwitcher
              buckets={buckets}
              activeBucketId={activeBucket.id}
              onAddBucket={openAddBucket}
            />
          ) : null}
          <button
            onClick={() => openEditBucket(activeBucket.id)}
            className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Edit connection"
            aria-label="Edit connection"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile breadcrumb (under the global mobile header) */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 sm:hidden">
        <div className="min-w-0 flex-1">
          <Breadcrumb
            bucketName={activeBucket.name}
            prefix={files.prefix}
            onNavigate={setPrefix}
          />
        </div>
        {buckets.length > 1 ? (
          <BucketSwitcher
            buckets={buckets}
            activeBucketId={activeBucket.id}
            onAddBucket={openAddBucket}
          />
        ) : null}
      </div>

      <section className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-5">
        <Toolbar
          search={files.search}
          onSearchChange={files.setSearch}
          onUpload={() => setUploadState({ open: true, folderMode: false })}
          onUploadFolder={() => setUploadState({ open: true, folderMode: true })}
          onCreateFolder={() => setCreateFolderOpen(true)}
          onRefresh={() => void files.refresh()}
          selectionCount={files.selection.size}
          selectionBytes={selectionStats.bytes}
          selectionHasFolder={selectionStats.hasFolder}
          onBulkDelete={handleBulkDelete}
          onBulkDownload={handleBulkDownload}
          onBulkMove={handleBulkMove}
          onBulkCopy={handleBulkCopy}
          onClearSelection={files.clearSelection}
          loading={files.loading}
          viewMode={files.viewMode}
          onViewModeChange={files.setViewMode}
          kindFilter={files.kindFilter}
          onKindFilterChange={files.setKindFilter}
          recursive={files.recursive}
          onRecursiveChange={files.setRecursive}
          recursiveProgress={files.recursiveProgress}
          recursiveLoading={files.recursiveLoading}
          onCancelRecursive={files.cancelRecursive}
        />

        <div className="min-h-0 flex-1">
          {files.viewMode === "grid" ? (
            <FileGrid
              entries={files.visibleEntries}
              loading={files.loading}
              error={files.error}
              selection={files.selection}
              onToggle={handleSelectionToggle}
              onOpenFolder={handleOpenFolder}
              onPreview={handlePreview}
              onDownload={handleDownload}
              onShare={handleShare}
              onOpenInNewTab={handleOpenInNewTab}
              onRename={handleRename}
              onDelete={handleDeleteSingle}
              onCopy={handleCopySingle}
              onEditMetadata={handleEditMetadata}
              hasMore={files.hasMore}
              onLoadMore={() => void files.loadMore()}
              loadingMore={files.loadingMore}
              onDropFiles={handleDropFiles}
              client={files.client}
              bucketName={activeBucket.bucketName}
              emptyState={
                <EmptyState
                  hasSearch={!!files.search}
                  onClearSearch={() => files.setSearch("")}
                  onUpload={() =>
                    setUploadState({ open: true, folderMode: false })
                  }
                  onCreateFolder={() => setCreateFolderOpen(true)}
                />
              }
            />
          ) : (
            <FileList
              entries={files.visibleEntries}
              loading={files.loading}
              error={files.error}
              selection={files.selection}
              onToggle={handleSelectionToggle}
              onOpenFolder={handleOpenFolder}
              onPreview={handlePreview}
              onDownload={handleDownload}
              onShare={handleShare}
              onOpenInNewTab={handleOpenInNewTab}
              onRename={handleRename}
              onDelete={handleDeleteSingle}
              onCopy={handleCopySingle}
              onEditMetadata={handleEditMetadata}
              sort={files.sort}
              onSortChange={files.setSort}
              isAllVisibleSelected={files.isAllVisibleSelected}
              isSomeVisibleSelected={files.isSomeVisibleSelected}
              onToggleSelectAll={files.selectAllVisible}
              hasMore={files.hasMore}
              onLoadMore={() => void files.loadMore()}
              loadingMore={files.loadingMore}
              onDropFiles={handleDropFiles}
              emptyState={
                <EmptyState
                  hasSearch={!!files.search}
                  onClearSearch={() => files.setSearch("")}
                  onUpload={() =>
                    setUploadState({ open: true, folderMode: false })
                  }
                  onCreateFolder={() => setCreateFolderOpen(true)}
                />
              }
            />
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {files.visibleEntries.length} item
            {files.visibleEntries.length === 1 ? "" : "s"}
            {files.recursive
              ? files.search
                ? ` matching "${files.search}" across the bucket`
                : " across the bucket"
              : files.search
                ? ` matching "${files.search}"`
                : " in this folder"}
            {files.hasMore ? " (more available)" : ""}
          </span>
          <span className="ml-auto">
            Endpoint:{" "}
            <code className="font-mono">
              {activeBucket.accountId.slice(0, 6)}…r2.cloudflarestorage.com
            </code>
          </span>
        </footer>
      </section>

      {/* ── Modals ─────────────────────────────────────────────── */}
      <CreateFolderModal
        open={createFolderOpen}
        client={files.client}
        bucketName={activeBucket.bucketName}
        prefix={files.prefix}
        onClose={() => setCreateFolderOpen(false)}
        onCreated={() => void files.refresh()}
      />

      <UploadModal
        open={uploadState.open}
        client={files.client}
        bucketName={activeBucket.bucketName}
        prefix={files.prefix}
        initialFiles={uploadState.initialFiles}
        folderMode={uploadState.folderMode}
        onClose={() =>
          setUploadState({ open: false, folderMode: false, initialFiles: undefined })
        }
        onComplete={() => void files.refresh()}
      />

      <RenameModal
        open={!!renameTarget}
        client={files.client}
        bucketName={activeBucket.bucketName}
        entry={renameTarget}
        onClose={() => setRenameTarget(null)}
        onRenamed={() => void files.refresh()}
      />

      <ShareModal
        open={!!shareKey}
        client={files.client}
        bucketName={activeBucket.bucketName}
        objectKey={shareKey}
        publicBaseUrl={activeBucket.publicBaseUrl}
        onClose={() => setShareKey(null)}
      />

      <PreviewModal
        open={!!previewKey}
        client={files.client}
        bucketName={activeBucket.bucketName}
        objectKey={previewKey}
        fileName={previewEntry?.type === "file" ? previewEntry.name : null}
        onClose={() => setPreviewKey(null)}
        onShare={(k) => {
          setPreviewKey(null);
          setShareKey(k);
        }}
        prevKey={previewPrevKey}
        nextKey={previewNextKey}
        onNavigate={(k) => setPreviewKey(k)}
      />

      <MoveModal
        open={moveOpen}
        client={files.client}
        bucketName={activeBucket.bucketName}
        entries={selectedEntries}
        currentPrefix={files.prefix}
        onClose={() => setMoveOpen(false)}
        onMoved={() => {
          files.clearSelection();
          void files.refresh();
        }}
      />

      <CopyModal
        open={!!copyTarget}
        client={files.client}
        bucketName={activeBucket.bucketName}
        entries={copyEntries}
        currentPrefix={files.prefix}
        onClose={() => setCopyTarget(null)}
        onCopied={() => {
          files.clearSelection();
          void files.refresh();
        }}
      />

      <MetadataModal
        open={!!metadataTarget}
        client={files.client}
        bucketName={activeBucket.bucketName}
        entry={metadataTarget}
        onClose={() => setMetadataTarget(null)}
        onSaved={() => void files.refresh()}
      />

      <DeleteConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        isFolder={
          deleteTarget?.kind === "single" &&
          deleteTarget.entry.type === "folder"
        }
        count={
          deleteTarget?.kind === "bulk" ? deleteTarget.entries.length : undefined
        }
        itemDescription={
          deleteTarget?.kind === "single"
            ? deleteTarget.entry.name
            : `${deleteTarget?.entries.length ?? 0} selected items`
        }
        onConfirm={async () => {
          if (deleteTarget) await performDelete(deleteTarget);
        }}
      />
    </>
  );
}
