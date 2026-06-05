import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import type { S3Client } from "@aws-sdk/client-s3";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import {
  errorMessage,
  renameFolder,
  renameObject,
} from "@/lib/r2Client";
import { isValidName, joinKey, parentPrefix } from "@/lib/utils";
import type { ExplorerEntry } from "@/types";

interface RenameModalProps {
  open: boolean;
  onClose: () => void;
  client: S3Client | null;
  bucketName: string;
  entry: ExplorerEntry | null;
  onRenamed: () => void;
}

export function RenameModal({
  open,
  onClose,
  client,
  bucketName,
  entry,
  onRenamed,
}: RenameModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && entry) {
      setName(entry.name);
      setError(null);
    }
  }, [open, entry]);

  if (!entry) return null;

  async function handleRename() {
    if (!client || !entry) return;
    const trimmed = name.trim();
    if (!isValidName(trimmed)) {
      setError("Use a valid name without slashes.");
      return;
    }
    if (trimmed === entry.name) {
      onClose();
      return;
    }

    setBusy(true);
    try {
      if (entry.type === "folder") {
        const parent = parentPrefix(entry.key);
        const target = joinKey(parent, trimmed) + "/";
        await renameFolder(client, bucketName, entry.key, target);
      } else {
        const parent = parentPrefix(entry.key);
        const target = joinKey(parent, trimmed);
        await renameObject(client, bucketName, entry.key, target);
      }
      toast({
        variant: "success",
        title: entry.type === "folder" ? "Folder renamed" : "File renamed",
        description: `${entry.name} → ${trimmed}`,
      });
      onRenamed();
      onClose();
    } catch (e) {
      toast({ variant: "error", title: "Rename failed", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={`Rename ${entry.type}`}
      description={
        entry.type === "folder"
          ? "All objects under this prefix will be copied to the new prefix and the originals deleted."
          : "S3 / R2 doesn't have a native rename - we copy to the new key and delete the old one."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={handleRename} loading={busy}>
            <Pencil className="h-4 w-4" />
            Rename
          </Button>
        </>
      }
    >
      <Field label="New name" error={error} required>
        <Input
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleRename();
          }}
        />
      </Field>
    </Modal>
  );
}
