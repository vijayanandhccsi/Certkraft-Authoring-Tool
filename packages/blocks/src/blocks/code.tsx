import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const codeBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("code"),
  language: z
    .string()
    .trim()
    .min(1, "language is required")
    .max(40, "language must be 40 characters or less"),
  code: z.string().refine((val) => val.trim().length > 0, "code is required"),
  caption: z.string().trim().max(200, "caption must be 200 characters or less").optional(),
});

export type CodeBlock = z.infer<typeof codeBlockSchema>;

export function createDefaultCodeBlock(): CodeBlock {
  return {
    id: createBlockUuid(),
    type: "code",
    language: "bash",
    code: "ip route show default\nping -c 3 192.0.2.1",
  };
}

export function CodeBlockRender({ block }: BlockRenderProps<CodeBlock>) {
  return (
    <figure className="flex flex-col gap-1.5">
      <div className="rounded-card border border-border bg-bg overflow-hidden">
        <div className="px-3 py-1.5 border-b border-border bg-surface flex items-center justify-between">
          <span className="text-caption font-mono uppercase text-ink-muted">{block.language}</span>
        </div>
        <pre className="p-4 overflow-x-auto text-small font-mono text-ink leading-relaxed">
          <code>{block.code}</code>
        </pre>
      </div>
      {block.caption && block.caption.trim().length > 0 ? (
        <figcaption className="text-caption text-ink-muted">{block.caption}</figcaption>
      ) : null}
    </figure>
  );
}

export function CodeBlockEditorForm({ block, onChange }: BlockEditorFormProps<CodeBlock>) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`code-language-${block.id}`} className="text-small font-medium text-ink">
          Language
        </label>
        <input
          id={`code-language-${block.id}`}
          type="text"
          maxLength={40}
          value={block.language}
          onChange={(event) => {
            onChange({ ...block, language: event.target.value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body font-mono text-ink"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`code-content-${block.id}`} className="text-small font-medium text-ink">
          Code
        </label>
        <textarea
          id={`code-content-${block.id}`}
          rows={6}
          value={block.code}
          onChange={(event) => {
            onChange({ ...block, code: event.target.value });
          }}
          className="w-full rounded-control border border-border bg-surface p-3 text-small font-mono text-ink resize-y"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`code-caption-${block.id}`} className="text-small font-medium text-ink">
          Caption (optional)
        </label>
        <input
          id={`code-caption-${block.id}`}
          type="text"
          maxLength={200}
          value={block.caption ?? ""}
          placeholder="Optional description under the snippet"
          onChange={(event) => {
            const next = event.target.value;
            onChange({
              ...block,
              caption: next.trim().length > 0 ? next : undefined,
            });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>
    </div>
  );
}

export const codeBlockDefinition: BlockDefinition<"code", CodeBlock> = {
  type: "code",
  label: "Code",
  description: "Monospace code or CLI snippet with optional caption.",
  category: "Code",
  schema: codeBlockSchema,
  createDefault: createDefaultCodeBlock,
  Render: CodeBlockRender,
  EditorForm: CodeBlockEditorForm,
};
