import { Loader2 } from "lucide-react";
import type { SlideZoomMode } from "../hooks/useSlideLesson";
import type { CourseLessonSummary } from "../lib/course-format";
import type { SaveStatus } from "./EditorRibbon";

interface EditorStatusBarProps {
  selectedLesson: CourseLessonSummary | null;
  totalLessons: number;
  blockCount: number;
  slideIndex?: number;
  slideCount?: number;
  slideObjectCount?: number;
  zoomMode?: SlideZoomMode;
  onZoomChange?: (zoom: SlideZoomMode) => void;
  saveStatus: SaveStatus;
  errorToast: string | null;
  onRetrySave: () => void;
}

export function EditorStatusBar({
  selectedLesson,
  totalLessons,
  blockCount,
  slideIndex = 0,
  slideCount = 0,
  slideObjectCount = 0,
  zoomMode = "fit",
  onZoomChange,
  saveStatus,
  errorToast,
  onRetrySave,
}: EditorStatusBarProps) {
  const isSlides = selectedLesson?.type === "slides";

  return (
    <>
      <footer className="h-statusbar bg-surface border-t border-border px-4 flex items-center justify-between gap-4 text-caption text-ink-muted shrink-0">
        <span className="truncate">
          {!selectedLesson
            ? "No lessons"
            : isSlides
              ? `Interactive lesson: ${selectedLesson.title} · Slide ${slideIndex + 1} of ${slideCount} · ${slideObjectCount} objects`
              : `Content lesson: ${selectedLesson.title} · Lesson ${selectedLesson.orderNo} of ${totalLessons} · Blocks: ${blockCount}`}
        </span>

        <div className="flex items-center gap-4 shrink-0">
          {isSlides && onZoomChange ? (
            <label className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
              <span>Zoom</span>
              <select
                aria-label="Stage zoom"
                value={zoomMode}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === "fit" || val === "50" || val === "100" || val === "150") {
                    onZoomChange(val);
                  }
                }}
                className="rounded-control border border-border bg-surface px-1.5 py-0.5 text-caption text-ink cursor-pointer"
              >
                <option value="fit">Fit</option>
                <option value="50">50%</option>
                <option value="100">100%</option>
                <option value="150">150%</option>
              </select>
            </label>
          ) : null}

          <div className="flex items-center gap-2 shrink-0">
            {saveStatus === "saving" ? (
              <>
                <Loader2
                  size={12}
                  strokeWidth={1.75}
                  className="animate-spin text-primary"
                  aria-hidden="true"
                />
                <span>Saving…</span>
              </>
            ) : saveStatus === "error" ? (
              <span className="text-danger inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-pill bg-danger" aria-hidden="true" />
                <span>Couldn&apos;t save — </span>
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="underline font-medium cursor-pointer"
                >
                  Retry
                </button>
              </span>
            ) : (
              <>
                <span className="h-2 w-2 rounded-pill bg-success" aria-hidden="true" />
                <span>All changes saved</span>
              </>
            )}
          </div>
        </div>
      </footer>

      {errorToast ? (
        <div
          role="alert"
          className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 rounded-control bg-ink text-sidebar-ink px-4 py-2 text-small shadow-dialog"
        >
          {errorToast}
        </div>
      ) : null}
    </>
  );
}
