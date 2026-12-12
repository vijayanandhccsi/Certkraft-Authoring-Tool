import { X } from "lucide-react";

interface ConfirmDeleteBlockDialogProps {
  blockLabel: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteBlockDialog({
  blockLabel,
  onCancel,
  onConfirm,
}: ConfirmDeleteBlockDialogProps) {
  if (!blockLabel) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-block-title"
        className="w-full max-w-md rounded-dialog bg-surface border border-border shadow-dialog p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="confirm-delete-block-title" className="text-h3 font-semibold text-ink">
            Delete this block?
          </h2>
          <button
            type="button"
            aria-label="Close delete confirmation"
            onClick={onCancel}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className="text-body text-ink-muted">
          Remove this <strong className="font-semibold text-ink">{blockLabel}</strong> block from
          the lesson? You can undo with Ctrl+Z during this session.
        </p>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className="h-control px-4 rounded-control bg-danger text-sidebar-ink hover:opacity-90 text-body font-medium cursor-pointer"
          >
            Delete block
          </button>
        </div>
      </div>
    </div>
  );
}
