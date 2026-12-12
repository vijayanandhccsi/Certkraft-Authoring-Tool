import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Check,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  PlusCircle,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  COURSE_THEME_SWATCHES,
  isCreateCourseResponse,
  type StartWithOption,
} from "../lib/course-format";

interface NewCourseDialogProps {
  isOpen: boolean;
  initialStartWith: StartWithOption;
  onClose: () => void;
  onCreated: (courseId: string) => void;
}

interface StartWithCardDef {
  id: "scenario" | "content" | "hybrid" | "blank";
  title: string;
  description: string;
  icon: LucideIcon;
  comingSoon: boolean;
}

const START_WITH_CARDS: StartWithCardDef[] = [
  {
    id: "scenario",
    title: "Interactive scenario",
    description: "Branching slides with layers and triggers.",
    icon: GitBranch,
    comingSoon: true,
  },
  {
    id: "content",
    title: "Content lesson",
    description: "Starts with one scrolling block page.",
    icon: FileText,
    comingSoon: false,
  },
  {
    id: "hybrid",
    title: "Content + scenario",
    description: "Combines reading pages and slide scenarios.",
    icon: Layers,
    comingSoon: true,
  },
  {
    id: "blank",
    title: "Blank course",
    description: "Empty course ready for you to structure.",
    icon: PlusCircle,
    comingSoon: false,
  },
];

const DEFAULT_THEME_COLOR = COURSE_THEME_SWATCHES[0].color;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]:not([tabindex="-1"])',
    'button:not([disabled]):not([tabindex="-1"])',
    'input:not([disabled]):not([tabindex="-1"])',
    'select:not([disabled]):not([tabindex="-1"])',
    'textarea:not([disabled]):not([tabindex="-1"])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");

  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

async function extractApiError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null) {
      const record = data as Record<string, unknown>;
      if (typeof record.error === "string" && record.error.length > 0) {
        return record.error;
      }
    }
  } catch {
    // Ignore non-JSON error responses
  }
  return "Could not create course. Please try again.";
}

