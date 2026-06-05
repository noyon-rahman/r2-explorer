import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CopyPlus,
  Download,
  ExternalLink,
  FolderPlus,
  Info,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
  Upload,
  Eye,
} from "lucide-react";
import type { ExplorerEntry, SortConfig, SortKey } from "@/types";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { FileIcon } from "@/components/FileIcon";
import { Spinner } from "@/components/ui/Spinner";
import { cn, formatBytes, formatDate } from "@/lib/utils";

interface FileListProps {
  entries: ExplorerEntry[];
  loading: boolean;
  error: string | null;
  selection: Set<string>;
  /**
   * Toggle a single entry. The optional second argument is "should this be a
   * range-select" (Shift was held). The parent decides what range-select
   * means relative to its own anchor index.
   */
  onToggle: (key: string, options?: { range?: boolean; index?: number }) => void;
  onOpenFolder: (key: string) => void;
  onPreview: (key: string) => void;
  onDownload: (key: string) => void;
  onShare: (key: string) => void;
  onOpenInNewTab: (key: string) => void;
  onRename: (entry: ExplorerEntry) => void;
  onDelete: (entry: ExplorerEntry) => void;
  onCopy: (entry: ExplorerEntry) => void;
  onEditMetadata: (entry: ExplorerEntry) => void;
  sort: SortConfig;
  onSortChange: (s: SortConfig) => void;
  isAllVisibleSelected: boolean;
  isSomeVisibleSelected: boolean;
  onToggleSelectAll: () => void;
  hasMore: boolean;
  onLoadMore: () => void;
  loadingMore: boolean;
  emptyState: React.ReactNode;
  onDropFiles?: (files: File[]) => void;
}

function nextOrder(current: SortConfig, key: SortKey): SortConfig {
  if (current.key !== key) return { key, order: "asc" };
  return { key, order: current.order === "asc" ? "desc" : "asc" };
}

function SortHeader({
  active,
  order,
  label,
  onClick,
  className,
}: {
  active: boolean;
  order: "asc" | "desc";
  label: string;
  onClick: () => void;
  className?: string;
}) {
  const Arrow = !active ? ArrowUpDown : order === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-1 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200",
        active && "text-slate-700 dark:text-slate-200",
        className,
      )}
    >
      {label}
      <Arrow className={cn("h-3 w-3", !active && "opacity-40")} />
    </button>
  );
}

