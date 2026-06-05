import { useEffect, useState } from "react";
import { Copy, ExternalLink, Share2 } from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { errorMessage, getPresignedDownloadUrl } from "@/lib/r2Client";
import { copyToClipboard } from "@/lib/utils";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  objectKey: string | null;
  /** Optional public base URL configured for the bucket. */
  publicBaseUrl?: string;
}

const PRESETS: { label: string; seconds: number }[] = [
  { label: "15 minutes", seconds: 15 * 60 },
  { label: "1 hour", seconds: 60 * 60 },
  { label: "1 day", seconds: 24 * 60 * 60 },
  { label: "7 days", seconds: 7 * 24 * 60 * 60 },
];

export function ShareModal({
  open,
  onClose,
  client,
  bucketName,
  objectKey,
  publicBaseUrl,
}: ShareModalProps) {
  const { toast } = useToast();
  const [expires, setExpires] = useState(60 * 60);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSignedUrl(null);
      setError(null);
      setExpires(60 * 60);
    }
  }, [open]);

  async function generate() {
    if (!client || !objectKey) return;
    setLoading(true);
    setError(null);
    try {
      const url = await getPresignedDownloadUrl(client, bucketName, objectKey, expires);
      setSignedUrl(url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  const publicUrl =
    publicBaseUrl && objectKey
      ? `${publicBaseUrl.replace(/\/$/, "")}/${objectKey
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`
      : null;

  async function copy(url: string, label: string) {
    const ok = await copyToClipboard(url);
    if (ok) toast({ variant: "success", title: `${label} copied to clipboard` });
    else toast({ variant: "error", title: "Could not copy" });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share file"
      description={objectKey ?? undefined}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-5">
        {publicUrl && (
          <div>
            <Field label="Public URL" hint="Generated from this connection's public base URL.">
              <div className="flex gap-2">
                <Input value={publicUrl} readOnly className="font-mono text-xs" />
                <Button
                  variant="secondary"
                  onClick={() => copy(publicUrl, "Public URL")}
                  aria-label="Copy public URL"
                  size="icon"
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary h-9 w-9 p-0"
                  aria-label="Open public URL"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </Field>
          </div>
        )}

        <div>
          <Field label="Presigned URL (temporary)" hint="Anyone with this link can download the file until it expires.">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  onClick={() => setExpires(p.seconds)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    expires === p.seconds
                      ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </Field>

          <div className="mt-3 flex gap-2">
            <Button onClick={generate} loading={loading}>
              <Share2 className="h-4 w-4" />
              Generate link
            </Button>
            {signedUrl && (
              <>
                <Button variant="secondary" onClick={() => copy(signedUrl, "Link")}>
                  <Copy className="h-4 w-4" /> Copy
                </Button>
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <ExternalLink className="h-4 w-4" /> Open
                </a>
              </>
            )}
          </div>

          {loading && (
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Spinner /> Generating signed URL...
            </div>
          )}
          {error && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
          )}
          {signedUrl && (
            <textarea
              readOnly
              value={signedUrl}
              className="mt-3 h-24 w-full resize-none rounded-md border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
