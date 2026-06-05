import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Share2,
} from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import {
  errorMessage,
  getObjectBlob,
  getPresignedDownloadUrl,
  headObject,
} from "@/lib/r2Client";
import {
  cn,
  copyToClipboard,
  downloadBlob,
  fileKind,
  formatBytes,
  formatDate,
} from "@/lib/utils";

interface PreviewModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  objectKey: string | null;
  fileName: string | null;
  onShare: (key: string) => void;
  /** Adjacent sibling keys for prev/next navigation. Null = end of list. */
  prevKey?: string | null;
  nextKey?: string | null;
  /** Called when the user requests prev/next (button or arrow key). */
  onNavigate?: (key: string) => void;
}

interface PreviewState {
  loading: boolean;
  error: string | null;
  blobUrl?: string;
  text?: string;
  size?: number;
  contentType?: string;
  lastModified?: Date;
  etag?: string;
  /** Natural width × height for image previews. */
  imageWidth?: number;
  imageHeight?: number;
}

const TEXT_PREVIEW_LIMIT = 256 * 1024; // 256 KB

export function PreviewModal({
  open,
  onClose,
  client,
  bucketName,
  objectKey,
  fileName,
  onShare,
  prevKey,
  nextKey,
  onNavigate,
}: PreviewModalProps) {
  const { toast } = useToast();
  const [state, setState] = useState<PreviewState>({ loading: false, error: null });
  const kind = useMemo(() => (fileName ? fileKind(fileName) : "other"), [fileName]);

  // Load metadata + appropriate body when the modal opens.
  useEffect(() => {
    let cancelled = false;
    let blobUrl: string | undefined;

    async function run() {
      if (!open || !client || !objectKey || !fileName) return;
      setState({ loading: true, error: null });
      try {
        const head = await headObject(client, bucketName, objectKey);
        if (cancelled) return;
        const size = head.ContentLength ?? 0;
        const baseInfo: Partial<PreviewState> = {
          size,
          contentType: head.ContentType,
          lastModified: head.LastModified,
          etag: head.ETag,
        };

        if (kind === "image" || kind === "video" || kind === "audio") {
          const blob = await getObjectBlob(client, bucketName, objectKey);
          if (cancelled) return;
          blobUrl = URL.createObjectURL(blob);
          setState({ loading: false, error: null, blobUrl, ...baseInfo });
          return;
        }

        if (kind === "text" && size <= TEXT_PREVIEW_LIMIT) {
          const blob = await getObjectBlob(client, bucketName, objectKey);
          if (cancelled) return;
          const text = await blob.text();
          setState({ loading: false, error: null, text, ...baseInfo });
          return;
        }

        if (kind === "pdf") {
          // Use a presigned URL for the embedded viewer.
          const url = await getPresignedDownloadUrl(client, bucketName, objectKey, 300);
          if (cancelled) return;
          setState({ loading: false, error: null, blobUrl: url, ...baseInfo });
          return;
        }

        setState({ loading: false, error: null, ...baseInfo });
      } catch (e) {
        if (!cancelled) {
          setState({ loading: false, error: errorMessage(e) });
        }
      }
    }

    run();
    return () => {
      cancelled = true;
      if (blobUrl && blobUrl.startsWith("blob:")) URL.revokeObjectURL(blobUrl);
    };
  }, [open, client, bucketName, objectKey, fileName, kind]);

  // Arrow keys → navigate to prev/next file. Skipped while a focused input or
  // textarea has the keypress, so users can still type in fields if any open.
  useEffect(() => {
    if (!open || !onNavigate) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === "ArrowLeft" && prevKey) {
        e.preventDefault();
        onNavigate(prevKey);
      } else if (e.key === "ArrowRight" && nextKey) {
        e.preventDefault();
        onNavigate(nextKey);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, prevKey, nextKey, onNavigate]);

  async function handleCopyKey() {
    if (!objectKey) return;
    const ok = await copyToClipboard(objectKey);
    if (ok) toast({ variant: "success", title: "Object key copied" });
  }

  async function handleDownload() {
    if (!client || !objectKey || !fileName) return;
    try {
      const blob = await getObjectBlob(client, bucketName, objectKey);
      downloadBlob(blob, fileName);
    } catch (e) {
      toast({ variant: "error", title: "Download failed", description: errorMessage(e) });
    }
  }

  async function handleOpenInNewTab() {
    if (!client || !objectKey) return;
    try {
      // Short-lived presigned URL; the user just needs to view the file once.
      const url = await getPresignedDownloadUrl(client, bucketName, objectKey, 600);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast({
        variant: "error",
        title: "Could not open file",
        description: errorMessage(e),
      });
    }
  }

  if (!objectKey || !fileName) return null;

  // Format dimensions for the metadata grid (only meaningful for images).
  const dimensionsLabel =
    kind === "image" && state.imageWidth && state.imageHeight
      ? `${state.imageWidth} × ${state.imageHeight}`
      : kind === "image"
        ? "—"
        : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={fileName}
      description={objectKey}
      footer={
        <>
          <Button variant="ghost" onClick={handleCopyKey}>
            <Copy className="h-4 w-4" />
            Copy key
          </Button>
          <Button variant="secondary" onClick={handleOpenInNewTab}>
            <ExternalLink className="h-4 w-4" />
            <span className="hidden sm:inline">Open in new tab</span>
            <span className="sm:hidden">Open</span>
          </Button>
          <Button variant="secondary" onClick={() => onShare(objectKey)}>
            <Share2 className="h-4 w-4" />
            Share
          </Button>
          <Button onClick={handleDownload}>
            <Download className="h-4 w-4" />
            Download
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div
          className={cn(
            "grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40",
            // 5 columns when we have image dimensions, 4 otherwise.
            dimensionsLabel
              ? "grid-cols-2 sm:grid-cols-5"
              : "grid-cols-2 sm:grid-cols-4",
          )}
        >
          <Meta label="Size" value={state.size != null ? formatBytes(state.size) : "—"} />
          <Meta label="Type" value={state.contentType || "—"} />
          {dimensionsLabel ? (
            <Meta label="Dimensions" value={dimensionsLabel} />
          ) : null}
          <Meta label="Modified" value={formatDate(state.lastModified)} />
          <Meta label="ETag" value={state.etag?.replace(/"/g, "") || "—"} mono />
        </div>

        {/* Fixed-size preview "stage". Every kind of content (image, video,
            audio, text, pdf, or no-preview fallback) renders inside the same
            box, so the modal's height stays consistent and a 64x64 PNG no
            longer looks dramatically smaller than a 4K JPG. */}
        <div
          className={
            "relative flex h-[60vh] max-h-[640px] min-h-[320px] w-full " +
            "items-center justify-center overflow-hidden rounded-md border " +
            "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40"
          }
        >
          {state.loading ? (
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Spinner /> <span className="text-sm">Loading preview...</span>
            </div>
          ) : state.error ? (
            <div className="px-6 text-center text-sm text-red-600 dark:text-red-400">
              {state.error}
            </div>
          ) : kind === "image" && state.blobUrl ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[conic-gradient(at_top_left,_#f8fafc_25%,_#f1f5f9_25%_50%,_#f8fafc_50%_75%,_#f1f5f9_75%)] bg-[length:16px_16px] p-2 dark:bg-[conic-gradient(at_top_left,_#1e293b_25%,_#0f172a_25%_50%,_#1e293b_50%_75%,_#0f172a_75%)]">
              <img
                src={state.blobUrl}
                alt={fileName}
                className="max-h-full max-w-full object-contain"
                onLoad={(e) => {
                  const img = e.currentTarget;
                  setState((s) => ({
                    ...s,
                    imageWidth: img.naturalWidth || undefined,
                    imageHeight: img.naturalHeight || undefined,
                  }));
                }}
              />
            </div>
          ) : kind === "video" && state.blobUrl ? (
            <video
              src={state.blobUrl}
              controls
              className="max-h-full max-w-full"
            />
          ) : kind === "audio" && state.blobUrl ? (
            <audio
              src={state.blobUrl}
              controls
              className="w-full max-w-md"
            />
          ) : kind === "text" && state.text != null ? (
            <pre className="scrollbar-thin absolute inset-0 overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {state.text}
            </pre>
          ) : kind === "pdf" && state.blobUrl ? (
            <iframe
              src={state.blobUrl}
              title={fileName}
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <div className="flex flex-col items-center justify-center px-6 text-center text-sm text-slate-500 dark:text-slate-400">
              <FileText className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
              <span>No preview available for this file type.</span>
              <div className="mt-3 flex justify-center gap-2">
                <Button size="sm" onClick={handleDownload}>
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onShare(objectKey)}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open via signed URL
                </Button>
              </div>
            </div>
          )}

          {/* Prev / Next buttons. Floating over the stage so they overlap any
              kind of content; only rendered when navigation is wired up by
              the parent. Disabled at the ends. */}
          {onNavigate && (prevKey != null || nextKey != null) && (
            <>
              <NavButton
                side="left"
                disabled={!prevKey}
                onClick={() => prevKey && onNavigate(prevKey)}
                label="Previous file (←)"
              />
              <NavButton
                side="right"
                disabled={!nextKey}
                onClick={() => nextKey && onNavigate(nextKey)}
                label="Next file (→)"
              />
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p
        className={`mt-0.5 truncate text-[12px] text-slate-700 dark:text-slate-200 ${mono ? "font-mono" : ""}`}
        title={value}
      >
        {value}
      </p>
    </div>
  );
}

interface NavButtonProps {
  side: "left" | "right";
  disabled: boolean;
  onClick: () => void;
  label: string;
}

function NavButton({ side, disabled, onClick, label }: NavButtonProps) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-md ring-1 ring-slate-200 backdrop-blur transition",
        "hover:bg-white hover:text-slate-900",
        "disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-white/85 disabled:hover:text-slate-700",
        "dark:bg-slate-900/80 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-900",
        side === "left" ? "left-2" : "right-2",
      )}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
