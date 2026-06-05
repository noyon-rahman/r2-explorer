/**
 * View + edit metadata for a single object.
 *
 * Lets the user adjust the system headers that matter for serving content
 * over HTTP (`Content-Type`, `Cache-Control`, `Content-Disposition`,
 * `Content-Encoding`, `Content-Language`) plus arbitrary custom
 * `x-amz-meta-*` headers as key/value pairs. Underneath, this issues a
 * `CopyObject` over the same key with `MetadataDirective: REPLACE`, which is
 * the canonical way to mutate an S3 object's metadata in place.
 */

import { useEffect, useMemo, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import {
  errorMessage,
  getObjectMetadata,
  updateObjectMetadata,
  type ObjectMetadata,
} from "@/lib/r2Client";
import type { FileEntry } from "@/types";
import { cn, formatBytes, formatDate, uid } from "@/lib/utils";

interface MetadataModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  /** The file whose metadata is being edited. (Folders aren't supported.) */
  entry: FileEntry | null;
  onSaved: () => void;
}

interface CustomRow {
  /** Local id so React keys stay stable as the user types. */
  id: string;
  key: string;
  value: string;
}

interface FormState {
  contentType: string;
  cacheControl: string;
  contentDisposition: string;
  contentEncoding: string;
  contentLanguage: string;
  custom: CustomRow[];
}

function emptyForm(): FormState {
  return {
    contentType: "",
    cacheControl: "",
    contentDisposition: "",
    contentEncoding: "",
    contentLanguage: "",
    custom: [],
  };
}

function fromMeta(meta: ObjectMetadata): FormState {
  return {
    contentType: meta.contentType ?? "",
    cacheControl: meta.cacheControl ?? "",
    contentDisposition: meta.contentDisposition ?? "",
    contentEncoding: meta.contentEncoding ?? "",
    contentLanguage: meta.contentLanguage ?? "",
    custom: Object.entries(meta.custom).map(([key, value]) => ({
      id: uid("m-"),
      key,
      value,
    })),
  };
}

