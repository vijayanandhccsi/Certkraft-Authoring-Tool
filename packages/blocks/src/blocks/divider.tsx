import { z } from "zod";
import { createBlockUuid, type BlockDefinition } from "../types.js";

export const dividerBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("divider"),
});

export type DividerBlock = z.infer<typeof dividerBlockSchema>;

export function createDefaultDividerBlock(): DividerBlock {
  return {
    id: createBlockUuid(),
    type: "divider",
  };
}

export function DividerBlockRender() {
  return <hr className="border-0 border-t border-border my-2" />;
}

export function DividerBlockEditorForm() {
  return (
    <p className="text-small text-ink-muted">
      Separates sections of your lesson with a horizontal line. No settings are needed.
    </p>
  );
}

export const dividerBlockDefinition: BlockDefinition<"divider", DividerBlock> = {
  type: "divider",
  label: "Divider",
  description: "Horizontal rule to separate sections cleanly.",
  category: "Layout",
  schema: dividerBlockSchema,
  createDefault: createDefaultDividerBlock,
  Render: DividerBlockRender,
  EditorForm: DividerBlockEditorForm,
};
