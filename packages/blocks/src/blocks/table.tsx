import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { renderInlineFormattedText } from "../inline-format.js";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const tableBlockSchema = z
  .object({
    id: z.string().uuid(),
    type: z.literal("table"),
    caption: z
      .string()
      .trim()
      .min(1, "caption is required")
      .max(160, "caption must be 160 characters or less"),
    header: z
      .array(z.string().trim().min(1, "column header cannot be empty"))
      .min(1, "table needs at least 1 column"),
    rows: z.array(z.array(z.string())).min(1, "table needs at least 1 row"),
  })
  .superRefine((data, ctx) => {
    data.rows.forEach((row, idx) => {
      if (row.length !== data.header.length) {
        ctx.addIssue({
          code: "custom",
          path: ["rows", idx],
          message: `row ${idx + 1} must have ${data.header.length} cells`,
        });
      }
    });
  });

export type TableBlock = z.infer<typeof tableBlockSchema>;

export function createDefaultTableBlock(): TableBlock {
  return {
    id: createBlockUuid(),
    type: "table",
    caption: "Common network ports",
    header: ["Port", "Protocol", "Use"],
    rows: [
      ["`443`", "**HTTPS**", "Encrypted web traffic"],
      ["`22`", "**SSH**", "Secure remote shell"],
    ],
  };
}

export function TableBlockRender({ block }: BlockRenderProps<TableBlock>) {
  return (
    <div className="@container">
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full text-left border-collapse text-caption @sm:text-small">
          <caption className="px-3 py-2 @sm:px-4 text-left text-small font-semibold text-ink border-b border-border bg-bg">
            {block.caption}
          </caption>
          <thead className="bg-bg border-b border-border">
            <tr>
              {block.header.map((col, colIndex) => (
                <th
                  key={`${block.id}-h-${colIndex}`}
                  scope="col"
                  className="px-3 py-2 @sm:px-4 @sm:py-2.5 font-semibold text-ink whitespace-nowrap"
                >
                  {renderInlineFormattedText(col, `th-${block.id}-${colIndex}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {block.rows.map((row, rowIndex) => (
              <tr key={`${block.id}-r-${rowIndex}`} className="hover:bg-bg">
                {row.map((cell, colIndex) => (
                  <td
                    key={`${block.id}-c-${rowIndex}-${colIndex}`}
                    className="px-3 py-2 @sm:px-4 @sm:py-2.5 text-ink align-top"
                  >
                    {renderInlineFormattedText(cell, `td-${block.id}-${rowIndex}-${colIndex}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TableBlockEditorForm({ block, onChange }: BlockEditorFormProps<TableBlock>) {
  function updateHeader(colIdx: number, value: string) {
    const nextHeader = block.header.map((item, idx) => (idx === colIdx ? value : item));
    onChange({ ...block, header: nextHeader });
  }

  function addColumn() {
    const colNum = block.header.length + 1;
    onChange({
      ...block,
      header: [...block.header, `Column ${colNum}`],
      rows: block.rows.map((row) => [...row, ""]),
    });
  }

  function removeColumn(colIdx: number) {
    if (block.header.length <= 1) {
      return;
    }
    onChange({
      ...block,
      header: block.header.filter((_, idx) => idx !== colIdx),
      rows: block.rows.map((row) => row.filter((_, idx) => idx !== colIdx)),
    });
  }

  function updateCell(rowIdx: number, colIdx: number, value: string) {
    const nextRows = block.rows.map((row, r) =>
      r === rowIdx ? row.map((cell, c) => (c === colIdx ? value : cell)) : row,
    );
    onChange({ ...block, rows: nextRows });
  }

  function addRow() {
    onChange({
      ...block,
      rows: [...block.rows, block.header.map(() => "")],
    });
  }

  function removeRow(rowIdx: number) {
    if (block.rows.length <= 1) {
      return;
    }
    onChange({ ...block, rows: block.rows.filter((_, idx) => idx !== rowIdx) });
  }

  function moveRow(rowIdx: number, direction: -1 | 1) {
    const target = rowIdx + direction;
    if (target < 0 || target >= block.rows.length) {
      return;
    }
    const next = [...block.rows];
    const current = next[rowIdx];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[rowIdx] = swap;
    next[target] = current;
    onChange({ ...block, rows: next });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`table-caption-${block.id}`} className="text-small font-medium text-ink">
          Table caption
        </label>
        <input
          id={`table-caption-${block.id}`}
          type="text"
          maxLength={160}
          value={block.caption}
          onChange={(event) => {
            onChange({ ...block, caption: event.target.value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-small font-medium text-ink">Columns</span>
          <button
            type="button"
            onClick={addColumn}
            className="h-7 px-2 rounded-control border border-border bg-surface hover:bg-bg text-caption font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>Add column</span>
          </button>
        </div>
        {block.header.map((col, colIdx) => (
          <div key={`${block.id}-col-${colIdx}`} className="flex items-center gap-1">
            <input
              type="text"
              aria-label={`Column ${colIdx + 1} header`}
              value={col}
              onChange={(event) => {
                updateHeader(colIdx, event.target.value);
              }}
              className="flex-1 min-w-0 h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
            />
            <button
              type="button"
              aria-label={`Remove column ${colIdx + 1}`}
              disabled={block.header.length <= 1}
              onClick={() => {
                removeColumn(colIdx);
              }}
              className="h-control-sm w-control-sm rounded-control border border-border text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-small font-medium text-ink">
          Rows (supports **bold**, *italic*, `code`)
        </span>
        {block.rows.map((row, rowIdx) => (
          <div
            key={`${block.id}-rowform-${rowIdx}`}
            className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-caption font-semibold text-ink-muted">Row {rowIdx + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Move row ${rowIdx + 1} up`}
                  disabled={rowIdx === 0}
                  onClick={() => {
                    moveRow(rowIdx, -1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move row ${rowIdx + 1} down`}
                  disabled={rowIdx === block.rows.length - 1}
                  onClick={() => {
                    moveRow(rowIdx, 1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove row ${rowIdx + 1}`}
                  disabled={block.rows.length <= 1}
                  onClick={() => {
                    removeRow(rowIdx);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            {row.map((cell, colIdx) => (
              <input
                key={`${block.id}-cell-${rowIdx}-${colIdx}`}
                type="text"
                aria-label={`Row ${rowIdx + 1} ${block.header[colIdx] ?? `Column ${colIdx + 1}`}`}
                value={cell}
                onChange={(event) => {
                  updateCell(rowIdx, colIdx, event.target.value);
                }}
                className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
              />
            ))}
          </div>
        ))}

        <button
          type="button"
          onClick={addRow}
          className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Add row</span>
        </button>
      </div>
    </div>
  );
}

export const tableBlockDefinition: BlockDefinition<"table", TableBlock> = {
  type: "table",
  label: "Table",
  description: "Scrollable data table with caption and inline cell formatting.",
  category: "Interactive",
  schema: tableBlockSchema,
  createDefault: createDefaultTableBlock,
  Render: TableBlockRender,
  EditorForm: TableBlockEditorForm,
};