const METADATA_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export function MetadataModal({
  open,
  onClose,
  client,
  bucketName,
  entry,
  onSaved,
}: MetadataModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ObjectMetadata | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  // Load metadata fresh every time the modal opens for a new entry.
  useEffect(() => {
    if (!open || !client || !entry) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMeta(null);
    setForm(emptyForm());
    getObjectMetadata(client, bucketName, entry.key)
      .then((m) => {
        if (cancelled) return;
        setMeta(m);
        setForm(fromMeta(m));
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, client, bucketName, entry]);

  // Validation: custom keys must be non-empty and match S3's allowed pattern.
  const customKeyErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    const seen = new Set<string>();
    for (const row of form.custom) {
      const trimmed = row.key.trim().toLowerCase();
      if (!trimmed) continue;
      if (!METADATA_KEY_PATTERN.test(trimmed)) {
        errs[row.id] = "Use letters, digits, hyphens, or underscores.";
      } else if (seen.has(trimmed)) {
        errs[row.id] = "Duplicate metadata key.";
      } else {
        seen.add(trimmed);
      }
    }
    return errs;
  }, [form.custom]);

  const hasCustomErrors = Object.keys(customKeyErrors).length > 0;

  function setField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function addCustomRow() {
    setForm((f) => ({
      ...f,
      custom: [...f.custom, { id: uid("m-"), key: "", value: "" }],
    }));
  }
  function removeCustomRow(id: string) {
    setForm((f) => ({ ...f, custom: f.custom.filter((r) => r.id !== id) }));
  }
  function updateCustomRow(id: string, patch: Partial<Omit<CustomRow, "id">>) {
    setForm((f) => ({
      ...f,
      custom: f.custom.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }

  async function handleSave() {
    if (!client || !entry || hasCustomErrors) return;
    setSaving(true);
    try {
      const customMap: Record<string, string> = {};
      for (const row of form.custom) {
        const k = row.key.trim().toLowerCase();
        if (!k) continue;
        customMap[k] = row.value;
      }
      await updateObjectMetadata(client, bucketName, entry.key, {
        contentType: form.contentType.trim() || undefined,
        cacheControl: form.cacheControl.trim() || undefined,
        contentDisposition: form.contentDisposition.trim() || undefined,
        contentEncoding: form.contentEncoding.trim() || undefined,
        contentLanguage: form.contentLanguage.trim() || undefined,
        custom: customMap,
      });
      toast({ variant: "success", title: "Metadata updated" });
      onSaved();
      onClose();
    } catch (e) {
      toast({
        variant: "error",
        title: "Could not update metadata",
        description: errorMessage(e),
      });
    } finally {
      setSaving(false);
    }
  }

  if (!entry) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      size="lg"
      title="Edit metadata"
      description={entry.key}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            loading={saving}
            disabled={loading || saving || !!error || hasCustomErrors}
          >
            <Save className="h-4 w-4" />
            Save metadata
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-8 text-slate-500 dark:text-slate-400">
          <Spinner /> <span className="ml-2 text-sm">Loading metadata...</span>
        </div>
      ) : error ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Read-only summary */}
          <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-4">
            <Meta label="Size" value={meta ? formatBytes(meta.size) : "—"} />
            <Meta
              label="Modified"
              value={meta?.lastModified ? formatDate(meta.lastModified) : "—"}
            />
            <Meta label="ETag" value={meta?.etag || "—"} mono />
            <Meta
              label="Custom headers"
              value={meta ? String(Object.keys(meta.custom).length) : "—"}
            />
          </div>

          {/* System headers */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Content-Type" hint="MIME type, e.g. image/jpeg">
              <Input
                value={form.contentType}
                onChange={(e) => setField("contentType", e.target.value)}
                placeholder="application/octet-stream"
                spellCheck={false}
                disabled={saving}
              />
            </Field>
            <Field label="Cache-Control" hint="Browser/CDN cache directives">
              <Input
                value={form.cacheControl}
                onChange={(e) => setField("cacheControl", e.target.value)}
                placeholder="public, max-age=31536000, immutable"
                spellCheck={false}
                disabled={saving}
              />
            </Field>
            <Field label="Content-Disposition">
              <Input
                value={form.contentDisposition}
                onChange={(e) => setField("contentDisposition", e.target.value)}
                placeholder='inline; filename="report.pdf"'
                spellCheck={false}
                disabled={saving}
              />
            </Field>
            <Field label="Content-Encoding">
              <Input
                value={form.contentEncoding}
                onChange={(e) => setField("contentEncoding", e.target.value)}
                placeholder="gzip"
                spellCheck={false}
                disabled={saving}
              />
            </Field>
            <Field label="Content-Language" hint="BCP-47, e.g. en-US">
              <Input
                value={form.contentLanguage}
                onChange={(e) => setField("contentLanguage", e.target.value)}
                placeholder="en"
                spellCheck={false}
                disabled={saving}
              />
            </Field>
          </div>

          {/* Custom metadata */}
          <div>
            <div className="flex items-center justify-between">
              <span className="label !mb-0">
                Custom metadata
                <span className="ml-1 normal-case font-normal text-slate-400 dark:text-slate-500">
                  (x-amz-meta-*)
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={addCustomRow}
                disabled={saving}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            <div className="mt-1 space-y-1.5">
              {form.custom.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 px-3 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No custom metadata. Click "Add" to create a key/value pair.
                </p>
              ) : (
                form.custom.map((row) => {
                  const err = customKeyErrors[row.id];
                  return (
                    <div
                      key={row.id}
                      className={cn(
                        "grid items-start gap-2",
                        "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px]",
                      )}
                    >
                      <div>
                        <Input
                          value={row.key}
                          onChange={(e) =>
                            updateCustomRow(row.id, { key: e.target.value })
                          }
                          placeholder="key"
                          spellCheck={false}
                          autoComplete="off"
                          disabled={saving}
                          invalid={!!err}
                        />
                        {err ? (
                          <span className="mt-0.5 block text-[10px] text-red-600 dark:text-red-400">
                            {err}
                          </span>
                        ) : null}
                      </div>
                      <Input
                        value={row.value}
                        onChange={(e) =>
                          updateCustomRow(row.id, { value: e.target.value })
                        }
                        placeholder="value"
                        spellCheck={false}
                        autoComplete="off"
                        disabled={saving}
                      />
                      <button
                        type="button"
                        onClick={() => removeCustomRow(row.id)}
                        disabled={saving}
                        className="flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-red-400"
                        aria-label="Remove metadata row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span>
              <strong>How saving works:</strong> R2/S3 don&apos;t expose a
              direct edit-metadata API, so we copy the object on top of itself
              with <code className="rounded bg-amber-100 px-1 dark:bg-amber-900/60">MetadataDirective: REPLACE</code>.
              The ETag will change after saving, but the body is preserved.
            </span>
          </p>
        </div>
      )}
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
        className={cn(
          "mt-0.5 truncate text-[12px] text-slate-700 dark:text-slate-200",
          mono && "font-mono",
        )}
        title={value}
      >
        {value}
      </p>
    </div>
  );
}
