import { useEffect, useRef } from "react";
import {
  CopyPlus,
  CornerUpRight,
  Download,
  FileAudio,
  FileImage,
  Files,
  FileText,
  FileVideo,
  FolderPlus,
  Globe,
  LayoutGrid,
  List,
  RefreshCcw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { cn, formatBytes } from "@/lib/utils";
import type { KindFilter, ViewMode } from "@/types";

interface ToolbarProps {
  search: string;
  onSearchChange: (v: string) => void;
  onUpload: () => void;
  onUploadFolder: () => void;
  onCreateFolder: () => void;
  onRefresh: () => void;
  selectionCount: number;
  selectionBytes: number;
  selectionHasFolder: boolean;
  onBulkDelete: () => void;
  onBulkDownload: () => void;
  onBulkMove: () => void;
  onBulkCopy: () => void;
  onClearSelection: () => void;
  loading: boolean;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;

  // Filter / search-everywhere additions
  kindFilter: KindFilter;
  onKindFilterChange: (k: KindFilter) => void;
  recursive: boolean;
  onRecursiveChange: (on: boolean) => void;
  /** Live progress shown next to the search box during a recursive scan. */
  recursiveProgress: { scanned: number; matched: number; truncated: boolean } | null;
  recursiveLoading: boolean;
  onCancelRecursive: () => void;
}

const KIND_FILTERS: {
  value: KindFilter;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "all", label: "All files", short: "All", icon: Files },
  { value: "image", label: "Images", short: "Images", icon: FileImage },
  { value: "video", label: "Videos", short: "Videos", icon: FileVideo },
  { value: "audio", label: "Audio", short: "Audio", icon: FileAudio },
  { value: "text", label: "Text & code", short: "Text", icon: FileText },
  { value: "pdf", label: "PDF", short: "PDF", icon: FileText },
  { value: "other", label: "Other", short: "Other", icon: Files },
];

export function Toolbar({
  search,
  onSearchChange,
  onUpload,
  onUploadFolder,
  onCreateFolder,
  onRefresh,
  selectionCount,
  selectionBytes,
  selectionHasFolder,
  onBulkDelete,
  onBulkDownload,
  onBulkMove,
  onBulkCopy,
  onClearSelection,
  loading,
  viewMode,
  onViewModeChange,
  kindFilter,
  onKindFilterChange,
  recursive,
  onRecursiveChange,
  recursiveProgress,
  recursiveLoading,
  onCancelRecursive,
}: ToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus search with "/".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      const editable =
        (document.activeElement as HTMLElement | null)?.isContentEditable;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && !editable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hasSelection = selectionCount > 0;
  const sizeLabel =
    selectionBytes > 0
      ? `${formatBytes(selectionBytes)}${selectionHasFolder ? "+" : ""}`
      : selectionHasFolder
        ? "folders"
        : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <Input
            ref={inputRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              recursive ? "Search the entire bucket..." : "Search in this folder..."
            }
            className="pl-8 pr-8"
            aria-label="Search"
          />
          {search && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Search everywhere toggle */}
        <button
          type="button"
          onClick={() => onRecursiveChange(!recursive)}
          aria-pressed={recursive}
          title={
            recursive
              ? "Searching every folder (toggle to limit to this folder)"
              : "Search every folder in this bucket"
          }
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition",
            recursive
              ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
          )}
        >
          <Globe className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {recursive ? "Searching everywhere" : "Search everywhere"}
          </span>
          <span className="sm:hidden">All</span>
        </button>

        {/* View mode toggle */}
        <div
          className="hidden items-center rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800 sm:flex"
          role="group"
          aria-label="View mode"
        >
          <ViewModeButton
            active={viewMode === "list"}
            onClick={() => onViewModeChange("list")}
            label="List view"
          >
            <List className="h-4 w-4" />
          </ViewModeButton>
          <ViewModeButton
            active={viewMode === "grid"}
            onClick={() => onViewModeChange("grid")}
            label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </ViewModeButton>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={onRefresh}
          loading={loading}
          aria-label="Refresh"
          title="Refresh"
        >
          <RefreshCcw className="h-4 w-4" />
          <span className="hidden sm:inline">Refresh</span>
        </Button>

        <Button variant="secondary" size="sm" onClick={onCreateFolder}>
          <FolderPlus className="h-4 w-4" />
          <span className="hidden sm:inline">New folder</span>
        </Button>

        <Button variant="secondary" size="sm" onClick={onUploadFolder}>
          <Upload className="h-4 w-4" />
          <span className="hidden sm:inline">Upload folder</span>
        </Button>

        <Button size="sm" onClick={onUpload}>
          <Upload className="h-4 w-4" />
          <span>Upload</span>
        </Button>
      </div>

      {/* Filter chips - one row of pill-style toggles for the most common
          file types. Always visible; clicking one filters the listing, clicking
          "All" clears the filter. */}
      <div
        className="scrollbar-thin -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-0.5"
        role="group"
        aria-label="File type filter"
      >
        {KIND_FILTERS.map((f) => {
          const active = kindFilter === f.value;
          const Icon = f.icon;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => onKindFilterChange(f.value)}
              aria-pressed={active}
              title={f.label}
              className={cn(
                "inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                active
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
              )}
            >
              <Icon className="h-3 w-3" />
              {f.short}
            </button>
          );
        })}
      </div>

      {/* Recursive scan progress / status banner */}
      {recursive && (recursiveLoading || recursiveProgress) ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs text-brand-800 dark:border-brand-900/60 dark:bg-brand-950/30 dark:text-brand-200">
          {recursiveLoading ? (
            <Spinner className="h-3 w-3 text-brand-500" />
          ) : (
            <Globe className="h-3 w-3 text-brand-600 dark:text-brand-400" />
          )}
          <span>
            {recursiveLoading ? "Scanning bucket..." : "Done."}
            {recursiveProgress
              ? ` ${recursiveProgress.scanned.toLocaleString()} objects scanned · ${recursiveProgress.matched.toLocaleString()} match${
                  recursiveProgress.matched === 1 ? "" : "es"
                }`
              : null}
            {recursiveProgress?.truncated ? " (capped)" : null}
          </span>
          {recursiveLoading ? (
            <button
              type="button"
              onClick={onCancelRecursive}
              className="ml-auto rounded p-0.5 text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-900/60"
              aria-label="Cancel scan"
              title="Cancel scan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      {hasSelection && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 dark:border-brand-900/60 dark:bg-brand-950/30">
          <span className="text-sm font-medium text-brand-800 dark:text-brand-200">
            {selectionCount} selected
            {sizeLabel ? (
              <span className="font-normal text-brand-700/80 dark:text-brand-200/80">
                {" "}
                · {sizeLabel}
              </span>
            ) : null}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onBulkDownload}>
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
            <Button variant="secondary" size="sm" onClick={onBulkCopy}>
              <CopyPlus className="h-3.5 w-3.5" />
              Copy
            </Button>
            <Button variant="secondary" size="sm" onClick={onBulkMove}>
              <CornerUpRight className="h-3.5 w-3.5" />
              Move
            </Button>
            <Button variant="danger" size="sm" onClick={onBulkDelete}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={onClearSelection}>
              Clear
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface ViewModeButtonProps {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}

function ViewModeButton({ active, onClick, label, children }: ViewModeButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition",
        active
          ? "bg-brand-50 text-brand-700 dark:bg-slate-700 dark:text-brand-300"
          : "hover:bg-slate-50 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200",
      )}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}
