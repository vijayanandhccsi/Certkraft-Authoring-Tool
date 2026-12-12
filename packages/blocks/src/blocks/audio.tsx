import { useState } from "react";
import { ChevronDown, ChevronRight, Volume2 } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const audioBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("audio"),
  mediaId: z.string().uuid("mediaId is required"),
  title: z.string().trim().max(160, "title must be 160 characters or less").optional(),
  transcript: z.string().trim().optional(),
  role: z.enum(["narration", "background", "effect"]).default("narration"),
});

export type AudioBlock = z.infer<typeof audioBlockSchema>;

export function createDefaultAudioBlock(): AudioBlock {
  return {
    id: createBlockUuid(),
    type: "audio",
    mediaId: createBlockUuid(),
    title: "Audio clip",
    role: "narration",
  };
}

const ROLE_LABELS: Record<AudioBlock["role"], string> = {
  narration: "Narration",
  background: "Background",
  effect: "Sound effect",
};

export function AudioBlockRender({ block }: BlockRenderProps<AudioBlock>) {
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);

  return (
    <div className="rounded-card border border-border bg-bg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2
            size={16}
            strokeWidth={1.75}
            className="text-primary shrink-0"
            aria-hidden="true"
          />
          <span className="text-small font-semibold text-ink truncate">
            {block.title && block.title.trim().length > 0 ? block.title : "Audio"}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-pill bg-primary-tint text-primary text-caption font-medium shrink-0">
          {ROLE_LABELS[block.role]}
        </span>
      </div>

      <audio
        controls
        preload="metadata"
        src={`/media/${encodeURIComponent(block.mediaId)}/file`}
        className="w-full"
      />

      {block.transcript && block.transcript.trim().length > 0 ? (
        <div className="border-t border-border pt-2">
          <button
            type="button"
            aria-expanded={isTranscriptOpen}
            onClick={() => {
              setIsTranscriptOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 text-small font-medium text-ink hover:text-primary cursor-pointer"
          >
            {isTranscriptOpen ? (
              <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>Transcript</span>
          </button>
          {isTranscriptOpen ? (
            <p className="mt-2 text-small text-ink whitespace-pre-wrap">{block.transcript}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function AudioBlockEditorForm({
  block,
  onChange,
  onPickMedia,
}: BlockEditorFormProps<AudioBlock>) {
  return (
    <div className="flex flex-col gap-4">
      {onPickMedia ? (
        <button
          type="button"
          onClick={() => {
            onPickMedia({
              kind: "audio",
              onPicked: (media) => {
                onChange({ ...block, mediaId: media.id });
              },
            });
          }}
          className="h-control px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Replace audio</span>
        </button>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`audio-title-${block.id}`} className="text-small font-medium text-ink">
          Title (optional)
        </label>
        <input
          id={`audio-title-${block.id}`}
          type="text"
          maxLength={160}
          value={block.title ?? ""}
          placeholder="Optional title"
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
        <label htmlFor={`audio-role-${block.id}`} className="text-small font-medium text-ink">
          Audio role
        </label>
        <select
          id={`audio-role-${block.id}`}
          value={block.role}
          onChange={(event) => {
            const role = event.target.value as AudioBlock["role"];
            onChange({ ...block, role });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="narration">Narration</option>
          <option value="background">Background</option>
          <option value="effect">Sound effect</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`audio-transcript-${block.id}`} className="text-small font-medium text-ink">
          Transcript (optional)
        </label>
        <textarea
          id={`audio-transcript-${block.id}`}
          rows={4}
          value={block.transcript ?? ""}
          placeholder="Optional transcript shown in an expandable section"
          onChange={(event) => {
            const next = event.target.value;
            onChange({
              ...block,
              transcript: next.trim().length > 0 ? next : undefined,
            });
          }}
          className="w-full rounded-control border border-border bg-surface p-3 text-small text-ink resize-y"
        />
      </div>
    </div>
  );
}

export const audioBlockDefinition: BlockDefinition<"audio", AudioBlock> = {
  type: "audio",
  label: "Audio",
  description: "Audio player with role tag and expandable transcript.",
  category: "Media",
  schema: audioBlockSchema,
  createDefault: createDefaultAudioBlock,
  Render: AudioBlockRender,
  EditorForm: AudioBlockEditorForm,
};
