import { ArrowDown, ArrowUp, Copy, HelpCircle, Plus, Trash2 } from "lucide-react";
import {
  ALL_BLOCK_DEFINITIONS,
  renderContentBlock,
  type BlockType,
  type ContentBlock,
} from "@certkraft/blocks";
import { BlockPickerPopover } from "./BlockPickerPopover";

interface LessonBlocksCanvasProps {
  blocks: ContentBlock[];
  selectedBlockId: string | null;
  pickerTargetIndex: number | null;
  onSelectBlock: (blockId: string) => void;
  onUpdateBlock: (updated: ContentBlock) => void;
  onMoveBlock: (blockId: string, direction: "up" | "down") => void;
  onDuplicateBlock: (blockId: string) => void;
  onRequestDeleteBlock: (blockId: string) => void;
  onOpenPicker: (insertIndex: number) => void;
  onClosePicker: () => void;
  onPickBlockType: (type: BlockType, insertIndex: number) => void;
}

export function LessonBlocksCanvas({
  blocks,
  selectedBlockId,
  pickerTargetIndex,
  onSelectBlock,
  onUpdateBlock,
  onMoveBlock,
  onDuplicateBlock,
  onRequestDeleteBlock,
  onOpenPicker,
  onClosePicker,
  onPickBlockType,
}: LessonBlocksCanvasProps) {
  return (
    <div className="flex flex-col gap-4">
      {blocks.length > 0 ? (
        <div className="flex flex-col gap-2">
          {blocks.map((block, index) => {
            const isSelected = selectedBlockId === block.id;
            const definition = ALL_BLOCK_DEFINITIONS[block.type];

            return (
              <div key={block.id} className="flex flex-col gap-2">
                <div
                  role="region"
                  tabIndex={0}
                  aria-label={`${definition.label} block ${index + 1}`}
                  onClick={() => {
                    onSelectBlock(block.id);
                  }}
                  onFocus={() => {
                    onSelectBlock(block.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.altKey && event.key === "ArrowUp") {
                      event.preventDefault();
                      onMoveBlock(block.id, "up");
                      return;
                    }
                    if (event.altKey && event.key === "ArrowDown") {
                      event.preventDefault();
                      onMoveBlock(block.id, "down");
                      return;
                    }
                    if (event.key === "Delete") {
                      const target = event.target as HTMLElement | null;
                      const tagName = target?.tagName;
                      if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
                        return;
                      }
                      event.preventDefault();
                      onSelectBlock(block.id);
                      onRequestDeleteBlock(block.id);
                    }
                  }}
                  className={`group relative rounded-card border p-4 transition-colors ${
                    isSelected
                      ? "border-accent ring-2 ring-accent bg-surface"
                      : "border-transparent hover:border-border focus-within:border-border"
                  }`}
                >
                  <div
                    role="toolbar"
                    aria-label={`${definition.label} block actions`}
                    className={`absolute -top-3 right-3 z-10 flex items-center gap-0.5 rounded-control border border-border bg-surface px-1 py-0.5 shadow-card transition-opacity ${
                      isSelected
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Move ${definition.label} block ${index + 1} up`}
                      title="Move up (Alt+Up)"
                      disabled={index === 0}
                      onClick={(event) => {
                        event.stopPropagation();
                        onMoveBlock(block.id, "up");
                      }}
                      className="h-7 w-7 rounded-control text-ink-muted hover:text-ink hover:bg-bg disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${definition.label} block ${index + 1} down`}
                      title="Move down (Alt+Down)"
                      disabled={index === blocks.length - 1}
                      onClick={(event) => {
                        event.stopPropagation();
                        onMoveBlock(block.id, "down");
                      }}
                      className="h-7 w-7 rounded-control text-ink-muted hover:text-ink hover:bg-bg disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate ${definition.label} block ${index + 1}`}
                      title="Duplicate block"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDuplicateBlock(block.id);
                      }}
                      className="h-7 w-7 rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
                    >
                      <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${definition.label} block ${index + 1}`}
                      title="Delete block (Delete)"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRequestDeleteBlock(block.id);
                      }}
                      className="h-7 w-7 rounded-control text-danger hover:bg-danger-tint inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  {renderContentBlock({
                    block,
                    isInlineEditable: isSelected,
                    onChange: onUpdateBlock,
                  })}
                </div>

                {index < blocks.length - 1 ? (
                  <div className="relative flex flex-col items-center">
                    <div className="w-full flex items-center gap-2">
                      <div className="flex-1 h-px bg-border" aria-hidden="true" />
                      <button
                        type="button"
                        aria-label={`Insert block after block ${index + 1}`}
                        onClick={() => {
                          if (pickerTargetIndex === index + 1) {
                            onClosePicker();
                          } else {
                            onOpenPicker(index + 1);
                          }
                        }}
                        className="h-6 w-6 rounded-pill border border-border bg-surface hover:border-primary hover:text-primary text-ink-muted inline-flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <div className="flex-1 h-px bg-border" aria-hidden="true" />
                    </div>
                    {pickerTargetIndex === index + 1 ? (
                      <BlockPickerPopover
                        isOpen={true}
                        onSelect={(type) => {
                          onPickBlockType(type, index + 1);
                        }}
                        onClose={onClosePicker}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-6 text-center text-small text-ink-muted border border-dashed border-border rounded-card">
          This lesson has no blocks yet. Use Add block below or the Insert tab to start writing.
        </p>
      )}

      <div className="flex flex-col pt-2 border-t border-border">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            aria-expanded={pickerTargetIndex === blocks.length}
            onClick={() => {
              if (pickerTargetIndex === blocks.length) {
                onClosePicker();
              } else {
                onOpenPicker(blocks.length);
              }
            }}
            className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-small font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Add block</span>
          </button>

          <button
            type="button"
            aria-disabled="true"
            title="Coming soon"
            onClick={(event) => {
              event.preventDefault();
            }}
            className="h-control px-4 rounded-control border border-border bg-surface text-ink text-small font-medium inline-flex items-center gap-2 opacity-60 cursor-not-allowed"
          >
            <HelpCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Quizzes &amp; Assessments</span>
          </button>
        </div>

        {pickerTargetIndex === blocks.length ? (
          <BlockPickerPopover
            isOpen={true}
            onSelect={(type) => {
              onPickBlockType(type, blocks.length);
            }}
            onClose={onClosePicker}
          />
        ) : null}
      </div>
    </div>
  );
}
