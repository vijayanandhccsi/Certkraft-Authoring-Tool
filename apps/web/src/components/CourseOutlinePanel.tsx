import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  FileText,
  GitBranch,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { Slide } from "@certkraft/slides";
import type { CourseLessonSummary } from "../lib/course-format";
import { ScaledSlideStage } from "./ScaledSlideStage";

const OUTLINE_COLLAPSED_KEY = "ck_editor_outline_collapsed";

interface CourseOutlinePanelProps {
  lessons: CourseLessonSummary[];
  selectedLessonId: string | null;
  isAddingLesson: boolean;
  slidesForSelectedLesson?: Slide[];
  selectedSlideId?: string | null;
  onSelectLesson: (lessonId: string) => void;
  onAddContentLesson: () => void;
  onAddInteractiveLesson?: () => void;
  onRenameLesson: (lessonId: string, newTitle: string) => void;
  onMoveLesson: (lessonId: string, direction: "up" | "down") => void;
  onRequestDeleteLesson: (lesson: CourseLessonSummary) => void;
  onSelectSlide?: (slideId: string) => void;
  onAddSlide?: () => void;
  onRenameSlide?: (slideId: string, newTitle: string) => void;
  onDuplicateSlide?: (slideId: string) => void;
  onMoveSlide?: (slideId: string, direction: "up" | "down") => void;
  onRequestDeleteSlide?: (slide: Slide) => void;
}

function getInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(OUTLINE_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function CourseOutlinePanel({
  lessons,
  selectedLessonId,
  isAddingLesson,
  slidesForSelectedLesson = [],
  selectedSlideId = null,
  onSelectLesson,
  onAddContentLesson,
  onAddInteractiveLesson,
  onRenameLesson,
  onMoveLesson,
  onRequestDeleteLesson,
  onSelectSlide,
  onAddSlide,
  onRenameSlide,
  onDuplicateSlide,
  onMoveSlide,
  onRequestDeleteSlide,
}: CourseOutlinePanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(getInitialCollapsed);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [openMenuLessonId, setOpenMenuLessonId] = useState<string | null>(null);
  const [renamingLessonId, setRenamingLessonId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [openSlideMenuId, setOpenSlideMenuId] = useState<string | null>(null);
  const [renamingSlideId, setRenamingSlideId] = useState<string | null>(null);
  const [renameSlideValue, setRenameSlideValue] = useState("");

  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const lessonItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) ?? null;

  useEffect(() => {
    const selectedIdx = lessons.findIndex((l) => l.id === selectedLessonId);
    if (selectedIdx >= 0) {
      setFocusedIndex(selectedIdx);
    }
  }, [lessons, selectedLessonId]);

  useEffect(() => {
    if (renamingLessonId) {
      const frame = window.requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
      return () => {
        window.cancelAnimationFrame(frame);
      };
    }
    return undefined;
  }, [renamingLessonId]);

  function toggleCollapsed() {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(OUTLINE_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function startRenaming(lesson: CourseLessonSummary) {
    setOpenMenuLessonId(null);
    setRenamingLessonId(lesson.id);
    setRenameValue(lesson.title);
  }

  function commitRename(lesson: CourseLessonSummary) {
    const trimmed = renameValue.trim();
    setRenamingLessonId(null);
    if (trimmed && trimmed !== lesson.title) {
      onRenameLesson(lesson.id, trimmed);
    }
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = Math.min(lessons.length - 1, index + 1);
      const nextLesson = lessons[nextIndex];
      if (nextLesson) {
        setFocusedIndex(nextIndex);
        onSelectLesson(nextLesson.id);
        lessonItemRefs.current[nextIndex]?.focus();
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex = Math.max(0, index - 1);
      const prevLesson = lessons[prevIndex];
      if (prevLesson) {
        setFocusedIndex(prevIndex);
        onSelectLesson(prevLesson.id);
        lessonItemRefs.current[prevIndex]?.focus();
      }
    } else if (event.key === "Enter") {
      const lesson = lessons[index];
      if (lesson) {
        event.preventDefault();
        onSelectLesson(lesson.id);
      }
    }
  }

  if (isCollapsed) {
    return (
      <aside
        aria-label="Course outline"
        className="bg-surface border-r border-border p-2 flex flex-col items-center shrink-0"
      >
        <button
          type="button"
          aria-label="Expand course outline"
          aria-expanded="false"
          onClick={toggleCollapsed}
          className="h-control-sm w-control-sm rounded-control border border-border bg-surface hover:bg-bg text-ink inline-flex items-center justify-center cursor-pointer"
        >
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Course outline"
      className="w-outline bg-surface border-r border-border flex flex-col shrink-0"
    >
      <div className="p-3 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-overline font-semibold uppercase tracking-overline text-ink-muted truncate">
            COURSE OUTLINE
          </span>
          <span className="rounded-pill bg-primary-tint text-primary px-2 py-0.5 text-caption font-semibold">
            {lessons.length}
          </span>
        </div>

        <button
          type="button"
          aria-label="Collapse course outline"
          aria-expanded="true"
          onClick={toggleCollapsed}
          className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="p-3 border-b border-border relative">
        <button
          type="button"
          disabled={isAddingLesson}
          aria-haspopup="menu"
          aria-expanded={isAddMenuOpen}
          onClick={() => {
            setIsAddMenuOpen((prev) => !prev);
          }}
          className="w-full h-control-sm rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink px-3 text-small font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Add</span>
        </button>

        {isAddMenuOpen ? (
          <div
            role="menu"
            aria-label="Add lesson"
            className="mt-1 bg-surface border border-border rounded-card shadow-card p-1 flex flex-col gap-1 z-20 relative"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsAddMenuOpen(false);
                onAddContentLesson();
              }}
              className="h-control-sm px-2 rounded-control hover:bg-primary-tint text-small text-ink inline-flex items-center gap-2 text-left cursor-pointer"
            >
              <FileText size={16} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
              <span>Content lesson</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsAddMenuOpen(false);
                onAddInteractiveLesson?.();
              }}
              className="h-control-sm px-2 rounded-control hover:bg-primary-tint text-small text-ink inline-flex items-center gap-2 text-left cursor-pointer"
            >
              <GitBranch size={16} strokeWidth={1.75} className="text-accent" aria-hidden="true" />
              <span>Interactive lesson</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {lessons.length === 0 ? (
          <p className="p-3 text-caption text-ink-muted text-center">No lessons yet.</p>
        ) : (
          <ul aria-label="Course lessons" className="flex flex-col gap-2">
            {lessons.map((lesson, index) => {
              const isSelected = lesson.id === selectedLessonId;
              const isRenaming = renamingLessonId === lesson.id;
              const isMenuOpen = openMenuLessonId === lesson.id;

              return (
                <li key={lesson.id} className="relative">
                  {isRenaming ? (
                    <div className="p-2 rounded-card border border-primary bg-primary-tint">
                      <input
                        ref={renameInputRef}
                        type="text"
                        aria-label="Rename lesson"
                        maxLength={120}
                        value={renameValue}
                        onChange={(event) => {
                          setRenameValue(event.target.value);
                        }}
                        onBlur={() => {
                          commitRename(lesson);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitRename(lesson);
                          } else if (event.key === "Escape") {
                            event.preventDefault();
                            setRenamingLessonId(null);
                          }
                        }}
                        className="w-full h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                      />
                    </div>
                  ) : (
                    <div
                      className={`rounded-card border flex items-center gap-1 pr-1 ${
                        isSelected
                          ? "border-accent bg-primary-tint"
                          : "border-border bg-surface hover:bg-bg"
                      }`}
                    >
                      <button
                        ref={(el) => {
                          lessonItemRefs.current[index] = el;
                        }}
                        type="button"
                        aria-current={isSelected ? "true" : undefined}
                        tabIndex={index === focusedIndex ? 0 : -1}
                        onClick={() => {
                          setFocusedIndex(index);
                          onSelectLesson(lesson.id);
                        }}
                        onKeyDown={(event) => {
                          handleListKeyDown(event, index);
                        }}
                        className="flex-1 min-w-0 p-2 flex items-center gap-2 text-left cursor-pointer rounded-card"
                      >
                        <div className="h-control-sm w-control-sm rounded-control bg-bg border border-border flex items-center justify-center shrink-0 text-primary">
                          <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-caption text-ink-muted">
                            Lesson {lesson.orderNo}
                          </span>
                          <span className="block text-small font-medium text-ink truncate">
                            {lesson.title}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Lesson actions for ${lesson.title}`}
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        onClick={() => {
                          setOpenMenuLessonId((prev) => (prev === lesson.id ? null : lesson.id));
                        }}
                        className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {isMenuOpen ? (
                    <div
                      role="menu"
                      aria-label={`Actions for ${lesson.title}`}
                      className="mt-1 bg-surface border border-border rounded-card shadow-card p-1 flex flex-col gap-1 z-20 relative"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          startRenaming(lesson);
                        }}
                        className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={index === 0}
                        onClick={() => {
                          setOpenMenuLessonId(null);
                          onMoveLesson(lesson.id, "up");
                        }}
                        className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Move up</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={index === lessons.length - 1}
                        onClick={() => {
                          setOpenMenuLessonId(null);
                          onMoveLesson(lesson.id, "down");
                        }}
                        className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Move down</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuLessonId(null);
                          onRequestDeleteLesson(lesson);
                        }}
                        className="h-control-sm px-2 rounded-control hover:bg-danger-tint text-small text-danger inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  ) : null}

                  {isSelected && lesson.type === "slides" && slidesForSelectedLesson.length > 0 ? (
                    <ul
                      aria-label="Slide thumbnails"
                      className="mt-2 pl-2 border-l border-border flex flex-col gap-2"
                    >
                      {slidesForSelectedLesson.map((slide, slideIdx) => {
                        const isSlideSelected = slide.id === selectedSlideId;
                        const isSlideMenuOpen = openSlideMenuId === slide.id;
                        const isRenamingSlide = renamingSlideId === slide.id;
                        return (
                          <li key={slide.id} className="relative">
                            {isRenamingSlide ? (
                              <div className="p-2 rounded-card border border-primary bg-primary-tint">
                                <input
                                  type="text"
                                  aria-label="Rename slide"
                                  autoFocus
                                  maxLength={120}
                                  value={renameSlideValue}
                                  onChange={(event) => {
                                    setRenameSlideValue(event.target.value);
                                  }}
                                  onBlur={() => {
                                    const trimmed = renameSlideValue.trim();
                                    setRenamingSlideId(null);
                                    if (trimmed && trimmed !== slide.title) {
                                      onRenameSlide?.(slide.id, trimmed);
                                    }
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      const trimmed = renameSlideValue.trim();
                                      setRenamingSlideId(null);
                                      if (trimmed && trimmed !== slide.title) {
                                        onRenameSlide?.(slide.id, trimmed);
                                      }
                                    } else if (event.key === "Escape") {
                                      event.preventDefault();
                                      setRenamingSlideId(null);
                                    }
                                  }}
                                  className="w-full h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                                />
                              </div>
                            ) : (
                              <div
                                className={`rounded-card border p-1.5 flex flex-col gap-1 ${
                                  isSlideSelected
                                    ? "border-accent bg-primary-tint"
                                    : "border-border bg-surface hover:bg-bg"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    aria-current={isSlideSelected ? "true" : undefined}
                                    onClick={() => {
                                      onSelectSlide?.(slide.id);
                                    }}
                                    className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-caption font-medium text-ink cursor-pointer"
                                  >
                                    <span className="text-ink-muted shrink-0">{slideIdx + 1}.</span>
                                    <span className="truncate">{slide.title}</span>
                                  </button>

                                  <button
                                    type="button"
                                    aria-label={`Slide actions for ${slide.title}`}
                                    aria-haspopup="menu"
                                    aria-expanded={isSlideMenuOpen}
                                    onClick={() => {
                                      setOpenSlideMenuId((prev) =>
                                        prev === slide.id ? null : slide.id,
                                      );
                                    }}
                                    className="h-6 w-6 rounded-control text-ink-muted hover:text-ink hover:bg-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <MoreHorizontal
                                      size={14}
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  aria-label={`Select ${slide.title} thumbnail`}
                                  onClick={() => {
                                    onSelectSlide?.(slide.id);
                                  }}
                                  className="w-full rounded-control overflow-hidden border border-border bg-surface cursor-pointer text-left"
                                >
                                  <ScaledSlideStage slide={slide} width={164} asThumbnail={true} />
                                </button>
                              </div>
                            )}

                            {isSlideMenuOpen ? (
                              <div
                                role="menu"
                                aria-label={`Actions for ${slide.title}`}
                                className="mt-1 bg-surface border border-border rounded-card shadow-card p-1 flex flex-col gap-1 z-20 relative"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenSlideMenuId(null);
                                    setRenamingSlideId(slide.id);
                                    setRenameSlideValue(slide.title);
                                  }}
                                  className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Rename</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenSlideMenuId(null);
                                    onDuplicateSlide?.(slide.id);
                                  }}
                                  className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <CopyPlus size={14} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={slideIdx === 0}
                                  onClick={() => {
                                    setOpenSlideMenuId(null);
                                    onMoveSlide?.(slide.id, "up");
                                  }}
                                  className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Move up</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={slideIdx === slidesForSelectedLesson.length - 1}
                                  onClick={() => {
                                    setOpenSlideMenuId(null);
                                    onMoveSlide?.(slide.id, "down");
                                  }}
                                  className="h-control-sm px-2 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Move down</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={slidesForSelectedLesson.length <= 1}
                                  onClick={() => {
                                    setOpenSlideMenuId(null);
                                    onRequestDeleteSlide?.(slide);
                                  }}
                                  className="h-control-sm px-2 rounded-control hover:bg-danger-tint text-small text-danger inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selectedLesson?.type === "slides" && onAddSlide ? (
        <div className="p-3 border-t border-border">
          <button
            type="button"
            onClick={onAddSlide}
            className="w-full h-control-sm rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>New slide</span>
          </button>
        </div>
      ) : null}
    </aside>
  );
}
