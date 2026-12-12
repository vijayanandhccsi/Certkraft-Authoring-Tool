import { useState } from "react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const headingBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("heading"),
  text: z
    .string()
    .trim()
    .min(1, "text is required")
    .max(240, "text must be 240 characters or less"),
  level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
});

export type HeadingBlock = z.infer<typeof headingBlockSchema>;

export function createDefaultHeadingBlock(): HeadingBlock {
  return {
    id: createBlockUuid(),
    type: "heading",
    text: "Section heading",
    level: 2,
  };
}

const LEVEL_STYLES: Record<HeadingBlock["level"], string> = {
  2: "text-h2 font-semibold text-ink",
  3: "text-h3 font-semibold text-ink",
  4: "text-body font-semibold text-ink",
};

export function HeadingBlockRender({
  block,
  isInlineEditable = false,
  onChange,
}: BlockRenderProps<HeadingBlock>) {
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
      <input
        type="text"
        aria-label="Edit heading text"
        autoFocus
        maxLength={240}
        value={block.text}
        onChange={(event) => {
          onChange({ ...block, text: event.target.value });
        }}
        onBlur={finishInlineEdit}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "Escape") {
            event.preventDefault();
            finishInlineEdit();
          }
        }}
        className={`w-full bg-surface rounded-control border border-accent px-2 py-1 ${LEVEL_STYLES[block.level]}`}
      />
    );
  }

  const className = `${LEVEL_STYLES[block.level]} ${isInlineEditable ? "cursor-text" : ""}`;
  const handlers = isInlineEditable
    ? {
        onClick: () => {
          startInlineEdit();
        },
        onDoubleClick: () => {
          startInlineEdit();
        },
      }
    : undefined;

  if (block.level === 2) {
    return (
      <h2 className={className} {...handlers}>
        {block.text}
      </h2>
    );
  }
  if (block.level === 3) {
    return (
      <h3 className={className} {...handlers}>
        {block.text}
      </h3>
    );
  }
  return (
    <h4 className={className} {...handlers}>
      {block.text}
    </h4>
  );
}

export function HeadingBlockEditorForm({ block, onChange }: BlockEditorFormProps<HeadingBlock>) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`heading-level-${block.id}`} className="text-small font-medium text-ink">
          Heading level
        </label>
        <select
          id={`heading-level-${block.id}`}
          value={String(block.level)}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            const level: HeadingBlock["level"] = parsed === 3 ? 3 : parsed === 4 ? 4 : 2;
            onChange({ ...block, level });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="2">Heading 2 (Section)</option>
          <option value="3">Heading 3 (Subsection)</option>
          <option value="4">Heading 4 (Minor)</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`heading-text-${block.id}`} className="text-small font-medium text-ink">
          Heading text
        </label>
        <input
          id={`heading-text-${block.id}`}
          type="text"
          maxLength={240}
          value={block.text}
          onChange={(event) => {
            onChange({ ...block, text: event.target.value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>
    </div>
  );
}

export const headingBlockDefinition: BlockDefinition<"heading", HeadingBlock> = {
  type: "heading",
  label: "Heading",
  description: "Section title (H2, H3, or H4) to structure your page.",
  category: "Text",
  schema: headingBlockSchema,
  createDefault: createDefaultHeadingBlock,
  Render: HeadingBlockRender,
  EditorForm: HeadingBlockEditorForm,
};
