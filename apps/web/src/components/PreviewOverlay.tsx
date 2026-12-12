import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Menu,
  Monitor,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { renderContentBlock } from "@certkraft/blocks";
import { createDefaultSlidesContent, type SlidesLessonContent } from "@certkraft/slides";
import {
  isLessonDetailResponse,
  isSlidesLessonContent,
  type CourseLessonSummary,
  type CourseSummary,
  type LessonStoredContent,
} from "../lib/course-format";
import type { PreviewDeviceWidth } from "./EditorRibbon";
import { ScaledSlideStage } from "./ScaledSlideStage";

export type PreviewMode = "lesson" | "course";

interface PreviewOverlayProps {
  isOpen: boolean;
  mode: PreviewMode;
  course: CourseSummary;
  lessons: CourseLessonSummary[];
  initialLessonId: string | null;
  initialSlideId?: string | null;
  lessonContents: Record<string, LessonStoredContent>;
  deviceWidth: PreviewDeviceWidth;
  onDeviceWidthChange: (device: PreviewDeviceWidth) => void;
  onClose: () => void;
}

const FRAME_CLASS_BY_DEVICE: Record<PreviewDeviceWidth, string> = {
  mobile: "max-w-preview-mobile",
  tablet: "max-w-preview-tablet",
  desktop: "max-w-preview-desktop",
};

const SLIDE_WIDTH_BY_DEVICE: Record<PreviewDeviceWidth, number> = {
  mobile: 342,
  tablet: 688,
  desktop: 1024,
};

