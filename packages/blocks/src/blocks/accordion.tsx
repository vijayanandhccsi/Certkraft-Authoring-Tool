import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const accordionItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "title is required")
    .max(160, "title must be 160 characters or less"),
  text: z.string().trim().min(1, "text is required"),
});

export const accordionBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("accordion"),
  items: z.array(accordionItemSchema).min(1, "items must have at least one item"),
});

export type AccordionBlock = z.infer<typeof accordionBlockSchema>;

export function createDefaultAccordionBlock(): AccordionBlock {
  return {
    id: createBlockUuid(),
    type: "accordion",
    items: [
      {
        title: "Key concept",
        text: "Expand to review the explanation for this concept.",
      },
    ],
  };
}

export function AccordionBlockRender({ block }: BlockRenderProps<AccordionBlock>) {
  const [openIndices, setOpenIndices] = useState<Record<number, boolean>>({ 0: true });

  function toggleIndex(index: number) {
    setOpenIndices((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  return (
    <div className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
      {block.items.map((item, index) => {
        const isOpen = Boolean(openIndices[index]);
        return (
          <div key={`${block.id}-acc-${index}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => {
                toggleIndex(index);
              }}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-body font-medium text-ink hover:bg-bg cursor-pointer"
            >
              <span>{item.title}</span>
              {isOpen ? (
                <ChevronDown
                  size={16}
                  strokeWidth={1.75}
                  className="text-ink-muted shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="text-ink-muted shrink-0"
                  aria-hidden="true"
                />
              )}
            </button>
            {isOpen ? (
              <div className="px-4 pb-3 text-body text-ink whitespace-pre-wrap">{item.text}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function AccordionBlockEditorForm({
  block,
  onChange,
}: BlockEditorFormProps<AccordionBlock>) {
  function updateItem(index: number, patch: { title?: string; text?: string }) {
    const next = block.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onChange({ ...block, items: next });
  }

  function addItem() {
    onChange({
      ...block,
      items: [
        ...block.items,
        {
          title: `Section ${block.items.length + 1}`,
          text: "Details for this section.",
        },
      ],
    });
  }

  function removeItem(index: number) {
    if (block.items.length <= 1) {
      return;
    }
    onChange({ ...block, items: block.items.filter((_, idx) => idx !== index) });
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= block.items.length) {
      return;
    }
    const next = [...block.items];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    onChange({ ...block, items: next });
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-small font-medium text-ink">Accordion sections</span>
      {block.items.map((item, index) => (
        <div
          key={`${block.id}-form-${index}`}
          className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-muted">Section {index + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move accordion section ${index + 1} up`}
                disabled={index === 0}
                onClick={() => {
                  moveItem(index, -1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move accordion section ${index + 1} down`}
                disabled={index === block.items.length - 1}
                onClick={() => {
                  moveItem(index, 1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Remove accordion section ${index + 1}`}
                disabled={block.items.length <= 1}
                onClick={() => {
                  removeItem(index);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            type="text"
            aria-label={`Accordion section ${index + 1} title`}
            maxLength={160}
            value={item.title}
            onChange={(event) => {
              updateItem(index, { title: event.target.value });
            }}
            className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />

          <textarea
            aria-label={`Accordion section ${index + 1} text`}
            rows={3}
            value={item.text}
            onChange={(event) => {
              updateItem(index, { text: event.target.value });
            }}
            className="w-full rounded-control border border-border bg-surface p-2 text-small text-ink resize-y"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Add section</span>
      </button>
    </div>
  );
}

export const accordionBlockDefinition: BlockDefinition<"accordion", AccordionBlock> = {
  type: "accordion",
  label: "Accordion",
  description: "Expandable sections so learners can reveal details on click.",
  category: "Layout",
  schema: accordionBlockSchema,
  createDefault: createDefaultAccordionBlock,
  Render: AccordionBlockRender,
  EditorForm: AccordionBlockEditorForm,
};