export function NewCourseDialog({
  isOpen,
  initialStartWith,
  onClose,
  onCreated,
}: NewCourseDialogProps) {
  const [title, setTitle] = useState("");
  const [startWith, setStartWith] = useState<StartWithOption>(initialStartWith);
  const [themeColor, setThemeColor] = useState<string>(DEFAULT_THEME_COLOR);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const startWithRefs = useRef<Record<"content" | "blank", HTMLButtonElement | null>>({
    content: null,
    blank: null,
  });

  useEffect(() => {
    if (isOpen) {
      previousActiveRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setTitle("");
      setStartWith(initialStartWith);
      setThemeColor(DEFAULT_THEME_COLOR);
      setTitleError(null);
      setServerError(null);
      setIsSubmitting(false);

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
  }, [isOpen, initialStartWith]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        if (!isSubmitting) {
          event.preventDefault();
          onClose();
        }
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) {
          return;
        }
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
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  function handleStartWithKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    cardId: "content" | "blank",
  ) {
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowUp"
    ) {
      event.preventDefault();
      const next: StartWithOption = cardId === "content" ? "blank" : "content";
      setStartWith(next);
      startWithRefs.current[next]?.focus();
    }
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
    if (isSubmitting) {
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError("Give the course a title.");
      titleInputRef.current?.focus();
      return;
    }

    setTitleError(null);
    setServerError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/courses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          title: trimmedTitle,
          startWith,
          themeColor,
        }),
      });

      if (!response.ok) {
        setServerError(await extractApiError(response));
        setIsSubmitting(false);
        return;
      }

      const data: unknown = await response.json();
      if (!isCreateCourseResponse(data)) {
        setServerError("Received an unexpected response from the server.");
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      onCreated(data.course.id);
    } catch {
      setServerError("Could not create course. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <div
      data-testid="new-course-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-course-dialog-title"
        className="w-full max-w-dialog max-h-full bg-surface border border-border rounded-dialog shadow-dialog flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <h2 id="new-course-dialog-title" className="text-h3 font-semibold text-ink">
            New course
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={isSubmitting}
            onClick={() => {
              if (!isSubmitting) {
                onClose();
              }
            }}
            className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="p-6 overflow-y-auto flex flex-col gap-6">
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
              <label htmlFor="new-course-title" className="text-small font-medium text-ink">
                Course title
              </label>
              <input
                ref={titleInputRef}
                id="new-course-title"
                name="title"
                type="text"
                maxLength={120}
                disabled={isSubmitting}
                aria-invalid={titleError ? "true" : undefined}
                aria-describedby={titleError ? "new-course-title-error" : undefined}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (titleError) {
                    setTitleError(null);
                  }
                }}
                placeholder="e.g. CCNA: Network fundamentals"
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink placeholder:text-ink-muted disabled:opacity-60"
              />
              {titleError ? (
                <p id="new-course-title-error" role="alert" className="text-small text-danger mt-1">
                  {titleError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <span id="start-with-label" className="text-small font-medium text-ink">
                Start with
              </span>
              <div
                role="radiogroup"
                aria-labelledby="start-with-label"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                {START_WITH_CARDS.map((card) => {
                  const Icon = card.icon;
                  const isSelected = !card.comingSoon && startWith === card.id;

                  return (
                    <button
                      key={card.id}
                      ref={(el) => {
                        if (card.id === "content" || card.id === "blank") {
                          startWithRefs.current[card.id] = el;
                        }
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-disabled={card.comingSoon || isSubmitting ? "true" : undefined}
                      onClick={(event) => {
                        if (card.comingSoon || isSubmitting) {
                          event.preventDefault();
                          return;
                        }
                        if (card.id === "content" || card.id === "blank") {
                          setStartWith(card.id);
                        }
                      }}
                      onKeyDown={(event) => {
                        if (
                          !card.comingSoon &&
                          !isSubmitting &&
                          (card.id === "content" || card.id === "blank")
                        ) {
                          handleStartWithKeyDown(event, card.id);
                        }
                      }}
                      className={`rounded-card border overflow-hidden flex flex-col text-left ${
                        card.comingSoon
                          ? "border-border bg-surface opacity-70 cursor-not-allowed"
                          : isSelected
                            ? "border-primary bg-primary-tint cursor-pointer"
                            : "border-border bg-surface hover:border-primary hover:bg-primary-tint cursor-pointer"
                      }`}
                    >
                      <div className="h-dialog-illu-h w-full bg-bg border-b border-border flex items-center justify-center relative">
                        <div className="p-2 rounded-control bg-surface border border-border text-primary">
                          <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        {card.comingSoon ? (
                          <span className="absolute top-2 right-2 rounded-pill bg-primary-tint text-primary px-2 py-0.5 text-caption font-medium">
                            Coming soon
                          </span>
                        ) : isSelected ? (
                          <span className="absolute top-2 right-2 rounded-pill bg-primary text-sidebar-ink p-1 inline-flex items-center justify-center">
                            <Check size={12} strokeWidth={2} aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>

                      <div className="p-3 flex flex-col gap-1">
                        <span className="text-h3 font-semibold text-ink">{card.title}</span>
                        <span className="text-small text-ink-muted">{card.description}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span id="theme-colour-label" className="text-small font-medium text-ink">
                Theme colour
              </span>
              <div
                role="radiogroup"
                aria-labelledby="theme-colour-label"
                className="flex flex-wrap items-center gap-3"
              >
                {COURSE_THEME_SWATCHES.map((swatch, index) => {
                  const isSelected = themeColor === swatch.color;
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
                      disabled={isSubmitting}
                      onClick={() => {
                        setThemeColor(swatch.color);
                      }}
                      onKeyDown={(event) => {
                        if (!isSubmitting) {
                          handleSwatchKeyDown(event, index);
                        }
                      }}
                      style={{ backgroundColor: swatch.color }}
                      className={`h-swatch w-swatch rounded-pill inline-flex items-center justify-center text-sidebar-ink cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        isSelected ? "ring-2 ring-primary ring-offset-2" : ""
                      }`}
                    >
                      {isSelected ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-small text-ink-muted">
              You can add more lessons of either kind at any time from the course outline.
            </p>
          </div>

          <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (!isSubmitting) {
                  onClose();
                }
              }}
              className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-body font-medium text-ink cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-body font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    size={16}
                    strokeWidth={1.75}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  <span>Creating course...</span>
                </>
              ) : (
                <>
                  <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Create course</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
