import { AlertTriangle, Award, Info, Lightbulb } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const calloutBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("callout"),
  variant: z.enum(["info", "tip", "warning", "exam-tip"]),
  title: z.string().trim().max(120, "title must be 120 characters or less").optional(),
  text: z.string().trim().min(1, "text is required"),
});

export type CalloutBlock = z.infer<typeof calloutBlockSchema>;

export function createDefaultCalloutBlock(): CalloutBlock {
  return {
    id: createBlockUuid(),
    type: "callout",
    variant: "info",
    title: "Note",
    text: "Highlight important context or takeaways for learners.",
  };
}

const VARIANT_CONFIG: Record<
  CalloutBlock["variant"],
  {
    containerClass: string;
    iconClass: string;
    label: string;
  }
> = {
  info: {
    containerClass: "bg-info-tint border-info",
    iconClass: "text-info",
    label: "Info",
  },
  tip: {
    containerClass: "bg-success-tint border-success",
    iconClass: "text-success",
    label: "Tip",
  },
  warning: {
    containerClass: "bg-warning-tint border-warning",
    iconClass: "text-warning",
    label: "Warning",
  },
  "exam-tip": {
    containerClass: "bg-primary-tint border-primary",
    iconClass: "text-primary",
    label: "Exam tip",
  },
};

function CalloutIcon({
  variant,
  className,
}: {
  variant: CalloutBlock["variant"];
  className: string;
}) {
  if (variant === "tip") {
    return <Lightbulb size={18} strokeWidth={1.75} className={className} aria-hidden="true" />;
  }
  if (variant === "warning") {
    return <AlertTriangle size={18} strokeWidth={1.75} className={className} aria-hidden="true" />;
  }
  if (variant === "exam-tip") {
    return <Award size={18} strokeWidth={1.75} className={className} aria-hidden="true" />;
  }
  return <Info size={18} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function CalloutBlockRender({ block }: BlockRenderProps<CalloutBlock>) {
  const cfg = VARIANT_CONFIG[block.variant];

  return (
    <div className={`rounded-card border-l-4 p-4 flex items-start gap-3 ${cfg.containerClass}`}>
      <div className="mt-0.5 shrink-0">
        <CalloutIcon variant={block.variant} className={cfg.iconClass} />
      </div>
      <div className="min-w-0 flex flex-col gap-1">
        {block.title && block.title.trim().length > 0 ? (
          <p className="text-small font-semibold text-ink">{block.title}</p>
        ) : (
          <p className="text-small font-semibold text-ink">{cfg.label}</p>
        )}
        <p className="text-body text-ink whitespace-pre-wrap">{block.text}</p>
      </div>
    </div>
  );
}

export function CalloutBlockEditorForm({ block, onChange }: BlockEditorFormProps<CalloutBlock>) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`callout-variant-${block.id}`} className="text-small font-medium text-ink">
          Callout style
        </label>
        <select
          id={`callout-variant-${block.id}`}
          value={block.variant}
          onChange={(event) => {
            const value = event.target.value as CalloutBlock["variant"];
            onChange({ ...block, variant: value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="info">Info</option>
          <option value="tip">Tip</option>
          <option value="warning">Warning</option>
          <option value="exam-tip">Exam tip</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`callout-title-${block.id}`} className="text-small font-medium text-ink">
          Title (optional)
        </label>
        <input
          id={`callout-title-${block.id}`}
          type="text"
          maxLength={120}
          value={block.title ?? ""}
          placeholder="Optional heading"
          onChange={(event) => {
            const next = event.target.value;
            onChange({
              ...block,
              title: next.trim().length > 0 ? next : undefined,
            });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`callout-text-${block.id}`} className="text-small font-medium text-ink">
          Callout text
        </label>
        <textarea
          id={`callout-text-${block.id}`}
          rows={4}
          value={block.text}
          onChange={(event) => {
            onChange({ ...block, text: event.target.value });
          }}
          className="w-full rounded-control border border-border bg-surface p-3 text-body text-ink resize-y"
        />
      </div>
    </div>
  );
}

export const calloutBlockDefinition: BlockDefinition<"callout", CalloutBlock> = {
  type: "callout",
  label: "Callout",
  description: "Highlighted box for info, tips, warnings, or exam notes.",
  category: "Callouts",
  schema: calloutBlockSchema,
  createDefault: createDefaultCalloutBlock,
  Render: CalloutBlockRender,
  EditorForm: CalloutBlockEditorForm,
};
