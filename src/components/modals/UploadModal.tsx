import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, FileUp, Upload, X, AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import type { S3Client } from "@aws-sdk/client-s3";
import { errorMessage, uploadFile } from "@/lib/r2Client";
import { cn, formatBytes, joinKey, uid } from "@/lib/utils";

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  prefix: string;
  /** Optional initial file list (e.g. from a drop). */
  initialFiles?: File[];
  /** When true, use webkitdirectory for folder uploads. */
  folderMode?: boolean;
  /** Refresh the listing after uploads finish. */
  onComplete: () => void;
}

interface UploadItem {
  id: string;
  file: File;
  /** The relative path of the file (used for folder uploads). */
  path: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

const MAX_CONCURRENCY = 3;

export function UploadModal({
  open,
  onClose,
  client,
  bucketName,
  prefix,
  initialFiles,
  folderMode = false,
  onComplete,
}: UploadModalProps) {
  const { toast } = useToast();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Add files when the modal opens with initial drops, then clear them.
  useEffect(() => {
    if (!open) return;
    if (initialFiles && initialFiles.length > 0) {
      addFiles(initialFiles);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Reset on close.
  useEffect(() => {
    if (!open) {
      setItems([]);
      setRunning(false);
    }
  }, [open]);

  const totalBytes = useMemo(
    () => items.reduce((acc, it) => acc + it.file.size, 0),
    [items],
  );
  const doneBytes = useMemo(
    () =>
      items.reduce(
        (acc, it) => acc + (it.status === "done" ? it.file.size : 0),
        0,
      ),
    [items],
  );

  function addFiles(files: File[]) {
    const next: UploadItem[] = files.map((f) => {
      // For folder uploads, browsers expose webkitRelativePath.
      const rel =
        (f as File & { webkitRelativePath?: string }).webkitRelativePath || "";
      return {
        id: uid("u-"),
        file: f,
        path: rel || f.name,
        progress: 0,
        status: "queued",
      };
    });
    setItems((cur) => [...cur, ...next]);
  }

  function removeItem(id: string) {
    setItems((cur) => cur.filter((it) => it.id !== id));
  }

  function clearCompleted() {
    setItems((cur) => cur.filter((it) => it.status !== "done"));
  }

  function handlePick() {
    inputRef.current?.click();
  }

  async function handleStart() {
    if (!client) return;
    if (items.length === 0) return;
    setRunning(true);

    const queue = items.filter((it) => it.status === "queued");

    let okCount = 0;
    let failCount = 0;

    async function worker() {
      while (true) {
        const item = queue.shift();
        if (!item) return;
        setItems((cur) =>
          cur.map((it) =>
            it.id === item.id ? { ...it, status: "uploading", progress: 0 } : it,
          ),
        );
        try {
          const key = joinKey(prefix, item.path);
          await uploadFile(client!, bucketName, key, item.file, {
            onProgress: (frac) => {
              setItems((cur) =>
                cur.map((it) =>
                  it.id === item.id
                    ? { ...it, progress: Math.min(1, frac) }
                    : it,
                ),
              );
            },
          });
          setItems((cur) =>
            cur.map((it) =>
              it.id === item.id
                ? { ...it, status: "done", progress: 1 }
                : it,
            ),
          );
          okCount++;
        } catch (e) {
          setItems((cur) =>
            cur.map((it) =>
              it.id === item.id
                ? { ...it, status: "error", error: errorMessage(e) }
                : it,
            ),
          );
          failCount++;
        }
      }
    }

    const workers = Array.from(
      { length: Math.min(MAX_CONCURRENCY, queue.length) },
      () => worker(),
    );
    await Promise.all(workers);

    setRunning(false);
    if (okCount > 0) {
      toast({
        variant: failCount > 0 ? "warning" : "success",
        title: `${okCount} file${okCount === 1 ? "" : "s"} uploaded`,
        description:
          failCount > 0
            ? `${failCount} failed - see the upload list for details.`
            : undefined,
      });
      onComplete();
    } else if (failCount > 0) {
      toast({
        variant: "error",
        title: "Upload failed",
        description: "No files were uploaded successfully.",
      });
    }
  }

  const queuedCount = items.filter((it) => it.status === "queued").length;
  const errorCount = items.filter((it) => it.status === "error").length;
  const doneCount = items.filter((it) => it.status === "done").length;

  const overallProgress =
    totalBytes > 0 ? Math.round((doneBytes / totalBytes) * 100) : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={running}
      size="lg"
      title={folderMode ? "Upload folder" : "Upload files"}
      description={
        prefix ? `Files will be uploaded to ${prefix}` : "Files will be uploaded to the bucket root"
      }
      footer={
        <>
          {doneCount > 0 && !running ? (
            <Button variant="ghost" size="sm" onClick={clearCompleted}>
              Clear completed
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose} disabled={running}>
            {running ? "Uploading..." : "Close"}
          </Button>
          <Button onClick={handleStart} disabled={running || queuedCount === 0}>
            {running ? <Spinner className="text-white" /> : <Upload className="h-4 w-4" />}
            Start upload {queuedCount > 0 ? `(${queuedCount})` : ""}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <button
          type="button"
          onClick={handlePick}
          className="flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-brand-700 dark:hover:bg-brand-950/20"
        >
          <FileUp className="h-7 w-7 text-slate-400 dark:text-slate-500" />
          <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
            {folderMode
              ? "Click to choose a folder"
              : "Click to choose files"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {folderMode
              ? "All files in the folder will be uploaded with their structure preserved."
              : "Or drag-and-drop files onto the file list behind this modal."}
          </p>
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          {...(folderMode
            ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ({ webkitdirectory: "true", directory: "true" } as any)
            : {})}
          className="hidden"
          onChange={(e) => {
            const fl = Array.from(e.target.files ?? []);
            if (fl.length > 0) addFiles(fl);
            e.target.value = "";
          }}
        />

        {items.length > 0 && (
          <>
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <div className="flex justify-between">
                <span>
                  {items.length} file{items.length === 1 ? "" : "s"}
                  {" · "}
                  {formatBytes(totalBytes)}
                </span>
                <span>
                  {doneCount} done
                  {errorCount > 0 ? ` · ${errorCount} failed` : ""}
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full bg-brand-500 transition-all"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>

            <ul className="scrollbar-thin max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm">
                      {it.status === "done" ? (
                        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                      ) : it.status === "error" ? (
                        <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
                      ) : it.status === "uploading" ? (
                        <Spinner className="h-4 w-4 text-brand-500" />
                      ) : (
                        <FileUp className="h-4 w-4 flex-shrink-0 text-slate-400 dark:text-slate-500" />
                      )}
                      <span className="truncate text-slate-800 dark:text-slate-100">{it.path}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{formatBytes(it.file.size)}</span>
                      {it.status === "uploading" && (
                        <span>{Math.round(it.progress * 100)}%</span>
                      )}
                      {it.status === "error" && (
                        <span className="truncate text-red-600 dark:text-red-400">{it.error}</span>
                      )}
                    </div>
                    {it.status === "uploading" && (
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full bg-brand-500 transition-all"
                          style={{ width: `${Math.round(it.progress * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(it.id)}
                    disabled={it.status === "uploading"}
                    className={cn(
                      "rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200",
                      it.status === "uploading" && "cursor-not-allowed opacity-40",
                    )}
                    aria-label="Remove from queue"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Modal>
  );
}
