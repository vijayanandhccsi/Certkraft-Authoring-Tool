import { useState } from "react";
import { z } from "zod";
import { renderInlineFormattedText } from "../inline-format.js";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const paragraphBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("paragraph"),
  text: z.string().trim().min(1, "text is required"),
});

export type ParagraphBlock = z.infer<typeof paragraphBlockSchema>;

export function createDefaultParagraphBlock(): ParagraphBlock {
  return {
    id: createBlockUuid(),
    type: "paragraph",
    text: "Write your paragraph here. You can use **bold**, *italic*, and `code`.",
  };
}

export function ParagraphBlockRender({
  block,
  isInlineEditable = false,
  onChange,
}: BlockRenderProps<ParagraphBlock>) {
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [fallbackText, setFallbackText] = useState(block.text);

  function startInlineEdit() {
    if (!isInlineEditable || !onChange) {
      return;
    }
    setFallbackText(block.text);
    setIsEditingInline(true);
  }

  function finishInlineEdit() {
    if (block.text.trim().length === 0 && onChange) {
      onChange({ ...block, text: fallbackText });
    }
    setIsEditingInline(false);
  }

  if (isEditingInline && isInlineEditable && onChange) {
    return (
      <textarea
        aria-label="Edit paragraph text"
        autoFocus
        rows={3}
        value={block.text}
        onChange={(event) => {
          onChange({ ...block, text: event.target.value });
        }}
        onBlur={finishInlineEdit}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            finishInlineEdit();
          }
        }}
        className="w-full rounded-control border border-accent bg-surface p-2 text-body text-ink leading-relaxed resize-y"
      />
    );
  }

  return (
    <p
      className={`text-body text-ink leading-relaxed whitespace-pre-wrap ${
        isInlineEditable ? "cursor-text" : ""
      }`}
      onClick={() => {
        startInlineEdit();
      }}
      onDoubleClick={() => {
        startInlineEdit();
      }}
    >
      {renderInlineFormattedText(block.text, `para-${block.id}`)}
    </p>
  );
}

export function ParagraphBlockEditorForm({
  block,
  onChange,
}: BlockEditorFormProps<ParagraphBlock>) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`paragraph-text-${block.id}`} className="text-small font-medium text-ink">
        Paragraph text
      </label>
      <textarea
        id={`paragraph-text-${block.id}`}
        rows={5}
        value={block.text}
        onChange={(event) => {
          onChange({ ...block, text: event.target.value });
        }}
        className="w-full rounded-control border border-border bg-surface p-3 text-body text-ink resize-y"
      />
      <p className="text-caption text-ink-muted">Supports inline **bold**, *italic*, and `code`.</p>
    </div>
  );
}

export const paragraphBlockDefinition: BlockDefinition<"paragraph", ParagraphBlock> = {
  type: "paragraph",
  label: "Paragraph",
  description: "Body text with **bold**, *italic*, and `code` formatting.",
  category: "Text",
  schema: paragraphBlockSchema,
  createDefault: createDefaultParagraphBlock,
  Render: ParagraphBlockRender,
  EditorForm: ParagraphBlockEditorForm,
};
