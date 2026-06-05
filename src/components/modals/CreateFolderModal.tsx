import { useEffect, useState } from "react";
import { FolderPlus } from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { createFolder, errorMessage } from "@/lib/r2Client";
import { isValidName, joinKey } from "@/lib/utils";

interface CreateFolderModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  prefix: string;
  onCreated: () => void;
}

export function CreateFolderModal({
  open,
  onClose,
  client,
  bucketName,
  prefix,
  onCreated,
}: CreateFolderModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  async function handleCreate() {
    if (!client) return;
    const trimmed = name.trim();
    if (!isValidName(trimmed)) {
      setError("Use a valid name without slashes.");
      return;
    }
    setBusy(true);
    try {
      const key = joinKey(prefix, trimmed) + "/";
      await createFolder(client, bucketName, key);
      toast({ variant: "success", title: "Folder created", description: trimmed });
      onCreated();
      onClose();
    } catch (e) {
      toast({ variant: "error", title: "Could not create folder", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New folder"
      description={prefix ? `Inside ${prefix}` : "At the bucket root"}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={handleCreate} loading={busy}>
            <FolderPlus className="h-4 w-4" />
            Create
          </Button>
        </>
      }
    >
      <Field label="Folder name" error={error} required>
        <Input
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCreate();
          }}
          placeholder="my-folder"
        />
      </Field>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        R2 (like S3) does not have real folders. We create a zero-byte placeholder
        object whose key ends with{" "}
        <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">/</code>.
      </p>
    </Modal>
  );
}
