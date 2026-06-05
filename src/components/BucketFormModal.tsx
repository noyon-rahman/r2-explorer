import { useEffect, useState } from "react";
import { Eye, EyeOff, ShieldCheck, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { testConnection } from "@/lib/r2Client";
import type { BucketCredentials } from "@/types";

interface BucketFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<BucketCredentials, "id" | "createdAt">) => void;
  onDelete?: () => void;
  initial?: BucketCredentials | null;
}

interface FormState {
  name: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string;
}

const EMPTY: FormState = {
  name: "",
  accountId: "",
  accessKeyId: "",
  secretAccessKey: "",
  bucketName: "",
  publicBaseUrl: "",
};

export function BucketFormModal({
  open,
  onClose,
  onSave,
  onDelete,
  initial,
}: BucketFormModalProps) {
  const { toast } = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [showSecret, setShowSecret] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [testing, setTesting] = useState(false);

  // Reset form whenever the modal opens with a different initial value.
  useEffect(() => {
    if (!open) return;
    setShowSecret(false);
    setErrors({});
    if (initial) {
      setForm({
        name: initial.name,
        accountId: initial.accountId,
        accessKeyId: initial.accessKeyId,
        secretAccessKey: initial.secretAccessKey,
        bucketName: initial.bucketName,
        publicBaseUrl: initial.publicBaseUrl ?? "",
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, initial]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) next.name = "Required";
    if (!form.accountId.trim()) next.accountId = "Required";
    if (!form.accessKeyId.trim()) next.accessKeyId = "Required";
    if (!form.secretAccessKey.trim()) next.secretAccessKey = "Required";
    if (!form.bucketName.trim()) next.bucketName = "Required";
    if (form.publicBaseUrl && !/^https?:\/\//i.test(form.publicBaseUrl)) {
      next.publicBaseUrl = "Must start with http:// or https://";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function buildCreds(): Omit<BucketCredentials, "id" | "createdAt"> {
    return {
      name: form.name.trim(),
      accountId: form.accountId.trim(),
      accessKeyId: form.accessKeyId.trim(),
      secretAccessKey: form.secretAccessKey.trim(),
      bucketName: form.bucketName.trim(),
      publicBaseUrl: form.publicBaseUrl.trim() || undefined,
    };
  }

  async function handleTest() {
    if (!validate()) return;
    setTesting(true);
    const tmp: BucketCredentials = {
      ...buildCreds(),
      id: "tmp",
      createdAt: new Date().toISOString(),
    };
    const res = await testConnection(tmp);
    setTesting(false);
    if (res.ok) {
      toast({
        variant: "success",
        title: "Connection successful",
        description: `Reached "${form.bucketName}".`,
      });
    } else {
      toast({
        variant: "error",
        title: "Could not connect",
        description: res.error,
      });
    }
  }

  function handleSave() {
    if (!validate()) return;
    onSave(buildCreds());
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={initial ? "Edit connection" : "Add a Cloudflare R2 connection"}
      description={
        <>
          Credentials are stored only in your browser&apos;s local storage. Nothing is
          sent to a server.{" "}
          <a
            className="text-brand-600 underline-offset-2 hover:underline"
            href="https://developers.cloudflare.com/r2/api/s3/tokens/"
            target="_blank"
            rel="noopener noreferrer"
          >
            How to create R2 API tokens
          </a>
          .
        </>
      }
      footer={
        <>
          {initial && onDelete ? (
            <Button
              variant="ghost"
              className="mr-auto text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </Button>
          ) : null}
          <Button variant="secondary" onClick={handleTest} loading={testing}>
            <ShieldCheck className="h-4 w-4" />
            Test connection
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>{initial ? "Save changes" : "Add connection"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Connection name"
          required
          hint="A friendly label so you can recognize this connection."
          error={errors.name}
        >
          <Input
            invalid={!!errors.name}
            placeholder="Production assets"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            autoFocus
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Account ID"
            required
            hint="Found at the bottom of your R2 dashboard."
            error={errors.accountId}
          >
            <Input
              invalid={!!errors.accountId}
              placeholder="abc123def456..."
              value={form.accountId}
              onChange={(e) => update("accountId", e.target.value)}
            />
          </Field>

          <Field label="Bucket name" required error={errors.bucketName}>
            <Input
              invalid={!!errors.bucketName}
              placeholder="my-bucket"
              value={form.bucketName}
              onChange={(e) => update("bucketName", e.target.value)}
            />
          </Field>
        </div>

        <Field label="Access Key ID" required error={errors.accessKeyId}>
          <Input
            invalid={!!errors.accessKeyId}
            placeholder="R2 access key id"
            value={form.accessKeyId}
            onChange={(e) => update("accessKeyId", e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>

        <Field label="Secret Access Key" required error={errors.secretAccessKey}>
          <div className="relative">
            <Input
              invalid={!!errors.secretAccessKey}
              type={showSecret ? "text" : "password"}
              placeholder="R2 secret access key"
              value={form.secretAccessKey}
              onChange={(e) => update("secretAccessKey", e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowSecret((s) => !s)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label={showSecret ? "Hide secret" : "Show secret"}
            >
              {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <Field
          label="Public URL (optional)"
          hint="If your bucket is connected to a custom domain or r2.dev URL, paste it here for one-click public links."
          error={errors.publicBaseUrl}
        >
          <Input
            invalid={!!errors.publicBaseUrl}
            placeholder="https://files.example.com"
            value={form.publicBaseUrl}
            onChange={(e) => update("publicBaseUrl", e.target.value)}
          />
        </Field>

        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          Heads up: R2 buckets must allow CORS from this origin. Add a rule allowing
          <code className="mx-1 rounded bg-amber-100 px-1 dark:bg-amber-900/60">{location.origin}</code>
          with{" "}
          <code className="mx-1 rounded bg-amber-100 px-1 dark:bg-amber-900/60">
            GET, PUT, POST, DELETE, HEAD
          </code>{" "}
          methods.
        </p>
      </div>
    </Modal>
  );
}
