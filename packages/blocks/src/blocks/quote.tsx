import { useState } from "react";
import { Quote } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const quoteBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("quote"),
  text: z.string().trim().min(1, "text is required"),
  cite: z.string().trim().max(160, "cite must be 160 characters or less").optional(),
});

export type QuoteBlock = z.infer<typeof quoteBlockSchema>;

export function createDefaultQuoteBlock(): QuoteBlock {
  return {
    id: createBlockUuid(),
    type: "quote",
    text: "Security is a process, not a product.",
    cite: "Bruce Schneier",
  };
}

export function QuoteBlockRender({
  block,
  isInlineEditable = false,
  onChange,
}: BlockRenderProps<QuoteBlock>) {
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

  return (
    <blockquote className="border-l-4 border-primary bg-bg rounded-r-card px-4 py-3 flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <Quote
          size={16}
          strokeWidth={1.75}
          className="text-primary mt-1 shrink-0"
          aria-hidden="true"
        />
        {isEditingInline && isInlineEditable && onChange ? (
          <textarea
            aria-label="Edit quote text"
            autoFocus
            rows={2}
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
            className="flex-1 rounded-control border border-accent bg-surface p-2 text-body italic text-ink resize-y"
          />
        ) : (
          <p
            onClick={() => {
              startInlineEdit();
            }}
            onDoubleClick={() => {
              startInlineEdit();
            }}
            className={`text-body italic text-ink whitespace-pre-wrap flex-1 ${
              isInlineEditable ? "cursor-text" : ""
            }`}
          >
            {block.text}
          </p>
        )}
      </div>
      {block.cite && block.cite.trim().length > 0 ? (
        <footer className="text-small text-ink-muted pl-6">— {block.cite}</footer>
      ) : null}
    </blockquote>
  );
}

export function QuoteBlockEditorForm({ block, onChange }: BlockEditorFormProps<QuoteBlock>) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`quote-text-${block.id}`} className="text-small font-medium text-ink">
          Quote text
        </label>
        <textarea
          id={`quote-text-${block.id}`}
          rows={4}
          value={block.text}
          onChange={(event) => {
            onChange({ ...block, text: event.target.value });
          }}
          className="w-full rounded-control border border-border bg-surface p-3 text-body text-ink resize-y"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`quote-cite-${block.id}`} className="text-small font-medium text-ink">
          Attribution (optional)
        </label>
        <input
          id={`quote-cite-${block.id}`}
          type="text"
          maxLength={160}
          value={block.cite ?? ""}
          placeholder="Author or source"
          onChange={(event) => {
            const next = event.target.value;
            onChange({
              ...block,
              cite: next.trim().length > 0 ? next : undefined,
            });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>
    </div>
  );
}

export const quoteBlockDefinition: BlockDefinition<"quote", QuoteBlock> = {
  type: "quote",
  label: "Quote",
  description: "Quoted statement with optional attribution.",
  category: "Text",
  schema: quoteBlockSchema,
  createDefault: createDefaultQuoteBlock,
  Render: QuoteBlockRender,
  EditorForm: QuoteBlockEditorForm,
};
