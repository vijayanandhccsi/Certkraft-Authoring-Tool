import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const tabItemSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "label is required")
    .max(80, "label must be 80 characters or less"),
  text: z.string().trim().min(1, "text is required"),
});

export const tabsBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("tabs"),
  items: z
    .array(tabItemSchema)
    .min(2, "tabs require at least 2 items")
    .max(6, "tabs allow at most 6 items"),
});

export type TabsBlock = z.infer<typeof tabsBlockSchema>;

export function createDefaultTabsBlock(): TabsBlock {
  return {
    id: createBlockUuid(),
    type: "tabs",
    items: [
      { label: "Overview", text: "Introduce the first key concept for learners." },
      { label: "Details", text: "Compare how it behaves in real scenarios." },
    ],
  };
}

export function TabsBlockRender({ block }: BlockRenderProps<TabsBlock>) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const safeIndex = Math.min(selectedIndex, Math.max(0, block.items.length - 1));
  const activeItem = block.items[safeIndex];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = block.items.length;
    if (count === 0) {
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % count;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setSelectedIndex(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="@container">
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div
          role="tablist"
          aria-label="Lesson content tabs"
          className="px-2 @sm:px-3 pt-2 border-b border-border bg-bg flex flex-nowrap overflow-x-auto @sm:flex-wrap items-center gap-1"
        >
          {block.items.map((item, index) => {
            const isSelected = safeIndex === index;
            return (
              <button
                key={`${block.id}-tab-${index}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`block-tab-${block.id}-${index}`}
                aria-selected={isSelected}
                aria-controls={isSelected ? `block-tabpanel-${block.id}-${index}` : undefined}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setSelectedIndex(index);
                }}
                onKeyDown={(event) => {
                  handleTabKeyDown(event, index);
                }}
                className={`h-control-sm px-2.5 @sm:px-3 shrink-0 rounded-t-control text-small font-medium border-b-2 cursor-pointer ${
                  isSelected
                    ? "bg-surface border-primary text-primary"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {activeItem ? (
          <div
            role="tabpanel"
            id={`block-tabpanel-${block.id}-${safeIndex}`}
            aria-labelledby={`block-tab-${block.id}-${safeIndex}`}
            className="p-3 @sm:p-4 text-body text-ink whitespace-pre-wrap"
          >
            {activeItem.text}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function TabsBlockEditorForm({ block, onChange }: BlockEditorFormProps<TabsBlock>) {
  function updateItem(index: number, patch: { label?: string; text?: string }) {
    const next = block.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onChange({ ...block, items: next });
  }

  function addItem() {
    if (block.items.length >= 6) {
      return;
    }
    onChange({
      ...block,
      items: [
        ...block.items,
        { label: `Tab ${block.items.length + 1}`, text: "Content for this tab." },
      ],
    });
  }

  function removeItem(index: number) {
    if (block.items.length <= 2) {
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
      <div className="flex items-center justify-between">
        <span className="text-small font-medium text-ink">Tabs (2 to 6)</span>
        <span className="text-caption text-ink-muted">{block.items.length} / 6</span>
      </div>

      {block.items.map((item, index) => (
        <div
          key={`${block.id}-form-${index}`}
          className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-muted">Tab {index + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move tab ${index + 1} up`}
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
                aria-label={`Move tab ${index + 1} down`}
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
                aria-label={`Remove tab ${index + 1}`}
                disabled={block.items.length <= 2}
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
            aria-label={`Tab ${index + 1} label`}
            maxLength={80}
            value={item.label}
            onChange={(event) => {
              updateItem(index, { label: event.target.value });
            }}
            className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />

          <textarea
            aria-label={`Tab ${index + 1} text`}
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
        disabled={block.items.length >= 6}
        onClick={addItem}
        className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Add tab</span>
      </button>
      <p className="text-caption text-ink-muted">Add up to 6 tabs (minimum 2).</p>
    </div>
  );
}

export const tabsBlockDefinition: BlockDefinition<"tabs", TabsBlock> = {
  type: "tabs",
  label: "Tabs",
  description: "Tabbed sections (2–6 tabs) with full keyboard support.",
  category: "Interactive",
  schema: tabsBlockSchema,
  createDefault: createDefaultTabsBlock,
  Render: TabsBlockRender,
  EditorForm: TabsBlockEditorForm,
};
