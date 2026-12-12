import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const timelineStepSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "label is required")
    .max(60, "label must be 60 characters or less"),
  title: z
    .string()
    .trim()
    .min(1, "title is required")
    .max(120, "title must be 120 characters or less"),
  text: z.string().trim().min(1, "text is required"),
});

export const timelineBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("timeline"),
  orientation: z.enum(["vertical", "horizontal"]).default("vertical"),
  steps: z.array(timelineStepSchema).min(1, "timeline requires at least 1 step"),
});

export type TimelineBlock = z.infer<typeof timelineBlockSchema>;

export function createDefaultTimelineBlock(): TimelineBlock {
  return {
    id: createBlockUuid(),
    type: "timeline",
    orientation: "vertical",
    steps: [
      { label: "Step 1", title: "Identify", text: "Detect the anomalous activity in logs." },
      { label: "Step 2", title: "Contain", text: "Isolate affected hosts to limit impact." },
    ],
  };
}

export function TimelineBlockRender({ block }: BlockRenderProps<TimelineBlock>) {
  if (block.orientation === "horizontal") {
    return (
      <div className="@container">
        <div className="overflow-x-auto pb-2">
          <ol className="flex items-stretch gap-4 min-w-max">
            {block.steps.map((step, index) => (
              <li
                key={`${block.id}-hstep-${index}`}
                className="w-56 @sm:w-60 shrink-0 rounded-card border border-border bg-surface p-4 flex flex-col gap-2"
              >
                <div className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-pill bg-primary text-sidebar-ink text-caption font-semibold inline-flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <span className="text-caption font-semibold text-primary uppercase">
                    {step.label}
                  </span>
                </div>
                <h4 className="text-small font-semibold text-ink">{step.title}</h4>
                <p className="text-small text-ink-muted whitespace-pre-wrap">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <div className="@container">
      <ol className="flex flex-col gap-4 border-l-2 border-border pl-4 ml-2 @sm:pl-5 @sm:ml-3">
        {block.steps.map((step, index) => (
          <li
            key={`${block.id}-vstep-${index}`}
            className="relative rounded-card border border-border bg-surface p-3 @sm:p-4 flex flex-col gap-1.5"
          >
            <span
              aria-hidden="true"
              className="absolute -left-7 @sm:-left-8 top-4 h-6 w-6 rounded-pill bg-primary text-sidebar-ink text-caption font-semibold inline-flex items-center justify-center"
            >
              {index + 1}
            </span>
            <span className="text-caption font-semibold text-primary uppercase">{step.label}</span>
            <h4 className="text-small font-semibold text-ink">{step.title}</h4>
            <p className="text-small text-ink-muted whitespace-pre-wrap">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TimelineBlockEditorForm({ block, onChange }: BlockEditorFormProps<TimelineBlock>) {
  function updateStep(index: number, patch: { label?: string; title?: string; text?: string }) {
    const next = block.steps.map((step, idx) => (idx === index ? { ...step, ...patch } : step));
    onChange({ ...block, steps: next });
  }

  function addStep() {
    onChange({
      ...block,
      steps: [
        ...block.steps,
        {
          label: `Step ${block.steps.length + 1}`,
          title: "Next milestone",
          text: "Describe what happens in this step.",
        },
      ],
    });
  }

  function removeStep(index: number) {
    if (block.steps.length <= 1) {
      return;
    }
    onChange({ ...block, steps: block.steps.filter((_, idx) => idx !== index) });
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= block.steps.length) {
      return;
    }
    const next = [...block.steps];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    onChange({ ...block, steps: next });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`timeline-orient-${block.id}`} className="text-small font-medium text-ink">
          Orientation
        </label>
        <select
          id={`timeline-orient-${block.id}`}
          value={block.orientation}
          onChange={(event) => {
            const orientation = event.target.value as TimelineBlock["orientation"];
            onChange({ ...block, orientation });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="vertical">Vertical</option>
          <option value="horizontal">Horizontal</option>
        </select>
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-small font-medium text-ink">Steps</span>
        {block.steps.map((step, index) => (
          <div
            key={`${block.id}-stepform-${index}`}
            className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption font-semibold text-ink-muted">Step {index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Move step ${index + 1} up`}
                  disabled={index === 0}
                  onClick={() => {
                    moveStep(index, -1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move step ${index + 1} down`}
                  disabled={index === block.steps.length - 1}
                  onClick={() => {
                    moveStep(index, 1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove step ${index + 1}`}
                  disabled={block.steps.length <= 1}
                  onClick={() => {
                    removeStep(index);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <input
              type="text"
              aria-label={`Step ${index + 1} label`}
              maxLength={60}
              value={step.label}
              onChange={(event) => {
                updateStep(index, { label: event.target.value });
              }}
              className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
            />
            <input
              type="text"
              aria-label={`Step ${index + 1} title`}
              maxLength={120}
              value={step.title}
              onChange={(event) => {
                updateStep(index, { title: event.target.value });
              }}
              className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
            />
            <textarea
              aria-label={`Step ${index + 1} text`}
              rows={2}
              value={step.text}
              onChange={(event) => {
                updateStep(index, { text: event.target.value });
              }}
              className="w-full rounded-control border border-border bg-surface p-2 text-small text-ink resize-y"
            />
          </div>
        ))}

        <button
          type="button"
          onClick={addStep}
          className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Add step</span>
        </button>
      </div>
    </div>
  );
}

export const timelineBlockDefinition: BlockDefinition<"timeline", TimelineBlock> = {
  type: "timeline",
  label: "Timeline",
  description: "Vertical or horizontally scrollable step-by-step sequence.",
  category: "Interactive",
  schema: timelineBlockSchema,
  createDefault: createDefaultTimelineBlock,
  Render: TimelineBlockRender,
  EditorForm: TimelineBlockEditorForm,
};
