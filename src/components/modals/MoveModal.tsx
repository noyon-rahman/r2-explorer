import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CornerUpRight,
  Folder,
  Home,
} from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";

import {
  errorMessage,
  listEntries,
  moveEntries,
} from "@/lib/r2Client";
import { cn } from "@/lib/utils";
import type { ExplorerEntry, FolderEntry } from "@/types";

interface MoveModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  /** Items the user wants to move. */
  entries: ExplorerEntry[];
  /** The folder the user is currently browsing. Used to default the input. */
  currentPrefix: string;
  /** Called after a successful move so the parent can refresh + clear selection. */
  onMoved: () => void;
}

/** Normalize user input into a key-prefix that's either "" or ends with "/". */
function normalizePrefix(raw: string): string {
  let p = raw.trim();
  // Strip leading slashes; we don't allow absolute keys.
  while (p.startsWith("/")) p = p.slice(1);
  if (!p) return "";
  return p.endsWith("/") ? p : p + "/";
}

/**
 * Returns a validation error string (or null when the destination is valid)
 * for moving `entries` into `dest`. Catches the common foot-guns:
 *  - moving into the same folder ("no-op")
 *  - moving a folder into itself or a descendant
 */
function validateDestination(
  entries: ExplorerEntry[],
  currentPrefix: string,
  dest: string,
): string | null {
  if (entries.length === 0) return "Nothing selected.";

  // Normalized destination has trailing "/" or is "" (bucket root).
  const folders = entries.filter((e): e is FolderEntry => e.type === "folder");
  for (const folder of folders) {
    if (dest === folder.key) {
      return `Can't move "${folder.name}" into itself.`;
    }
    if (dest.startsWith(folder.key)) {
      return `Can't move "${folder.name}" into one of its own subfolders.`;
    }
  }

  // No-op: every entry already lives directly inside `dest`.
  const allAlreadyThere = entries.every((e) => {
    const slashIdx = e.key.lastIndexOf("/", e.key.length - 2);
    const parent = slashIdx < 0 ? "" : e.key.slice(0, slashIdx + 1);
    return parent === dest;
  });
  if (allAlreadyThere && dest === currentPrefix) {
    return "Items are already in this folder.";
  }
  return null;
}

