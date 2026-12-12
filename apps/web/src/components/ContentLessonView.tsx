import { ChevronDown, ChevronRight } from "lucide-react";
import type { BlockType, ContentBlock } from "@certkraft/blocks";
import type { CourseLessonSummary } from "../lib/course-format";
import { LessonBlocksCanvas } from "./LessonBlocksCanvas";

interface ContentLessonViewProps {
  lesson: CourseLessonSummary;
  isNotesOpen: boolean;
  blocks: ContentBlock[];
  selectedBlockId: string | null;
  pickerTargetIndex: number | null;
  onToggleNotes: () => void;
  onChangeAuthorNotes: (notes: string) => void;
  onSelectBlock: (blockId: string) => void;
  onUpdateBlock: (updated: ContentBlock) => void;
  onMoveBlock: (blockId: string, direction: "up" | "down") => void;
  onDuplicateBlock: (blockId: string) => void;
  onRequestDeleteBlock: (blockId: string) => void;
  onOpenPicker: (insertIndex: number) => void;
  onClosePicker: () => void;
  onPickBlockType: (type: BlockType, insertIndex?: number) => void;
}

export function ContentLessonView({
  lesson,
  isNotesOpen,
  blocks,
  selectedBlockId,
  pickerTargetIndex,
  onToggleNotes,
  onChangeAuthorNotes,
  onSelectBlock,
  onUpdateBlock,
  onMoveBlock,
  onDuplicateBlock,
  onRequestDeleteBlock,
  onOpenPicker,
  onClosePicker,
  onPickBlockType,
}: ContentLessonViewProps) {
  return (
    <article className="max-w-page mx-auto bg-surface border border-border rounded-card shadow-card p-8 flex flex-col gap-6">
      <h1 className="text-display font-semibold text-ink">{lesson.title}</h1>
      <div className="border border-border rounded-card bg-bg">
        <button
          type="button"
          aria-expanded={isNotesOpen}
          onClick={onToggleNotes}
          className="w-full px-4 py-3 flex items-center justify-between text-small font-medium text-ink cursor-pointer"
        >
          <span>Author notes (not published)</span>
          {isNotesOpen ? (
            <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
        {isNotesOpen ? (
          <div className="px-4 pb-4">
            <textarea
              aria-label="Author notes (not published)"
              data-lesson-meta="true"
              rows={4}
              value={lesson.authorNotes ?? ""}
              onChange={(event) => {
                onChangeAuthorNotes(event.target.value);
              }}
              placeholder="Write reviewer or production notes for this lesson..."
              className="w-full rounded-control border border-border bg-surface p-3 text-body text-ink placeholder:text-ink-muted"
            />
          </div>
        ) : null}
      </div>

      <LessonBlocksCanvas
        blocks={blocks}
        selectedBlockId={selectedBlockId}
        pickerTargetIndex={pickerTargetIndex}
        onSelectBlock={onSelectBlock}
        onUpdateBlock={onUpdateBlock}
        onMoveBlock={onMoveBlock}
        onDuplicateBlock={onDuplicateBlock}
        onRequestDeleteBlock={onRequestDeleteBlock}
        onOpenPicker={onOpenPicker}
        onClosePicker={onClosePicker}
        onPickBlockType={onPickBlockType}
      />
    </article>
  );
}