export function FileList({
  entries,
  loading,
  error,
  selection,
  onToggle,
  onOpenFolder,
  onPreview,
  onDownload,
  onShare,
  onOpenInNewTab,
  onRename,
  onDelete,
  onCopy,
  onEditMetadata,
  sort,
  onSortChange,
  isAllVisibleSelected,
  isSomeVisibleSelected,
  onToggleSelectAll,
  hasMore,
  onLoadMore,
  loadingMore,
  emptyState,
  onDropFiles,
}: FileListProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => () => {
    dragDepth.current = 0;
  }, []);

  function handleDragEnter(e: React.DragEvent) {
    if (!onDropFiles) return;
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragOver(true);
  }
  function handleDragLeave(e: React.DragEvent) {
    if (!onDropFiles) return;
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragOver(false);
  }
  function handleDragOver(e: React.DragEvent) {
    if (!onDropFiles) return;
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }
  function handleDrop(e: React.DragEvent) {
    if (!onDropFiles) return;
    e.preventDefault();
    setIsDragOver(false);
    dragDepth.current = 0;
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) onDropFiles(files);
  }

  return (
    <div
      className={cn(
        "relative h-full overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
        isDragOver && "ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-slate-900",
      )}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-brand-50/80 backdrop-blur-sm dark:bg-brand-950/40">
          <div className="flex flex-col items-center gap-2 text-brand-700 dark:text-brand-300">
            <Upload className="h-8 w-8" />
            <p className="text-sm font-medium">Drop files to upload</p>
          </div>
        </div>
      )}

      <div className="hidden border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/50 sm:grid sm:grid-cols-[40px_1fr_140px_180px_44px] sm:items-center sm:gap-3">
        <Checkbox
          checked={isAllVisibleSelected}
          indeterminate={isSomeVisibleSelected}
          onChange={onToggleSelectAll}
          aria-label="Select all"
        />
        <SortHeader
          active={sort.key === "name"}
          order={sort.order}
          label="Name"
          onClick={() => onSortChange(nextOrder(sort, "name"))}
        />
        <SortHeader
          active={sort.key === "size"}
          order={sort.order}
          label="Size"
          onClick={() => onSortChange(nextOrder(sort, "size"))}
        />
        <SortHeader
          active={sort.key === "lastModified"}
          order={sort.order}
          label="Modified"
          onClick={() => onSortChange(nextOrder(sort, "lastModified"))}
        />
        <span className="sr-only">Actions</span>
      </div>

      <div className="scrollbar-thin h-[calc(100%-37px)] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Spinner /> Loading objects...
            </div>
          </div>
        ) : error ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">Could not load objects</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{error}</p>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Common causes: incorrect credentials, missing CORS configuration on the
              bucket, or network errors.
            </p>
          </div>
        ) : entries.length === 0 ? (
          <div className="flex h-full items-center justify-center">{emptyState}</div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map((entry, index) => (
              <Row
                key={entry.key}
                entry={entry}
                index={index}
                checked={selection.has(entry.key)}
                onToggle={onToggle}
                onOpenFolder={onOpenFolder}
                onPreview={onPreview}
                onDownload={onDownload}
                onShare={onShare}
                onOpenInNewTab={onOpenInNewTab}
                onRename={onRename}
                onDelete={onDelete}
                onCopy={onCopy}
                onEditMetadata={onEditMetadata}
              />
            ))}
            {hasMore && (
              <li className="flex items-center justify-center py-4">
                <Button variant="secondary" size="sm" onClick={onLoadMore} loading={loadingMore}>
                  Load more
                </Button>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

interface RowProps {
  entry: ExplorerEntry;
  index: number;
  checked: boolean;
  onToggle: (key: string, options?: { range?: boolean; index?: number }) => void;
  onOpenFolder: (key: string) => void;
  onPreview: (key: string) => void;
  onDownload: (key: string) => void;
  onShare: (key: string) => void;
  onOpenInNewTab: (key: string) => void;
  onRename: (entry: ExplorerEntry) => void;
  onDelete: (entry: ExplorerEntry) => void;
  onCopy: (entry: ExplorerEntry) => void;
  onEditMetadata: (entry: ExplorerEntry) => void;
}

function Row({
  entry,
  index,
  checked,
  onToggle,
  onOpenFolder,
  onPreview,
  onDownload,
  onShare,
  onOpenInNewTab,
  onRename,
  onDelete,
  onCopy,
  onEditMetadata,
}: RowProps) {
  const isFolder = entry.type === "folder";

  const items = [
    ...(isFolder
      ? [
          {
            label: "Open folder",
            icon: FolderPlus,
            onClick: () => onOpenFolder(entry.key),
          },
        ]
      : [
          {
            label: "Preview",
            icon: Eye,
            onClick: () => onPreview(entry.key),
          },
          {
            label: "Open in new tab",
            icon: ExternalLink,
            onClick: () => onOpenInNewTab(entry.key),
          },
          {
            label: "Download",
            icon: Download,
            onClick: () => onDownload(entry.key),
          },
          {
            label: "Share link",
            icon: Share2,
            onClick: () => onShare(entry.key),
          },
          {
            label: "Edit metadata",
            icon: Info,
            onClick: () => onEditMetadata(entry),
            separator: true,
          },
        ]),
    {
      label: "Copy to...",
      icon: CopyPlus,
      onClick: () => onCopy(entry),
    },
    {
      label: "Rename",
      icon: Pencil,
      onClick: () => onRename(entry),
    },
    {
      label: "Delete",
      icon: Trash2,
      destructive: true,
      onClick: () => onDelete(entry),
      separator: true,
    },
  ];

  return (
    <li
      className={cn(
        "group relative grid grid-cols-[40px_1fr_44px] items-center gap-3 px-3 py-2 text-sm sm:grid-cols-[40px_1fr_140px_180px_44px]",
        checked
          ? "bg-brand-50/40 dark:bg-brand-950/20"
          : "hover:bg-slate-50 dark:hover:bg-slate-800/60",
      )}
    >
      {/*
        Wrap the checkbox in a label so we can intercept the click and pass
        through the Shift modifier - lets the parent do range-select.
      */}
      <label
        onClick={(e) => {
          // The Checkbox already toggles via its inner <input>, so we don't
          // call onToggle ourselves; we just set range=true if Shift is held
          // and re-fire via stopPropagation pattern.
          if (e.shiftKey) {
            e.preventDefault();
            onToggle(entry.key, { range: true, index });
          } else {
            onToggle(entry.key, { range: false, index });
          }
        }}
        className="inline-flex cursor-pointer"
      >
        <Checkbox
          checked={checked}
          // The label's onClick fires first; the inner change-event would
          // toggle a second time, so swallow it.
          onChange={(e) => e.preventDefault()}
          aria-label={`Select ${entry.name}`}
        />
      </label>
      <button
        type="button"
        onClick={() => (isFolder ? onOpenFolder(entry.key) : onPreview(entry.key))}
        className="flex min-w-0 items-center gap-2.5 text-left"
      >
        <FileIcon
          name={entry.name}
          isFolder={isFolder}
          className="h-5 w-5 flex-shrink-0"
        />
        <div className="min-w-0">
          <div className="truncate font-medium text-slate-800 dark:text-slate-100">
            {entry.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:hidden">
            {entry.type === "file"
              ? `${formatBytes(entry.size)} · ${formatDate(entry.lastModified)}`
              : "Folder"}
          </div>
        </div>
      </button>
      <div className="hidden text-slate-500 dark:text-slate-400 sm:block">
        {entry.type === "file" ? formatBytes(entry.size) : "—"}
      </div>
      <div className="hidden text-slate-500 dark:text-slate-400 sm:block">
        {entry.type === "file" ? formatDate(entry.lastModified) : "—"}
      </div>

      <Dropdown
        align="right"
        items={items}
        trigger={
          <button
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="More actions"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        }
      />
    </li>
  );
}
