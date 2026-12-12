import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const comparisonColumnSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "title is required")
    .max(120, "title must be 120 characters or less"),
  points: z
    .array(z.string().trim().min(1, "point cannot be empty"))
    .min(1, "each column requires at least 1 point"),
});

export const comparisonBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("comparison"),
  columns: z
    .array(comparisonColumnSchema)
    .min(2, "comparison requires 2 or 3 columns")
    .max(3, "comparison allows at most 3 columns"),
});

export type ComparisonBlock = z.infer<typeof comparisonBlockSchema>;

export function createDefaultComparisonBlock(): ComparisonBlock {
  return {
    id: createBlockUuid(),
    type: "comparison",
    columns: [
      {
        title: "Symmetric encryption",
        points: ["Uses one shared secret key", "Fast for bulk data"],
      },
      {
        title: "Asymmetric encryption",
        points: ["Uses a public/private key pair", "Simplifies key exchange"],
      },
    ],
  };
}

export function ComparisonBlockRender({ block }: BlockRenderProps<ComparisonBlock>) {
  const colsClass = block.columns.length === 3 ? "@md:grid-cols-3" : "@md:grid-cols-2";

  return (
    <div className="@container">
      <div className={`grid grid-cols-1 ${colsClass} gap-4`}>
        {block.columns.map((column, colIndex) => (
          <div
            key={`${block.id}-col-${colIndex}`}
            className="rounded-card border border-border bg-surface p-4 flex flex-col gap-3"
          >
            <h4 className="text-h3 font-semibold text-ink pb-2 border-b border-border">
              {column.title}
            </h4>
            <ul className="flex flex-col gap-2 text-small text-ink">
              {column.points.map((point, pointIndex) => (
                <li
                  key={`${block.id}-col-${colIndex}-pt-${pointIndex}`}
                  className="flex items-start gap-2"
                >
                  <Check
                    size={15}
                    strokeWidth={1.75}
                    className="text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ComparisonBlockEditorForm({
  block,
  onChange,
}: BlockEditorFormProps<ComparisonBlock>) {
  function updateColumnTitle(colIdx: number, title: string) {
    const next = block.columns.map((col, idx) => (idx === colIdx ? { ...col, title } : col));
    onChange({ ...block, columns: next });
  }

  function addColumn() {
    if (block.columns.length >= 3) {
      return;
    }
    onChange({
      ...block,
      columns: [
        ...block.columns,
        { title: `Option ${block.columns.length + 1}`, points: ["Key point"] },
      ],
    });
  }

  function removeColumn(colIdx: number) {
    if (block.columns.length <= 2) {
      return;
    }
    onChange({ ...block, columns: block.columns.filter((_, idx) => idx !== colIdx) });
  }

  function moveColumn(colIdx: number, direction: -1 | 1) {
    const target = colIdx + direction;
    if (target < 0 || target >= block.columns.length) {
      return;
    }
    const next = [...block.columns];
    const current = next[colIdx];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[colIdx] = swap;
    next[target] = current;
    onChange({ ...block, columns: next });
  }

  function updatePoint(colIdx: number, pointIdx: number, value: string) {
    const next = block.columns.map((col, idx) =>
      idx === colIdx
        ? { ...col, points: col.points.map((p, pIdx) => (pIdx === pointIdx ? value : p)) }
        : col,
    );
    onChange({ ...block, columns: next });
  }

  function addPoint(colIdx: number) {
    const next = block.columns.map((col, idx) =>
      idx === colIdx ? { ...col, points: [...col.points, `Point ${col.points.length + 1}`] } : col,
    );
    onChange({ ...block, columns: next });
  }

  function removePoint(colIdx: number, pointIdx: number) {
    const col = block.columns[colIdx];
    if (!col || col.points.length <= 1) {
      return;
    }
    const next = block.columns.map((item, idx) =>
      idx === colIdx
        ? { ...item, points: item.points.filter((_, pIdx) => pIdx !== pointIdx) }
        : item,
    );
    onChange({ ...block, columns: next });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-small font-medium text-ink">Columns (2 or 3)</span>
        <span className="text-caption text-ink-muted">{block.columns.length} / 3</span>
      </div>

      {block.columns.map((column, colIdx) => (
        <div
          key={`${block.id}-colform-${colIdx}`}
          className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-muted">Column {colIdx + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move column ${colIdx + 1} up`}
                disabled={colIdx === 0}
                onClick={() => {
                  moveColumn(colIdx, -1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move column ${colIdx + 1} down`}
                disabled={colIdx === block.columns.length - 1}
                onClick={() => {
                  moveColumn(colIdx, 1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Remove column ${colIdx + 1}`}
                disabled={block.columns.length <= 2}
                onClick={() => {
                  removeColumn(colIdx);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            type="text"
            aria-label={`Column ${colIdx + 1} title`}
            maxLength={120}
            value={column.title}
            onChange={(event) => {
              updateColumnTitle(colIdx, event.target.value);
            }}
            className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small font-medium text-ink"
          />

          <div className="flex flex-col gap-1.5">
            {column.points.map((point, ptIdx) => (
              <div
                key={`${block.id}-ptform-${colIdx}-${ptIdx}`}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  aria-label={`Column ${colIdx + 1} point ${ptIdx + 1}`}
                  value={point}
                  onChange={(event) => {
                    updatePoint(colIdx, ptIdx, event.target.value);
                  }}
                  className="flex-1 min-w-0 h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
                />
                <button
                  type="button"
                  aria-label={`Remove column ${colIdx + 1} point ${ptIdx + 1}`}
                  disabled={column.points.length <= 1}
                  onClick={() => {
                    removePoint(colIdx, ptIdx);
                  }}
                  className="h-control-sm w-control-sm rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                addPoint(colIdx);
              }}
              className="h-7 px-2 rounded-control border border-border bg-surface hover:bg-bg text-caption font-medium text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>Add point</span>
            </button>
          </div>
        </div>
      ))}

      <button
        type="button"
        disabled={block.columns.length >= 3}
        onClick={addColumn}
        className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Add column</span>
      </button>
      <p className="text-caption text-ink-muted">Use 2 or 3 columns.</p>
    </div>
  );
}

export const comparisonBlockDefinition: BlockDefinition<"comparison", ComparisonBlock> = {
  type: "comparison",
  label: "Comparison",
  description: "Side-by-side 2 or 3 columns that stack cleanly on mobile.",
  category: "Interactive",
  schema: comparisonBlockSchema,
  createDefault: createDefaultComparisonBlock,
  Render: ComparisonBlockRender,
  EditorForm: ComparisonBlockEditorForm,
};
