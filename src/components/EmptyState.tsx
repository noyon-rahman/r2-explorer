import { FolderOpen, Upload, FolderPlus, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface EmptyStateProps {
  hasSearch: boolean;
  onUpload: () => void;
  onCreateFolder: () => void;
  onClearSearch: () => void;
}

export function EmptyState({
  hasSearch,
  onUpload,
  onCreateFolder,
  onClearSearch,
}: EmptyStateProps) {
  if (hasSearch) {
    return (
      <div className="px-6 py-16 text-center">
        <Search className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
        <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
          No matches
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Nothing in this folder matches your search.
        </p>
        <Button variant="secondary" size="sm" onClick={onClearSearch} className="mt-4">
          Clear search
        </Button>
      </div>
    );
  }

  return (
    <div className="px-6 py-16 text-center">
      <FolderOpen className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
        This folder is empty
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Drag files here, or use the buttons below.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Button size="sm" onClick={onUpload}>
          <Upload className="h-3.5 w-3.5" />
          Upload files
        </Button>
        <Button variant="secondary" size="sm" onClick={onCreateFolder}>
          <FolderPlus className="h-3.5 w-3.5" />
          New folder
        </Button>
      </div>
    </div>
  );
}
