import { Loader2, Trash2, X } from "lucide-react";
import type { Slide } from "@certkraft/slides";

interface ConfirmDeleteSlideDialogProps {
  slide: Slide | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteSlideDialog({
  slide,
  onCancel,
  onConfirm,
}: ConfirmDeleteSlideDialogProps) {
  if (!slide) {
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
        aria-labelledby="delete-slide-title"
        className="w-full max-w-dialog-sm rounded-dialog bg-surface border border-border shadow-dialog p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-danger">
            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <h2 id="delete-slide-title" className="text-h3 font-semibold text-ink">
              Delete &ldquo;{slide.title}&rdquo;?
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close delete slide confirmation"
            onClick={onCancel}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className="text-body text-ink-muted">
          This slide and all objects on it will be removed. You can restore it with Undo during this
          session.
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
            onClick={onConfirm}
            className="h-control px-4 rounded-control bg-danger text-sidebar-ink text-body font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Loader2 className="hidden" size={14} aria-hidden="true" />
            <span>Delete slide</span>
          </button>
        </div>
      </div>
    </div>
  );
}
