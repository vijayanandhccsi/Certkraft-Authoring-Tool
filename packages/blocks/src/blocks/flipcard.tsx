import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCw, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const flipcardItemSchema = z.object({
  front: z
    .string()
    .trim()
    .min(1, "front is required")
    .max(200, "front must be 200 characters or less"),
  back: z
    .string()
    .trim()
    .min(1, "back is required")
    .max(500, "back must be 500 characters or less"),
});

export const flipcardBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("flipcard"),
  cards: z
    .array(flipcardItemSchema)
    .min(1, "flipcard requires at least 1 card")
    .max(6, "flipcard allows at most 6 cards"),
});

export type FlipcardBlock = z.infer<typeof flipcardBlockSchema>;

export function createDefaultFlipcardBlock(): FlipcardBlock {
  return {
    id: createBlockUuid(),
    type: "flipcard",
    cards: [
      { front: "CIA Triad", back: "Confidentiality, Integrity, and Availability." },
      { front: "Least Privilege", back: "Grant only the minimum access needed to do a task." },
    ],
  };
}

export function FlipcardBlockRender({ block }: BlockRenderProps<FlipcardBlock>) {
  const [flippedMap, setFlippedMap] = useState<Record<number, boolean>>({});

  function toggleCard(index: number) {
    setFlippedMap((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  return (
    <div className="@container">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        {block.cards.map((card, index) => {
          const isFlipped = Boolean(flippedMap[index]);
          return (
            <button
              key={`${block.id}-card-${index}`}
              type="button"
              aria-pressed={isFlipped}
              onClick={() => {
                toggleCard(index);
              }}
              className={`min-h-36 rounded-card border p-4 text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors duration-200 motion-reduce:transition-none ${
                isFlipped
                  ? "border-primary bg-primary-tint text-ink"
                  : "border-border bg-surface hover:border-primary text-ink"
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-overline font-semibold uppercase tracking-overline text-primary">
                  {isFlipped ? "Back" : "Front"}
                </span>
                <RotateCw
                  size={14}
                  strokeWidth={1.75}
                  className="text-ink-muted"
                  aria-hidden="true"
                />
              </div>
              <p className="text-body font-medium text-ink whitespace-pre-wrap">
                {isFlipped ? card.back : card.front}
              </p>
              <span className="text-caption text-ink-muted">
                {isFlipped
                  ? "Click or press Enter/Space to show front"
                  : "Click or press Enter/Space to flip"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FlipcardBlockEditorForm({ block, onChange }: BlockEditorFormProps<FlipcardBlock>) {
  function updateCard(index: number, patch: { front?: string; back?: string }) {
    const next = block.cards.map((card, idx) => (idx === index ? { ...card, ...patch } : card));
    onChange({ ...block, cards: next });
  }

  function addCard() {
    if (block.cards.length >= 6) {
      return;
    }
    onChange({
      ...block,
      cards: [
        ...block.cards,
        { front: `Term ${block.cards.length + 1}`, back: "Definition or answer." },
      ],
    });
  }

  function removeCard(index: number) {
    if (block.cards.length <= 1) {
      return;
    }
    onChange({ ...block, cards: block.cards.filter((_, idx) => idx !== index) });
  }

  function moveCard(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= block.cards.length) {
      return;
    }
    const next = [...block.cards];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    onChange({ ...block, cards: next });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-small font-medium text-ink">Flip cards (1 to 6)</span>
        <span className="text-caption text-ink-muted">{block.cards.length} / 6</span>
      </div>

      {block.cards.map((card, index) => (
        <div
          key={`${block.id}-cardform-${index}`}
          className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-muted">Card {index + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move card ${index + 1} up`}
                disabled={index === 0}
                onClick={() => {
                  moveCard(index, -1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move card ${index + 1} down`}
                disabled={index === block.cards.length - 1}
                onClick={() => {
                  moveCard(index, 1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Remove card ${index + 1}`}
                disabled={block.cards.length <= 1}
                onClick={() => {
                  removeCard(index);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            type="text"
            aria-label={`Card ${index + 1} front`}
            maxLength={200}
            value={card.front}
            onChange={(event) => {
              updateCard(index, { front: event.target.value });
            }}
            className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />

          <textarea
            aria-label={`Card ${index + 1} back`}
            rows={2}
            maxLength={500}
            value={card.back}
            onChange={(event) => {
              updateCard(index, { back: event.target.value });
            }}
            className="w-full rounded-control border border-border bg-surface p-2 text-small text-ink resize-y"
          />
        </div>
      ))}

      <button
        type="button"
        disabled={block.cards.length >= 6}
        onClick={addCard}
        className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Add card</span>
      </button>
      <p className="text-caption text-ink-muted">Add up to 6 cards.</p>
    </div>
  );
}

export const flipcardBlockDefinition: BlockDefinition<"flipcard", FlipcardBlock> = {
  type: "flipcard",
  label: "Flip cards",
  description: "Grid of 1–6 cards that flip on click, Enter, or Space.",
  category: "Interactive",
  schema: flipcardBlockSchema,
  createDefault: createDefaultFlipcardBlock,
  Render: FlipcardBlockRender,
  EditorForm: FlipcardBlockEditorForm,
};
