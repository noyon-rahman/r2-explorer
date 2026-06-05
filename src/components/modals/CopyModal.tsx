/**
 * Copy / duplicate selected entries into a destination folder. Mirrors the
 * MoveModal UX, but uses copyEntries (no delete) so the originals stay where
 * they are. Useful for "duplicate this whole folder before I refactor it",
 * cross-prefix backups, etc.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CopyPlus,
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
  copyEntries,
  errorMessage,
  listEntries,
} from "@/lib/r2Client";
import { cn } from "@/lib/utils";
import type { ExplorerEntry, FolderEntry } from "@/types";

interface CopyModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  entries: ExplorerEntry[];
  /** The folder the user is currently browsing - default for the input. */
  currentPrefix: string;
  onCopied: () => void;
}

function normalizePrefix(raw: string): string {
  let p = raw.trim();
  while (p.startsWith("/")) p = p.slice(1);
  if (!p) return "";
  return p.endsWith("/") ? p : p + "/";
}

/**
 * Validate the destination for a copy. Allows copying into the same folder
 * (creates an in-place duplicate of every selection - useful for "duplicate
 * before editing" workflows), but blocks copying a folder into itself or a
 * descendant (would recurse infinitely).
 */
function validateDestination(
  entries: ExplorerEntry[],
  dest: string,
): string | null {
  if (entries.length === 0) return "Nothing selected.";
  const folders = entries.filter((e): e is FolderEntry => e.type === "folder");
  for (const folder of folders) {
    if (dest === folder.key) {
      return `Can't copy "${folder.name}" into itself.`;
    }
    if (dest.startsWith(folder.key)) {
      return `Can't copy "${folder.name}" into one of its own subfolders.`;
    }
  }
  return null;
}

export function CopyModal({
  open,
  onClose,
  client,
  bucketName,
  entries,
  currentPrefix,
  onCopied,
}: CopyModalProps) {
  const { toast } = useToast();
  const [destInput, setDestInput] = useState("");
  const [folderHints, setFolderHints] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDestInput(currentPrefix);
    setRunning(false);
    setProgress({ done: 0, total: 0 });
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  }, [open, currentPrefix]);

  useEffect(() => {
    if (!open || !client) return;
    let cancelled = false;
    listEntries(client, bucketName, "")
      .then((res) => {
        if (cancelled) return;
        setFolderHints(
          res.entries
            .filter((e): e is FolderEntry => e.type === "folder")
            .map((f) => f.key)
            .slice(0, 8),
        );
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
    () => validateDestination(entries, dest),
    [entries, dest],
  );

  const previewItems = useMemo(() => entries.slice(0, 5), [entries]);
  const moreCount = Math.max(0, entries.length - previewItems.length);

  async function handleCopy() {
    if (!client) return;
    if (validationError) return;
    setRunning(true);
    try {
      const copied = await copyEntries(client, bucketName, entries, dest, {
        onProgress: (done, total) => setProgress({ done, total }),
      });
      toast({
        variant: "success",
        title: `Copied ${copied} object${copied === 1 ? "" : "s"}`,
        description: dest ? `into ${dest}` : "into the bucket root",
      });
      onCopied();
      onClose();
    } catch (e) {
      toast({
        variant: "error",
        title: "Copy failed",
        description: errorMessage(e),
      });
    } finally {
      setRunning(false);
    }
  }

  const destLabel = dest ? dest : "(bucket root)";
  const fraction = progress.total > 0 ? progress.done / progress.total : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={running}
      size="md"
      title={`Copy ${entries.length} item${entries.length === 1 ? "" : "s"}`}
      description="Duplicate files and folders into a different folder. Originals stay put."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={running}>
            Cancel
          </Button>
          <Button
            onClick={handleCopy}
            loading={running}
            disabled={!!validationError || running || entries.length === 0}
          >
            <CopyPlus className="h-4 w-4" />
            {running ? "Copying..." : "Copy"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Destination folder"
          hint="Leave empty for the bucket root, or type a path like 'images/2024/'."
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
                void handleCopy();
              }
            }}
            disabled={running}
            spellCheck={false}
            autoComplete="off"
          />
        </Field>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Jump to:
          </span>
          <button
            type="button"
            onClick={() => setDestInput("")}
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
              onClick={() => setDestInput(p)}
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

        {!validationError && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium">Will copy into:</span>{" "}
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

        <p className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0 text-slate-400 dark:text-slate-500" />
          <span>
            Copying duplicates every underlying object server-side via R2's
            CopyObject API. Folders are copied recursively, so large folders
            take longer.
          </span>
        </p>

        {running && progress.total > 0 && (
          <div className="rounded-md border border-brand-200 bg-brand-50 p-2 text-xs text-brand-800 dark:border-brand-900/60 dark:bg-brand-950/30 dark:text-brand-200">
            <div className="flex items-center gap-2">
              <Spinner className="h-3 w-3 text-brand-500" />
              <span>
                Copying {progress.done} / {progress.total} ({Math.round(fraction * 100)}%)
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
