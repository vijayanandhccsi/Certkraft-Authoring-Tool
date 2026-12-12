import { useEffect, useRef } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import type { CourseLessonSummary } from "../lib/course-format";

interface ConfirmDeleteLessonDialogProps {
  lesson: CourseLessonSummary | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: (lessonId: string) => void;
}

export function ConfirmDeleteLessonDialog({
  lesson,
  isDeleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteLessonDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (lesson) {
      previousActiveRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const frame = window.requestAnimationFrame(() => {
        cancelRef.current?.focus();
      });
      return () => {
        window.cancelAnimationFrame(frame);
      };
    }

    if (previousActiveRef.current) {
      previousActiveRef.current.focus();
      previousActiveRef.current = null;
    }
    return undefined;
  }, [lesson]);

  useEffect(() => {
    if (!lesson) {
      return;
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) {
        event.preventDefault();
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lesson, isDeleting, onCancel]);

  if (!lesson) {
    return null;
  }

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-lesson-dialog-title"
        className="w-full max-w-dialog-sm bg-surface border border-border rounded-dialog shadow-dialog flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <h2 id="delete-lesson-dialog-title" className="text-h3 font-semibold text-ink">
            Delete &ldquo;{lesson.title}&rdquo;?
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={isDeleting}
            onClick={onCancel}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-body text-ink-muted">
            This will remove &ldquo;{lesson.title}&rdquo; from the course. This action cannot be
            undone.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => {
              onConfirm(lesson.id);
            }}
            className="h-control px-4 rounded-control bg-danger text-sidebar-ink text-body font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isDeleting ? (
              <>
                <Loader2 size={16} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
