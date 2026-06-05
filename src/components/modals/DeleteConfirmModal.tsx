import { useState, useEffect } from "react";
import { Trash2, AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface DeleteConfirmModalProps {
  open: boolean;
  onClose: () => void;
  /** Friendly description of what's being deleted. */
  itemDescription: string;
  /** Set when this is a folder delete - shows extra warning. */
  isFolder?: boolean;
  /** Number of items if this is a bulk delete. */
  count?: number;
  onConfirm: () => Promise<void> | void;
}

export function DeleteConfirmModal({
  open,
  onClose,
  itemDescription,
  isFolder,
  count,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);

  async function run() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={count ? `Delete ${count} items?` : "Delete this item?"}
      description={isFolder ? "This will recursively delete every object under the folder prefix." : undefined}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={run} loading={busy}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="text-sm text-slate-700 dark:text-slate-200">
          <p>
            <span className="font-medium">{itemDescription}</span>
          </p>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            This action can not be undone. Make sure you have a copy if you might need it later.
          </p>
        </div>
      </div>
    </Modal>
  );
}