export function MoveModal({
  open,
  onClose,
  client,
  bucketName,
  entries,
  currentPrefix,
  onMoved,
}: MoveModalProps) {
  const { toast } = useToast();

  // The destination the user has typed (raw, denormalized).
  const [destInput, setDestInput] = useState("");
  // Existing top-level folders, fetched once when the modal opens, used as
  // quick-pick chips below the input.
  const [folderHints, setFolderHints] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset state every time the modal (re)opens.
  useEffect(() => {
    if (!open) return;
    // Default the input to the current folder so the user can edit a single
    // segment to "move into a sibling folder" without retyping the whole path.
    setDestInput(currentPrefix);
    setRunning(false);
    setProgress({ done: 0, total: 0 });
    // Focus + select all so typing replaces immediately.
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  }, [open, currentPrefix]);

  // Best-effort folder hints: list the bucket root once.
  useEffect(() => {
    if (!open || !client) return;
    let cancelled = false;
    listEntries(client, bucketName, "")
      .then((res) => {
        if (cancelled) return;
        const folders = res.entries
          .filter((e): e is FolderEntry => e.type === "folder")
          .map((f) => f.key)
          .slice(0, 8);
        setFolderHints(folders);
      })
      .catch(() => {
        /* hints are optional */
      });
    return () => {
      cancelled = true;
    };
  }, [open, client, bucketName]);

  const dest = useMemo(() => normalizePrefix(destInput), [destInput]);
  const validationError = useMemo(
    () => validateDestination(entries, currentPrefix, dest),
    [entries, currentPrefix, dest],
  );

  // Show a small preview of what's being moved.
  const previewItems = useMemo(() => entries.slice(0, 5), [entries]);
  const moreCount = Math.max(0, entries.length - previewItems.length);

  async function handleMove() {
    if (!client) return;
    if (validationError) return;
    setRunning(true);
    try {
      const moved = await moveEntries(client, bucketName, entries, dest, {
        onProgress: (done, total) => setProgress({ done, total }),
      });
      toast({
        variant: "success",
        title: `Moved ${moved} object${moved === 1 ? "" : "s"}`,
        description: dest ? `into ${dest}` : "into the bucket root",
      });
      onMoved();
      onClose();
    } catch (e) {
      toast({
        variant: "error",
        title: "Move failed",
        description: errorMessage(e),
      });
    } finally {
      setRunning(false);
    }
  }

  // Quick-pick chip helper.
  function pickFolder(prefix: string) {
    setDestInput(prefix);
  }

  const destLabel = dest ? dest : "(bucket root)";
  const fraction = progress.total > 0 ? progress.done / progress.total : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={running}
      size="md"
      title={`Move ${entries.length} item${entries.length === 1 ? "" : "s"}`}
      description="Move files and folders into a different folder. Folders are moved recursively."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={running}>
            Cancel
          </Button>
          <Button
            onClick={handleMove}
            loading={running}
            disabled={!!validationError || running || entries.length === 0}
          >
            <CornerUpRight className="h-4 w-4" />
            {running ? "Moving..." : "Move"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Destination folder"
          hint={
            "Leave empty for the bucket root, or type a path like " +
            "'images/2024/'. Trailing slash is added automatically."
          }
          error={validationError}
        >
          <Input
            ref={inputRef}
            value={destInput}
            onChange={(e) => setDestInput(e.target.value)}
            placeholder="e.g. images/2024/"
            invalid={!!validationError}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !validationError && !running) {
                e.preventDefault();
                void handleMove();
              }
            }}
            disabled={running}
            spellCheck={false}
            autoComplete="off"
          />
        </Field>

        {/* Quick-pick chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Jump to:
          </span>
          <button
            type="button"
            onClick={() => pickFolder("")}
            disabled={running}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition",
              dest === ""
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
            )}
          >
            <Home className="h-3 w-3" />
            Bucket root
          </button>
          {folderHints.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => pickFolder(p)}
              disabled={running}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition",
                dest === p
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
              )}
              title={p}
            >
              <Folder className="h-3 w-3" />
              {p.replace(/\/$/, "")}
            </button>
          ))}
        </div>

        {/* Preview */}
        {!validationError && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium">Will move into:</span>{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] dark:bg-slate-900">
                {destLabel}
              </code>
            </p>
            <ul className="mt-2 space-y-1">
              {previewItems.map((e) => (
                <li
                  key={e.key}
                  className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-200"
                >
                  <ArrowRight className="h-3 w-3 flex-shrink-0 text-slate-400 dark:text-slate-500" />
                  <span className="truncate font-mono text-[11px]">
                    {e.name}
                    {e.type === "folder" ? "/" : ""}
                  </span>
                </li>
              ))}
              {moreCount > 0 ? (
                <li className="text-[11px] text-slate-500 dark:text-slate-400">
                  ...and {moreCount} more
                </li>
              ) : null}
            </ul>
          </div>
        )}

        {/* Conflict / no-op warning is shown via Field error; only show the
            informational banner about the slow-for-large-folders behaviour. */}
        <p className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0 text-slate-400 dark:text-slate-500" />
          <span>
            R2 (like S3) has no native rename, so each object is copied to the
            new location and the original is deleted. Large folders take longer.
          </span>
        </p>

        {/* Live progress while the move is running. */}
        {running && progress.total > 0 && (
          <div className="rounded-md border border-brand-200 bg-brand-50 p-2 text-xs text-brand-800 dark:border-brand-900/60 dark:bg-brand-950/30 dark:text-brand-200">
            <div className="flex items-center gap-2">
              <Spinner className="h-3 w-3 text-brand-500" />
              <span>
                Moving {progress.done} / {progress.total} ({Math.round(fraction * 100)}%)
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-brand-100 dark:bg-brand-900/60">
              <div
                className="h-full bg-brand-500 transition-all"
                style={{ width: `${Math.round(fraction * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
