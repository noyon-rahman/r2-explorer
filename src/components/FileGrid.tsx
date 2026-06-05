/**
 * Grid view for the file explorer. Renders entries as cards in a responsive
 * grid, with selection checkboxes, an actions menu, and inline image
 * thumbnails (lazy-loaded via presigned URLs once the card scrolls in).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CopyPlus,
  Download,
  ExternalLink,
  Eye,
  FolderPlus,
  ImageOff,
  Info,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";

import type { S3Client } from "@aws-sdk/client-s3";
import type { ExplorerEntry } from "@/types";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { FileIcon } from "@/components/FileIcon";
import { Spinner } from "@/components/ui/Spinner";
import {
  cn,
  fileKind,
  formatBytes,
  formatDate,
} from "@/lib/utils";
import { getPresignedDownloadUrl } from "@/lib/r2Client";

interface FileGridProps {
  entries: ExplorerEntry[];
  loading: boolean;
  error: string | null;
  selection: Set<string>;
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
  hasMore: boolean;
  onLoadMore: () => void;
  loadingMore: boolean;
  emptyState: React.ReactNode;
  onDropFiles?: (files: File[]) => void;

  /** Needed to generate thumbnails for image files. */
  client: S3Client | null;
  bucketName: string;
}

export function FileGrid({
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
  hasMore,
  onLoadMore,
  loadingMore,
  emptyState,
  onDropFiles,
  client,
  bucketName,
}: FileGridProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const dragDepth = useRef(0);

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

      <div className="scrollbar-thin h-full overflow-y-auto p-3">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Spinner /> Loading objects...
            </div>
          </div>
        ) : error ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">
              Could not load objects
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{error}</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            {emptyState}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {entries.map((entry, index) => (
                <Card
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
                  client={client}
                  bucketName={bucketName}
                />
              ))}
            </div>
            {hasMore && (
              <div className="flex items-center justify-center py-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onLoadMore}
                  loading={loadingMore}
                >
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface CardProps {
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
  client: S3Client | null;
  bucketName: string;
}

function Card({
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
  client,
  bucketName,
}: CardProps) {
  const isFolder = entry.type === "folder";
  const showImageThumb =
    !isFolder && entry.type === "file" && fileKind(entry.name) === "image";

  const items = useMemo(
    () => [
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
    ],
    [
      entry,
      isFolder,
      onOpenFolder,
      onPreview,
      onDownload,
      onShare,
      onOpenInNewTab,
      onRename,
      onDelete,
      onCopy,
      onEditMetadata,
    ],
  );

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border bg-white transition dark:bg-slate-900",
        checked
          ? "border-brand-400 shadow-sm ring-1 ring-brand-200 dark:border-brand-500 dark:ring-brand-900"
          : "border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:hover:border-slate-700",
      )}
    >
      {/* Selection checkbox - always visible if checked, otherwise on hover */}
      <label
        onClick={(e) => {
          if (e.shiftKey) {
            e.preventDefault();
            onToggle(entry.key, { range: true, index });
          } else {
            onToggle(entry.key, { range: false, index });
          }
        }}
        className={cn(
          "absolute left-2 top-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-white/90 shadow-sm transition dark:bg-slate-800/90",
          checked
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
        )}
      >
        <Checkbox
          checked={checked}
          onChange={(e) => e.preventDefault()}
          aria-label={`Select ${entry.name}`}
        />
      </label>

      {/* Actions menu */}
      <div className="absolute right-2 top-2 z-10">
        <Dropdown
          align="right"
          items={items}
          trigger={
            <button
              className="flex h-7 w-7 items-center justify-center rounded bg-white/90 text-slate-500 shadow-sm transition hover:bg-white hover:text-slate-700 opacity-0 group-hover:opacity-100 focus:opacity-100 dark:bg-slate-800/90 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="More actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          }
        />
      </div>

      {/* Body */}
      <button
        type="button"
        onClick={() => (isFolder ? onOpenFolder(entry.key) : onPreview(entry.key))}
        className="flex flex-1 flex-col text-left"
      >
        {/*
          Thumbnail "stage": always exactly square, regardless of the image's
          natural aspect ratio. We use `relative + aspect-square + w-full` and
          position children with `absolute inset-0` so the box has a stable
          height in all browsers (some Safari versions have quirks resolving
          `height: 100%` on flex items inside `aspect-ratio` containers).
        */}
        <div className="relative aspect-square w-full bg-slate-50 dark:bg-slate-800/50">
          {showImageThumb ? (
            <ImageThumbnail
              client={client}
              bucketName={bucketName}
              objectKey={entry.key}
              alt={entry.name}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <FileIcon
                name={entry.name}
                isFolder={isFolder}
                className="h-12 w-12"
              />
            </div>
          )}
        </div>
        <div className="border-t border-slate-100 px-2.5 py-2 dark:border-slate-800">
          <p
            className="truncate text-xs font-medium text-slate-800 dark:text-slate-100"
            title={entry.name}
          >
            {entry.name}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
            {entry.type === "file"
              ? `${formatBytes(entry.size)} · ${formatDate(entry.lastModified)}`
              : "Folder"}
          </p>
        </div>
      </button>
    </div>
  );
}

/**
 * Lazily generates a presigned URL for an image once the card is on screen,
 * so we never pay the cost of generating URLs for off-screen items.
 */
function ImageThumbnail({
  client,
  bucketName,
  objectKey,
  alt,
}: {
  client: S3Client | null;
  bucketName: string;
  objectKey: string;
  alt: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [visible, setVisible] = useState(false);

  // IntersectionObserver to defer URL generation until the card is on screen.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setVisible(true);
            obs.disconnect();
            break;
          }
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !client) return;
    let cancelled = false;
    getPresignedDownloadUrl(client, bucketName, objectKey, 600)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, client, bucketName, objectKey]);

  return (
    <div ref={ref} className="absolute inset-0 flex items-center justify-center">
      {error ? (
        <ImageOff className="h-8 w-8 text-slate-300 dark:text-slate-600" />
      ) : url ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          // `object-cover` with absolute fill = the thumbnail always exactly
          // matches the square stage, regardless of the image's native size.
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setError(true)}
        />
      ) : (
        <Spinner className="h-5 w-5" />
      )}
    </div>
  );
}
