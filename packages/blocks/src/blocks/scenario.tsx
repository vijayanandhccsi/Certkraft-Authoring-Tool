import { useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Info, Plus, RotateCcw, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const scenarioOptionSchema = z.object({
  text: z.string().trim().min(1, "option text is required"),
  feedback: z.string().trim().min(1, "feedback is required"),
  correct: z.boolean(),
});

export const scenarioBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("scenario"),
  situation: z.string().trim().min(1, "situation is required"),
  question: z.string().trim().min(1, "question is required"),
  options: z.array(scenarioOptionSchema).min(2, "scenario requires at least 2 options"),
});

export type ScenarioBlock = z.infer<typeof scenarioBlockSchema>;

export function createDefaultScenarioBlock(): ScenarioBlock {
  return {
    id: createBlockUuid(),
    type: "scenario",
    situation:
      "You receive an urgent email from an external domain asking you to reset your SSO password via a shortened link.",
    question: "What should you do first?",
    options: [
      {
        text: "Click the link quickly so your account is not locked.",
        feedback:
          "Shortened links from external domains are a common phishing indicator. Avoid clicking unverified links.",
        correct: false,
      },
      {
        text: "Report the message using your organization's phishing button and verify via your bookmarks.",
        feedback:
          "Good judgment. Reporting suspicious messages and navigating directly to trusted bookmarks protects your credentials.",
        correct: true,
      },
    ],
  };
}

export function ScenarioBlockRender({ block }: BlockRenderProps<ScenarioBlock>) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selectedOption = selectedIndex !== null ? block.options[selectedIndex] : undefined;

  return (
    <div className="rounded-card border border-border bg-surface p-5 flex flex-col gap-4">
      <div className="rounded-control bg-bg border border-border p-3.5 flex flex-col gap-1">
        <span className="text-overline font-semibold uppercase tracking-overline text-primary">
          Practice scenario
        </span>
        <p className="text-body text-ink whitespace-pre-wrap">{block.situation}</p>
      </div>

      <p className="text-body font-semibold text-ink">{block.question}</p>

      <div className="flex flex-col gap-2" role="group" aria-label="Scenario choices">
        {block.options.map((option, index) => {
          const isChosen = selectedIndex === index;
          return (
            <button
              key={`${block.id}-opt-${index}`}
              type="button"
              aria-pressed={isChosen}
              onClick={() => {
                setSelectedIndex(index);
              }}
              className={`w-full text-left rounded-control border px-4 py-3 text-body transition-colors cursor-pointer ${
                isChosen
                  ? "border-primary bg-primary-tint font-medium text-ink"
                  : "border-border bg-surface hover:bg-bg text-ink"
              }`}
            >
              {option.text}
            </button>
          );
        })}
      </div>

      {selectedOption ? (
        <div
          role="status"
          className={`rounded-control border-l-4 p-4 flex flex-col gap-3 ${
            selectedOption.correct
              ? "bg-success-tint border-success text-ink"
              : "bg-warning-tint border-warning text-ink"
          }`}
        >
          <div className="flex items-start gap-2">
            {selectedOption.correct ? (
              <CheckCircle2
                size={18}
                strokeWidth={1.75}
                className="text-success mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Info
                size={18}
                strokeWidth={1.75}
                className="text-warning mt-0.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <p className="text-small text-ink whitespace-pre-wrap">{selectedOption.feedback}</p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                setSelectedIndex(null);
              }}
              className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ScenarioBlockEditorForm({ block, onChange }: BlockEditorFormProps<ScenarioBlock>) {
  function updateOption(
    index: number,
    patch: { text?: string; feedback?: string; correct?: boolean },
  ) {
    const next = block.options.map((opt, idx) => (idx === index ? { ...opt, ...patch } : opt));
    onChange({ ...block, options: next });
  }

  function addOption() {
    onChange({
      ...block,
      options: [
        ...block.options,
        {
          text: `Choice ${block.options.length + 1}`,
          feedback: "Explain why this choice works or does not work.",
          correct: false,
        },
      ],
    });
  }

  function removeOption(index: number) {
    if (block.options.length <= 2) {
      return;
    }
    onChange({ ...block, options: block.options.filter((_, idx) => idx !== index) });
  }

  function moveOption(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= block.options.length) {
      return;
    }
    const next = [...block.options];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    onChange({ ...block, options: next });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label
          htmlFor={`scenario-situation-${block.id}`}
          className="text-small font-medium text-ink"
        >
          Situation
        </label>
        <textarea
          id={`scenario-situation-${block.id}`}
          rows={3}
          value={block.situation}
          onChange={(event) => {
            onChange({ ...block, situation: event.target.value });
          }}
          className="w-full rounded-control border border-border bg-surface p-3 text-small text-ink resize-y"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={`scenario-question-${block.id}`}
          className="text-small font-medium text-ink"
        >
          Question
        </label>
        <input
          id={`scenario-question-${block.id}`}
          type="text"
          value={block.question}
          onChange={(event) => {
            onChange({ ...block, question: event.target.value });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        />
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-small font-medium text-ink">Choices (minimum 2)</span>
        {block.options.map((option, index) => (
          <div
            key={`${block.id}-optform-${index}`}
            className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption font-semibold text-ink-muted">Choice {index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Move choice ${index + 1} up`}
                  disabled={index === 0}
                  onClick={() => {
                    moveOption(index, -1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move choice ${index + 1} down`}
                  disabled={index === block.options.length - 1}
                  onClick={() => {
                    moveOption(index, 1);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove choice ${index + 1}`}
                  disabled={block.options.length <= 2}
                  onClick={() => {
                    removeOption(index);
                  }}
                  className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <input
              type="text"
              aria-label={`Choice ${index + 1} text`}
              value={option.text}
              onChange={(event) => {
                updateOption(index, { text: event.target.value });
              }}
              className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
            />

            <textarea
              aria-label={`Choice ${index + 1} feedback`}
              rows={2}
              value={option.feedback}
              onChange={(event) => {
                updateOption(index, { feedback: event.target.value });
              }}
              className="w-full rounded-control border border-border bg-surface p-2 text-small text-ink resize-y"
            />

            <label className="flex items-center gap-2 text-caption text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={option.correct}
                onChange={(event) => {
                  updateOption(index, { correct: event.target.checked });
                }}
                className="h-4 w-4 rounded-control border border-border"
              />
              <span>Recommended / best choice</span>
            </label>
          </div>
        ))}

        <button
          type="button"
          onClick={addOption}
          className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Add choice</span>
        </button>
      </div>
    </div>
  );
}

export const scenarioBlockDefinition: BlockDefinition<"scenario", ScenarioBlock> = {
  type: "scenario",
  label: "Scenario",
  description: "Practice situation with choices and immediate feedback.",
  category: "Interactive",
  schema: scenarioBlockSchema,
  createDefault: createDefaultScenarioBlock,
  Render: ScenarioBlockRender,
  EditorForm: ScenarioBlockEditorForm,
};
