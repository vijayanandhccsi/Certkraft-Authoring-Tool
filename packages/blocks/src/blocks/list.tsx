import { ArrowDown, ArrowUp, CheckSquare, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const listBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("list"),
  style: z.enum(["bulleted", "numbered", "checklist"]),
  items: z
    .array(z.string().trim().min(1, "item cannot be empty"))
    .min(1, "items must have at least one item"),
});

export type ListBlock = z.infer<typeof listBlockSchema>;

export function createDefaultListBlock(): ListBlock {
  return {
    id: createBlockUuid(),
    type: "list",
    style: "bulleted",
    items: ["First key point", "Second key point"],
  };
}

export function ListBlockRender({ block }: BlockRenderProps<ListBlock>) {
  if (block.style === "numbered") {
    return (
      <ol className="list-decimal pl-5 flex flex-col gap-1.5 text-body text-ink">
        {block.items.map((item, index) => (
          <li key={`${block.id}-item-${index}`}>{item}</li>
        ))}
      </ol>
    );
  }

  if (block.style === "checklist") {
    return (
      <ul className="flex flex-col gap-2 text-body text-ink">
        {block.items.map((item, index) => (
          <li key={`${block.id}-item-${index}`} className="flex items-start gap-2">
            <CheckSquare
              size={16}
              strokeWidth={1.75}
              className="text-primary mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="list-disc pl-5 flex flex-col gap-1.5 text-body text-ink">
      {block.items.map((item, index) => (
        <li key={`${block.id}-item-${index}`}>{item}</li>
      ))}
    </ul>
  );
}

export function ListBlockEditorForm({ block, onChange }: BlockEditorFormProps<ListBlock>) {
  function updateItem(index: number, value: string) {
    const next = block.items.map((item, idx) => (idx === index ? value : item));
    onChange({ ...block, items: next });
  }

  function addItem() {
    onChange({ ...block, items: [...block.items, `Item ${block.items.length + 1}`] });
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
    const currentVal = next[index];
    const swapVal = next[target];
    if (currentVal === undefined || swapVal === undefined) {
      return;
    }
    next[index] = swapVal;
    next[target] = currentVal;
    onChange({ ...block, items: next });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`list-style-${block.id}`} className="text-small font-medium text-ink">
          List style
        </label>
        <select
          id={`list-style-${block.id}`}
          value={block.style}
          onChange={(event) => {
            const value = event.target.value as ListBlock["style"];
            onChange({ ...block, style: value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="bulleted">Bulleted</option>
          <option value="numbered">Numbered</option>
          <option value="checklist">Checklist</option>
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-small font-medium text-ink">Items</span>
        {block.items.map((item, index) => (
          <div key={`${block.id}-edit-${index}`} className="flex items-center gap-1">
            <input
              type="text"
              aria-label={`List item ${index + 1}`}
              value={item}
              onChange={(event) => {
                updateItem(index, event.target.value);
              }}
              className="flex-1 min-w-0 h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
            />
            <button
              type="button"
              aria-label={`Move item ${index + 1} up`}
              disabled={index === 0}
              onClick={() => {
                moveItem(index, -1);
              }}
              className="h-control-sm w-control-sm rounded-control border border-border text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Move item ${index + 1} down`}
              disabled={index === block.items.length - 1}
              onClick={() => {
                moveItem(index, 1);
              }}
              className="h-control-sm w-control-sm rounded-control border border-border text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Remove item ${index + 1}`}
              disabled={block.items.length <= 1}
              onClick={() => {
                removeItem(index);
              }}
              className="h-control-sm w-control-sm rounded-control border border-border text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={addItem}
          className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Add item</span>
        </button>
      </div>
    </div>
  );
}

export const listBlockDefinition: BlockDefinition<"list", ListBlock> = {
  type: "list",
  label: "List",
  description: "Bulleted, numbered, or checklist items.",
  category: "Text",
  schema: listBlockSchema,
  createDefault: createDefaultListBlock,
  Render: ListBlockRender,
  EditorForm: ListBlockEditorForm,
};
