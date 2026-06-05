/**
 * Export/Import controls for the Connections page.
 *
 * - Export downloads a JSON file containing every saved bucket connection
 *   (including its access keys, since the file's purpose is portability).
 *   We show a confirmation dialog beforehand because the resulting file is
 *   sensitive.
 * - Import accepts a previously-exported JSON file, validates it, shows a
 *   diff preview (add / update / skip), and applies the merge on confirm.
 */

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  ShieldAlert,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useBuckets } from "@/hooks/useBuckets";
import {
  parseConnectionsFile,
  planImport,
  serializeConnections,
  type ImportPlan,
} from "@/lib/connectionExport";
import { downloadBlob } from "@/lib/utils";
import { errorMessage } from "@/lib/r2Client";
import type { BucketCredentials } from "@/types";

export function ImportExportConnections() {
  const { buckets, importBuckets } = useBuckets();
  const { toast } = useToast();

  const [exportConfirmOpen, setExportConfirmOpen] = useState(false);
  const [importDialog, setImportDialog] = useState<
    | { kind: "closed" }
    | { kind: "preview"; incoming: BucketCredentials[]; plan: ImportPlan }
  >({ kind: "closed" });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Export ───────────────────────────────────────────────────────
  function performExport() {
    const json = serializeConnections(buckets);
    const blob = new Blob([json], { type: "application/json" });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `r2-explorer-connections-${stamp}.json`);
    toast({
      variant: "success",
      title: `Exported ${buckets.length} connection${buckets.length === 1 ? "" : "s"}`,
      description: "Keep this file safe - it contains your access keys.",
    });
    setExportConfirmOpen(false);
  }

  // ─── Import ───────────────────────────────────────────────────────
  async function handleFilePicked(file: File) {
    try {
      const text = await file.text();
      const incoming = parseConnectionsFile(text);
      if (incoming.length === 0) {
        toast({
          variant: "warning",
          title: "Nothing to import",
          description: "The file contained zero connections.",
        });
        return;
      }
      const plan = planImport(buckets, incoming);
      setImportDialog({ kind: "preview", incoming, plan });
    } catch (e) {
      toast({
        variant: "error",
        title: "Import failed",
        description: errorMessage(e),
      });
    }
  }

  function applyImport() {
    if (importDialog.kind !== "preview") return;
    const { added, updated } = importBuckets(importDialog.incoming);
    toast({
      variant: "success",
      title: "Connections imported",
      description: `Added ${added}, updated ${updated}.`,
    });
    setImportDialog({ kind: "closed" });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setExportConfirmOpen(true)}
        disabled={buckets.length === 0}
        title={
          buckets.length === 0
            ? "Add a connection first"
            : "Download a JSON backup"
        }
      >
        <Download className="h-3.5 w-3.5" />
        Export
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        Import
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFilePicked(f);
          // Reset so picking the same file twice still fires onChange.
          e.target.value = "";
        }}
      />

      {/* Export confirmation - the file contains secrets, so we make the
          user explicitly acknowledge that. */}
      <Modal
        open={exportConfirmOpen}
        onClose={() => setExportConfirmOpen(false)}
        size="sm"
        title="Export connections"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setExportConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={performExport}>
              <Download className="h-4 w-4" />
              Download JSON
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="text-sm text-slate-700 dark:text-slate-200">
            <p>
              The exported file contains{" "}
              <strong>{buckets.length} connection{buckets.length === 1 ? "" : "s"}</strong>{" "}
              including their <strong>access keys and secrets</strong>.
            </p>
            <p className="mt-2 text-slate-500 dark:text-slate-400">
              Treat it like a password file: store it somewhere private, and
              delete the download once you&apos;ve transferred it.
            </p>
          </div>
        </div>
      </Modal>

      {/* Import preview - shows the diff before committing. */}
      {importDialog.kind === "preview" ? (
        <ImportPreviewModal
          plan={importDialog.plan}
          onCancel={() => setImportDialog({ kind: "closed" })}
          onConfirm={applyImport}
        />
      ) : null}
    </>
  );
}

interface ImportPreviewModalProps {
  plan: ImportPlan;
  onCancel: () => void;
  onConfirm: () => void;
}

function ImportPreviewModal({
  plan,
  onCancel,
  onConfirm,
}: ImportPreviewModalProps) {
  const total = plan.add.length + plan.update.length + plan.skip.length;
  const willChange = plan.add.length + plan.update.length;

  return (
    <Modal
      open
      onClose={onCancel}
      size="md"
      title="Review import"
      description={`This file contains ${total} connection${total === 1 ? "" : "s"}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={willChange === 0}>
            <Upload className="h-4 w-4" />
            {willChange === 0
              ? "Nothing to import"
              : `Import ${willChange} change${willChange === 1 ? "" : "s"}`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {plan.add.length > 0 && (
          <ImportSection
            tone="add"
            title={`Add ${plan.add.length} new`}
            items={plan.add.map((c) => ({
              label: c.name,
              meta: `${c.bucketName} (${c.accountId.slice(0, 6)}…)`,
            }))}
          />
        )}
        {plan.update.length > 0 && (
          <ImportSection
            tone="update"
            title={`Replace ${plan.update.length} existing`}
            items={plan.update.map(({ existing, incoming }) => ({
              label: incoming.name,
              meta:
                existing.name !== incoming.name
                  ? `was "${existing.name}" - ${incoming.bucketName}`
                  : incoming.bucketName,
            }))}
          />
        )}
        {plan.skip.length > 0 && (
          <ImportSection
            tone="skip"
            title={`Skip ${plan.skip.length} unchanged`}
            items={plan.skip.map((c) => ({
              label: c.name,
              meta: c.bucketName,
            }))}
          />
        )}

        {plan.update.length > 0 && (
          <p className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" />
            <span>
              {plan.update.length} existing connection
              {plan.update.length === 1 ? "" : "s"} will be replaced with the
              imported version (including its access keys). Cached test results
              and storage stats are preserved.
            </span>
          </p>
        )}
      </div>
    </Modal>
  );
}

interface ImportItem {
  label: string;
  meta?: string;
}

interface ImportSectionProps {
  tone: "add" | "update" | "skip";
  title: string;
  items: ImportItem[];
}

const TONE_STYLES: Record<ImportSectionProps["tone"], string> = {
  add: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100",
  update:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100",
  skip: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200",
};

function ImportSection({ tone, title, items }: ImportSectionProps) {
  return (
    <div className={`rounded-md border p-3 text-xs ${TONE_STYLES[tone]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider">
        {title}
      </p>
      <ul className="mt-1 space-y-0.5">
        {items.map((it, i) => (
          <li key={i} className="truncate">
            <span className="font-medium">{it.label}</span>
            {it.meta ? (
              <span className="opacity-70"> — {it.meta}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