export function PreviewOverlay({
  isOpen,
  mode,
  course,
  lessons,
  initialLessonId,
  initialSlideId = null,
  lessonContents,
  deviceWidth,
  onDeviceWidthChange,
  onClose,
}: PreviewOverlayProps) {
  const visibleLessons = useMemo(
    () => (mode === "course" ? lessons.filter((item) => !item.hidden) : lessons),
    [lessons, mode],
  );

  const initialCourseLessonId = useMemo(() => {
    if (mode === "lesson") {
      return initialLessonId ?? lessons[0]?.id ?? null;
    }
    const preferred = visibleLessons.find((l) => l.id === initialLessonId);
    return preferred?.id ?? visibleLessons[0]?.id ?? null;
  }, [initialLessonId, lessons, mode, visibleLessons]);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(initialCourseLessonId);
  const [activeSlideIdxByLesson, setActiveSlideIdxByLesson] = useState<Record<string, number>>({});
  const [fetchedContents, setFetchedContents] = useState<Record<string, LessonStoredContent>>({});
  const [loadingLessonId, setLoadingLessonId] = useState<string | null>(null);
  const [unlockedByLesson, setUnlockedByLesson] = useState<Record<string, boolean>>({});
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const endSentinelRef = useRef<HTMLDivElement>(null);

  const resolvedLessonId = useMemo(() => {
    if (mode === "lesson") {
      return initialLessonId ?? lessons[0]?.id ?? null;
    }
    if (activeLessonId && visibleLessons.some((l) => l.id === activeLessonId)) {
      return activeLessonId;
    }
    return initialCourseLessonId;
  }, [activeLessonId, initialCourseLessonId, initialLessonId, lessons, mode, visibleLessons]);

  const currentLessonIndex = useMemo(() => {
    if (!resolvedLessonId) {
      return -1;
    }
    return visibleLessons.findIndex((item) => item.id === resolvedLessonId);
  }, [resolvedLessonId, visibleLessons]);

  const currentLesson = useMemo(() => {
    if (!resolvedLessonId) {
      return null;
    }
    if (mode === "lesson") {
      return lessons.find((item) => item.id === resolvedLessonId) ?? null;
    }
    return visibleLessons.find((item) => item.id === resolvedLessonId) ?? null;
  }, [lessons, mode, resolvedLessonId, visibleLessons]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !currentLesson) {
      return;
    }
    const targetId = currentLesson.id;
    if (lessonContents[targetId] || fetchedContents[targetId]) {
      return;
    }

    const controller = new AbortController();
    async function loadPreviewLesson() {
      setLoadingLessonId(targetId);
      try {
        const response = await fetch(
          `/api/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(targetId)}`,
          {
            credentials: "include",
            signal: controller.signal,
          },
        );
        if (!response.ok || controller.signal.aborted) {
          return;
        }
        const data: unknown = await response.json();
        if (!controller.signal.aborted && isLessonDetailResponse(data)) {
          setFetchedContents((prev) => ({
            ...prev,
            [targetId]: data.lesson.content,
          }));
        }
      } catch {
        // Leave fallback empty blocks on preview fetch error
      } finally {
        if (!controller.signal.aborted) {
          setLoadingLessonId((prev) => (prev === targetId ? null : prev));
        }
      }
    }

    void loadPreviewLesson();
    return () => {
      controller.abort();
    };
  }, [course.id, currentLesson, fetchedContents, isOpen, lessonContents]);

  const currentRawContent = useMemo<LessonStoredContent | null>(() => {
    if (!currentLesson) {
      return null;
    }
    const stored = lessonContents[currentLesson.id] ?? fetchedContents[currentLesson.id];
    if (stored) {
      return stored;
    }
    return currentLesson.type === "slides"
      ? createDefaultSlidesContent("Slide 1")
      : {
          title: currentLesson.title,
          blocks: [],
        };
  }, [currentLesson, fetchedContents, lessonContents]);

  const isSlidesLesson = currentLesson?.type === "slides";
  const currentSlidesContent: SlidesLessonContent | null = useMemo(() => {
    if (!isSlidesLesson || !currentRawContent) {
      return null;
    }
    return isSlidesLessonContent(currentRawContent)
      ? currentRawContent
      : createDefaultSlidesContent("Slide 1");
  }, [currentRawContent, isSlidesLesson]);

  const currentSlides = useMemo(() => currentSlidesContent?.slides ?? [], [currentSlidesContent]);
  const resolvedSlideIndex = useMemo(() => {
    if (!currentLesson || currentSlides.length === 0) {
      return 0;
    }
    const stored = activeSlideIdxByLesson[currentLesson.id];
    if (stored !== undefined) {
      return Math.max(0, Math.min(stored, currentSlides.length - 1));
    }
    if (initialSlideId) {
      const idx = currentSlides.findIndex((s) => s.id === initialSlideId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [activeSlideIdxByLesson, currentLesson, currentSlides, initialSlideId]);

  const activeSlide = currentSlides[resolvedSlideIndex] ?? null;

  const currentBlocks = useMemo(() => {
    if (!currentRawContent || isSlidesLessonContent(currentRawContent)) {
      return [];
    }
    return currentRawContent.blocks;
  }, [currentRawContent]);

  const requiresScrollUnlock =
    !isSlidesLesson && currentLesson?.nextButton === "after_all_blocks" && currentBlocks.length > 0;
  const isNextUnlocked =
    !requiresScrollUnlock || (currentLesson ? Boolean(unlockedByLesson[currentLesson.id]) : true);

  useEffect(() => {
    if (!isOpen || !currentLesson || !requiresScrollUnlock) {
      return;
    }
    const targetId = currentLesson.id;
    const sentinel = endSentinelRef.current;
    const root = scrollContainerRef.current;
    if (!sentinel || !root || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setUnlockedByLesson((prev) => (prev[targetId] ? prev : { ...prev, [targetId]: true }));
        }
      },
      { root, threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [currentLesson, isOpen, requiresScrollUnlock]);

  function handleScrollCheck() {
    if (!currentLesson || !requiresScrollUnlock || isNextUnlocked) {
      return;
    }
    const el = scrollContainerRef.current;
    if (!el) {
      return;
    }
    const reachedBottom =
      (el.scrollHeight > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 8) ||
      (el.scrollHeight === 0 && el.scrollTop > 0);
    if (reachedBottom) {
      const targetId = currentLesson.id;
      setUnlockedByLesson((prev) => (prev[targetId] ? prev : { ...prev, [targetId]: true }));
    }
  }

  function handleSelectLesson(targetId: string) {
    setPreviewNotice(null);
    setActiveLessonId(targetId);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }

  function handlePrevAction() {
    if (isSlidesLesson && currentLesson && resolvedSlideIndex > 0) {
      setPreviewNotice(null);
      setActiveSlideIdxByLesson((prev) => ({
        ...prev,
        [currentLesson.id]: resolvedSlideIndex - 1,
      }));
      return;
    }
    if (mode !== "course" || currentLessonIndex <= 0) {
      return;
    }
    const prev = visibleLessons[currentLessonIndex - 1];
    if (prev) {
      handleSelectLesson(prev.id);
    }
  }

  function handleNextAction() {
    if (!isNextUnlocked) {
      return;
    }
    if (isSlidesLesson && currentLesson && resolvedSlideIndex < currentSlides.length - 1) {
      setPreviewNotice(null);
      setActiveSlideIdxByLesson((prev) => ({
        ...prev,
        [currentLesson.id]: resolvedSlideIndex + 1,
      }));
      return;
    }
    if (mode === "course") {
      const next = visibleLessons[currentLessonIndex + 1];
      if (next) {
        handleSelectLesson(next.id);
        return;
      }
      setPreviewNotice("You reached the end of the course preview.");
      return;
    }
    setPreviewNotice("End of lesson preview.");
  }

  if (!isOpen) {
    return null;
  }

  const showCourseMenu = mode === "course" && visibleLessons.length > 0 && isMenuOpen;
  const progressPercent =
    mode === "course" && visibleLessons.length > 0 && currentLessonIndex >= 0
      ? Math.round(((currentLessonIndex + 1) / visibleLessons.length) * 100)
      : 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === "lesson" ? "Lesson preview" : "Course preview"}
      className="fixed inset-0 z-50 bg-canvas-bg text-ink font-sans flex flex-col"
    >
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: course.themeColor }} />

      <header className="bg-surface border-b border-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {mode === "course" && visibleLessons.length > 0 ? (
            <button
              type="button"
              aria-label="Toggle course lessons menu"
              aria-expanded={isMenuOpen}
              onClick={() => {
                setIsMenuOpen((prev) => !prev);
              }}
              className="h-control-sm w-control-sm rounded-control border border-border bg-surface hover:bg-bg text-ink inline-flex items-center justify-center cursor-pointer"
            >
              <Menu size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}

          <span className="px-2.5 py-0.5 rounded-pill bg-primary-tint text-primary text-caption font-semibold shrink-0">
            {mode === "lesson" ? "Preview lesson" : "Preview course"}
          </span>
          <span className="text-small font-semibold text-ink truncate">{course.title}</span>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Preview viewport size"
            className="flex items-center gap-1 border border-border rounded-control p-0.5 bg-bg"
          >
            <button
              type="button"
              aria-pressed={deviceWidth === "mobile"}
              onClick={() => {
                onDeviceWidthChange("mobile");
              }}
              className={`h-7 px-2 rounded-control text-caption inline-flex items-center gap-1 cursor-pointer ${
                deviceWidth === "mobile"
                  ? "bg-surface text-primary font-semibold shadow-card"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Smartphone size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>390</span>
            </button>
            <button
              type="button"
              aria-pressed={deviceWidth === "tablet"}
              onClick={() => {
                onDeviceWidthChange("tablet");
              }}
              className={`h-7 px-2 rounded-control text-caption inline-flex items-center gap-1 cursor-pointer ${
                deviceWidth === "tablet"
                  ? "bg-surface text-primary font-semibold shadow-card"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Tablet size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>768</span>
            </button>
            <button
              type="button"
              aria-pressed={deviceWidth === "desktop"}
              onClick={() => {
                onDeviceWidthChange("desktop");
              }}
              className={`h-7 px-2 rounded-control text-caption inline-flex items-center gap-1 cursor-pointer ${
                deviceWidth === "desktop"
                  ? "bg-surface text-primary font-semibold shadow-card"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Monitor size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>1280</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex relative">
        {showCourseMenu ? (
          <aside
            aria-label="Course player lessons"
            className={`w-64 bg-surface border-r border-border flex flex-col shrink-0 ${
              deviceWidth === "mobile" ? "absolute inset-y-0 left-0 z-20 shadow-dialog" : ""
            }`}
          >
            <div className="p-4 border-b border-border flex flex-col gap-2">
              <div className="flex items-center justify-between text-caption text-ink-muted">
                <span className="font-semibold uppercase tracking-overline">Lessons</span>
                <span>
                  {currentLessonIndex + 1} of {visibleLessons.length}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-pill bg-bg overflow-hidden">
                <div
                  role="progressbar"
                  aria-label="Course progress"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  style={{ width: `${progressPercent}%`, backgroundColor: course.themeColor }}
                  className="h-full transition-all"
                />
              </div>
            </div>

            <nav
              aria-label="Lesson sequence"
              className="flex-1 overflow-y-auto p-2 flex flex-col gap-1"
            >
              {visibleLessons.map((item, idx) => {
                const isCurrent = item.id === currentLesson?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => {
                      handleSelectLesson(item.id);
                    }}
                    className={`w-full px-3 py-2 rounded-control text-left text-small flex items-center gap-2.5 cursor-pointer ${
                      isCurrent
                        ? "bg-primary-tint text-primary font-semibold"
                        : "text-ink hover:bg-bg"
                    }`}
                  >
                    <span className="h-6 w-6 rounded-pill border border-border bg-surface text-caption font-semibold inline-flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="truncate">{item.title}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        ) : null}

        <div
          ref={scrollContainerRef}
          data-testid="preview-scroll-container"
          onScroll={handleScrollCheck}
          className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-8"
        >
          {mode === "course" && visibleLessons.length === 0 ? (
            <div className="max-w-page mx-auto bg-surface border border-border rounded-card shadow-card p-10 text-center">
              <p className="text-body text-ink-muted">
                All lessons in this course are currently hidden from learners.
              </p>
            </div>
          ) : !currentLesson ? (
            <div className="max-w-page mx-auto bg-surface border border-border rounded-card shadow-card p-10 text-center">
              <p className="text-body text-ink-muted">No lesson selected for preview.</p>
            </div>
          ) : (
            <div
              data-testid="preview-viewport-frame"
              data-device-width={deviceWidth}
              className={`w-full mx-auto ${FRAME_CLASS_BY_DEVICE[deviceWidth]}`}
            >
              <article className="@container bg-surface border border-border rounded-card shadow-card overflow-hidden">
                <div
                  className="h-2 w-full"
                  style={{ backgroundColor: course.themeColor }}
                  aria-hidden="true"
                />

                <div className="p-6 sm:p-8 flex flex-col gap-6">
                  <header className="flex flex-col gap-1 pb-4 border-b border-border">
                    {mode === "course" ? (
                      <span className="text-caption font-medium text-ink-muted">
                        Lesson {currentLessonIndex + 1} of {visibleLessons.length}
                      </span>
                    ) : null}
                    <h1 className="text-display font-semibold text-ink">{currentLesson.title}</h1>
                  </header>

                  {loadingLessonId === currentLesson.id ? (
                    <div
                      role="status"
                      className="py-10 flex items-center justify-center gap-2 text-ink-muted text-small"
                    >
                      <Loader2
                        size={16}
                        strokeWidth={1.75}
                        className="animate-spin text-primary"
                        aria-hidden="true"
                      />
                      <span>Loading lesson content...</span>
                    </div>
                  ) : isSlidesLesson && activeSlide ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-full flex items-center justify-between text-caption text-ink-muted">
                        <span>{activeSlide.title}</span>
                        <span>
                          Slide {resolvedSlideIndex + 1} of {currentSlides.length}
                        </span>
                      </div>
                      <ScaledSlideStage
                        slide={activeSlide}
                        width={SLIDE_WIDTH_BY_DEVICE[deviceWidth]}
                        className="rounded-control border border-border shadow-card"
                      />
                    </div>
                  ) : currentBlocks.length === 0 ? (
                    <p className="py-6 text-small text-ink-muted text-center">
                      This lesson does not have any content blocks yet.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-5">
                      {currentBlocks.map((block) => (
                        <div key={block.id}>
                          {renderContentBlock({ block, isInlineEditable: false })}
                        </div>
                      ))}
                      <div
                        ref={endSentinelRef}
                        data-testid="preview-end-sentinel"
                        className="h-1"
                      />
                    </div>
                  )}

                  {previewNotice ? (
                    <div
                      role="status"
                      className="rounded-control bg-primary-tint px-4 py-2.5 text-small text-primary font-medium flex items-center gap-2"
                    >
                      <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>{previewNotice}</span>
                    </div>
                  ) : null}

                  {currentLesson.nextButton !== "hidden" || mode === "course" || isSlidesLesson ? (
                    <footer className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                      {mode === "course" || isSlidesLesson ? (
                        <button
                          type="button"
                          disabled={
                            isSlidesLesson
                              ? resolvedSlideIndex <= 0 &&
                                (mode !== "course" || currentLessonIndex <= 0)
                              : currentLessonIndex <= 0
                          }
                          onClick={handlePrevAction}
                          className="h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                          <span>Previous</span>
                        </button>
                      ) : (
                        <div />
                      )}

                      {currentLesson.nextButton !== "hidden" ||
                      (isSlidesLesson && resolvedSlideIndex < currentSlides.length - 1) ? (
                        <div className="flex flex-col items-end gap-1">
                          <button
                            type="button"
                            disabled={
                              !isNextUnlocked ||
                              (mode === "lesson" &&
                                isSlidesLesson &&
                                resolvedSlideIndex >= currentSlides.length - 1)
                            }
                            onClick={handleNextAction}
                            style={{ backgroundColor: course.themeColor }}
                            className="h-control px-5 rounded-control text-sidebar-ink text-small font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <span>
                              {isSlidesLesson && resolvedSlideIndex < currentSlides.length - 1
                                ? "Next"
                                : mode === "course" &&
                                    currentLessonIndex < visibleLessons.length - 1
                                  ? "Next"
                                  : mode === "course"
                                    ? "Finish"
                                    : "Next"}
                            </span>
                            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          {!isNextUnlocked ? (
                            <span className="text-caption text-ink-muted">
                              Scroll past the last block to continue
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </footer>
                  ) : null}
                </div>
              </article>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
