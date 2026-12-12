import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import {
  ALL_BLOCK_DEFINITIONS,
  renderContentBlockEditorForm,
  type ContentBlock,
  type MediaPickRequest,
} from "@certkraft/blocks";
import { BlockIcon } from "./BlockIcon";
import type { CourseLessonSummary, LessonNextButton } from "../lib/course-format";

export type InspectorTab = "navigation" | "block" | "comments";

interface LessonPropertiesPanelProps {
  lesson: CourseLessonSummary | null;
  activeTab: InspectorTab;
  selectedBlock: ContentBlock | null;
  onTabChange: (tab: InspectorTab) => void;
  onTitleChange: (lessonId: string, title: string) => void;
  onRestoreSavedTitle: (lessonId: string) => void;
  onHiddenChange: (lessonId: string, hidden: boolean) => void;
  onNextButtonChange: (lessonId: string, nextButton: LessonNextButton) => void;
  onBlockChange: (updated: ContentBlock) => void;
  onPickMedia?: (request: MediaPickRequest) => void;
}

export function LessonPropertiesPanel({
  lesson,
  activeTab,
  selectedBlock,
  onTabChange,
  onTitleChange,
  onRestoreSavedTitle,
  onHiddenChange,
  onNextButtonChange,
  onBlockChange,
  onPickMedia,
}: LessonPropertiesPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isCourseDefaultsOpen, setIsCourseDefaultsOpen] = useState(false);
  const [emptyTitleHintLessonId, setEmptyTitleHintLessonId] = useState<string | null>(null);

  if (isCollapsed) {
    return (
      <aside
        aria-label="Lesson properties"
        className="bg-surface border-l border-border p-2 flex flex-col items-center shrink-0"
      >
        <button
          type="button"
          aria-label="Expand properties panel"
          aria-expanded="false"
          onClick={() => {
            setIsCollapsed(false);
          }}
          className="h-control-sm w-control-sm rounded-control border border-border bg-surface hover:bg-bg text-ink inline-flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Lesson properties"
      className="w-panel bg-surface border-l border-border flex flex-col shrink-0"
    >
      <div className="p-3 border-b border-border flex items-center justify-between gap-2">
        <div role="tablist" aria-label="Inspector tabs" className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "navigation"}
            onClick={() => {
              onTabChange("navigation");
            }}
            className={`h-control-sm px-2.5 rounded-pill text-small font-medium cursor-pointer truncate ${
              activeTab === "navigation"
                ? "bg-primary-tint text-primary"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Lesson &amp; navigation
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "block"}
            onClick={() => {
              onTabChange("block");
            }}
            className={`h-control-sm px-2.5 rounded-pill text-small font-medium cursor-pointer ${
              activeTab === "block"
                ? "bg-primary-tint text-primary"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Block
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "comments"}
            onClick={() => {
              onTabChange("comments");
            }}
            className={`h-control-sm px-2.5 rounded-pill text-small font-medium cursor-pointer ${
              activeTab === "comments"
                ? "bg-primary-tint text-primary"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Comments
          </button>
        </div>

        <button
          type="button"
          aria-label="Collapse properties panel"
          aria-expanded="true"
          onClick={() => {
            setIsCollapsed(true);
          }}
          className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "block" ? (
          selectedBlock ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <BlockIcon type={selectedBlock.type} size={16} className="text-primary" />
                <span className="text-small font-semibold text-ink">
                  {ALL_BLOCK_DEFINITIONS[selectedBlock.type].label}
                </span>
              </div>
              {renderContentBlockEditorForm({
                block: selectedBlock,
                onChange: onBlockChange,
                onPickMedia,
              })}
            </div>
          ) : (
            <p className="text-small text-ink-muted">
              Select a block on the page to edit its properties.
            </p>
          )
        ) : activeTab === "comments" ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-2">
            <MessageSquare
              size={24}
              strokeWidth={1.75}
              className="text-ink-muted"
              aria-hidden="true"
            />
            <p className="text-small text-ink-muted">No comments yet</p>
          </div>
        ) : !lesson ? (
          <p className="text-small text-ink-muted">
            Select or add a lesson to configure navigation settings.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <label htmlFor="panel-lesson-title" className="text-small font-medium text-ink">
                Lesson title
              </label>
              <input
                id="panel-lesson-title"
                data-lesson-meta="true"
                type="text"
                maxLength={120}
                value={lesson.title}
                aria-describedby={
                  emptyTitleHintLessonId === lesson.id ? "panel-lesson-title-hint" : undefined
                }
                onChange={(event) => {
                  if (
                    event.target.value.trim().length > 0 &&
                    emptyTitleHintLessonId === lesson.id
                  ) {
                    setEmptyTitleHintLessonId(null);
                  }
                  onTitleChange(lesson.id, event.target.value);
                }}
                onBlur={() => {
                  if (lesson.title.trim().length === 0) {
                    onRestoreSavedTitle(lesson.id);
                    setEmptyTitleHintLessonId(lesson.id);
                  }
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              />
              {emptyTitleHintLessonId === lesson.id ? (
                <p id="panel-lesson-title-hint" role="status" className="text-caption text-danger">
                  A lesson needs a title.
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-overline font-semibold uppercase tracking-overline text-ink-muted">
                Lesson visibility
              </span>
              <label
                htmlFor="panel-lesson-hidden"
                className="flex items-center gap-2 text-small text-ink cursor-pointer"
              >
                <input
                  id="panel-lesson-hidden"
                  type="checkbox"
                  checked={lesson.hidden}
                  onChange={(event) => {
                    onHiddenChange(lesson.id, event.target.checked);
                  }}
                  className="h-4 w-4 rounded-control border border-border"
                />
                <span>Hide this lesson from learners</span>
              </label>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="panel-lesson-next" className="text-small font-medium text-ink">
                Learners can leave this lesson
              </label>
              <select
                id="panel-lesson-next"
                value={lesson.nextButton}
                onChange={(event) => {
                  const value = event.target.value as LessonNextButton;
                  onNextButtonChange(lesson.id, value);
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              >
                <option value="course_default">
                  Course default — built-in Next always available
                </option>
                <option value="always">Always</option>
                <option value="after_all_blocks">After viewing every block</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>

            <div className="border-t border-border pt-4">
              <button
                type="button"
                aria-expanded={isCourseDefaultsOpen}
                onClick={() => {
                  setIsCourseDefaultsOpen((prev) => !prev);
                }}
                className="w-full flex items-center justify-between text-small font-medium text-ink cursor-pointer"
              >
                <span>Course defaults</span>
                {isCourseDefaultsOpen ? (
                  <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
              {isCourseDefaultsOpen ? (
                <p className="mt-2 text-small text-ink-muted">Coming in a later step</p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
