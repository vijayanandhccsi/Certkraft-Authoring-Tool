import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import {
  COURSE_THEME_SWATCHES,
  isSingleCourseResponse,
  type CourseSummary,
} from "../lib/course-format";

interface CourseDetailsDialogProps {
  isOpen: boolean;
  course: CourseSummary;
  onClose: () => void;
  onUpdated: (course: CourseSummary) => void;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]:not([tabindex="-1"])',
    'button:not([disabled]):not([tabindex="-1"])',
    'input:not([disabled]):not([tabindex="-1"])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

export function CourseDetailsDialog({
  isOpen,
  course,
  onClose,
  onUpdated,
}: CourseDetailsDialogProps) {
  const [title, setTitle] = useState(course.title);
  const [themeColor, setThemeColor] = useState(course.themeColor);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (isOpen) {
      previousActiveRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setTitle(course.title);
      setThemeColor(course.themeColor);
      setTitleError(null);
      setServerError(null);
      setIsSaving(false);

      const frame = window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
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
  }, [isOpen, course.title, course.themeColor]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        if (!isSaving) {
          event.preventDefault();
          onClose();
        }
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) {
          return;
        }
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) {
    return null;
  }

  function handleSwatchKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = (index + 1) % COURSE_THEME_SWATCHES.length;
      const swatch = COURSE_THEME_SWATCHES[nextIndex];
      if (swatch) {
        setThemeColor(swatch.color);
        swatchRefs.current[nextIndex]?.focus();
      }
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex = (index - 1 + COURSE_THEME_SWATCHES.length) % COURSE_THEME_SWATCHES.length;
      const swatch = COURSE_THEME_SWATCHES[prevIndex];
      if (swatch) {
        setThemeColor(swatch.color);
        swatchRefs.current[prevIndex]?.focus();
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    const trimmed = title.trim();
    if (!trimmed) {
      setTitleError("Give the course a title.");
      titleInputRef.current?.focus();
      return;
    }

    setTitleError(null);
    setServerError(null);
    setIsSaving(true);

    try {
      const response = await fetch(`/api/courses/${encodeURIComponent(course.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          title: trimmed,
          themeColor,
        }),
      });

      if (!response.ok) {
        let message = "Could not update course details.";
        try {
          const errData: unknown = await response.json();
          if (typeof errData === "object" && errData !== null) {
            const record = errData as Record<string, unknown>;
            if (typeof record.error === "string" && record.error.length > 0) {
              message = record.error;
            }
          }
        } catch {
          // Ignore invalid JSON
        }
        setServerError(message);
        setIsSaving(false);
        return;
      }

      const data: unknown = await response.json();
      if (!isSingleCourseResponse(data)) {
        setServerError("Received an unexpected response from the server.");
        setIsSaving(false);
        return;
      }

      setIsSaving(false);
      onUpdated(data.course);
      onClose();
    } catch {
      setServerError("Could not update course details.");
      setIsSaving(false);
    }
  }

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-details-dialog-title"
        className="w-full max-w-dialog-sm bg-surface border border-border rounded-dialog shadow-dialog flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <h2 id="course-details-dialog-title" className="text-h3 font-semibold text-ink">
            Course details
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={isSaving}
            onClick={() => {
              if (!isSaving) {
                onClose();
              }
            }}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="flex flex-col"
        >
          <div className="p-6 flex flex-col gap-5">
            {serverError ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-control bg-danger-tint border border-danger text-danger px-3 py-2 text-small"
              >
                <AlertCircle size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <label htmlFor="course-details-title" className="text-small font-medium text-ink">
                Course title
              </label>
              <input
                ref={titleInputRef}
                id="course-details-title"
                type="text"
                maxLength={120}
                disabled={isSaving}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (titleError) {
                    setTitleError(null);
                  }
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              />
              {titleError ? (
                <p role="alert" className="text-small text-danger mt-1">
                  {titleError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <span id="course-details-theme-label" className="text-small font-medium text-ink">
                Theme colour
              </span>
              <div
                role="radiogroup"
                aria-labelledby="course-details-theme-label"
                className="flex flex-wrap items-center gap-3"
              >
                {COURSE_THEME_SWATCHES.map((swatch, index) => {
                  const isSelected = themeColor.toUpperCase() === swatch.color;
                  return (
                    <button
                      key={swatch.name}
                      ref={(el) => {
                        swatchRefs.current[index] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-label={swatch.name}
                      aria-checked={isSelected}
                      disabled={isSaving}
                      onClick={() => {
                        setThemeColor(swatch.color);
                      }}
                      onKeyDown={(event) => {
                        if (!isSaving) {
                          handleSwatchKeyDown(event, index);
                        }
                      }}
                      style={{ backgroundColor: swatch.color }}
                      className={`h-swatch w-swatch rounded-pill inline-flex items-center justify-center text-sidebar-ink cursor-pointer ${
                        isSelected ? "ring-2 ring-primary ring-offset-2" : ""
                      }`}
                    >
                      {isSelected ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-body font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2
                    size={16}
                    strokeWidth={1.75}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
