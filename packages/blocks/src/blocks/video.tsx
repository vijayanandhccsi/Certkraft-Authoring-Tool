import { Captions, Image as ImageIcon, Video as VideoIcon, X } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const videoBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("video"),
  mediaId: z.string().uuid("mediaId is required"),
  caption: z.string().trim().max(240, "caption must be 240 characters or less").optional(),
  posterMediaId: z.string().uuid("posterMediaId must be a valid media ID").optional(),
  captionsMediaId: z.string().uuid("captionsMediaId must be a valid media ID").optional(),
});

export type VideoBlock = z.infer<typeof videoBlockSchema>;

export function createDefaultVideoBlock(): VideoBlock {
  return {
    id: createBlockUuid(),
    type: "video",
    mediaId: createBlockUuid(),
  };
}

export function VideoBlockRender({ block }: BlockRenderProps<VideoBlock>) {
  return (
    <figure className="flex flex-col gap-2">
      <video
        controls
        preload="metadata"
        playsInline
        poster={
          block.posterMediaId ? `/media/${encodeURIComponent(block.posterMediaId)}/file` : undefined
        }
        className="w-full rounded-card border border-border bg-ink"
      >
        <source src={`/media/${encodeURIComponent(block.mediaId)}/file`} />
        {block.captionsMediaId ? (
          <track
            kind="captions"
            src={`/media/${encodeURIComponent(block.captionsMediaId)}/file`}
            label="Captions"
            default
          />
        ) : null}
      </video>
      {block.caption && block.caption.trim().length > 0 ? (
        <figcaption className="text-small text-ink-muted">{block.caption}</figcaption>
      ) : null}
    </figure>
  );
}

export function VideoBlockEditorForm({
  block,
  onChange,
  onPickMedia,
}: BlockEditorFormProps<VideoBlock>) {
  return (
    <div className="flex flex-col gap-4">
      {onPickMedia ? (
        <button
          type="button"
          onClick={() => {
            onPickMedia({
              kind: "video",
              onPicked: (media) => {
                onChange({ ...block, mediaId: media.id });
              },
            });
          }}
          className="h-control px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <VideoIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Replace video</span>
        </button>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`video-caption-${block.id}`} className="text-small font-medium text-ink">
          Caption (optional)
        </label>
        <input
          id={`video-caption-${block.id}`}
          type="text"
          maxLength={240}
          value={block.caption ?? ""}
          placeholder="Optional video caption"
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

      {onPickMedia ? (
        <div className="flex flex-col gap-2">
          <span className="text-small font-medium text-ink">Poster image (optional)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onPickMedia({
                  kind: "image",
                  onPicked: (media) => {
                    onChange({ ...block, posterMediaId: media.id });
                  },
                });
              }}
              className="flex-1 h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ImageIcon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{block.posterMediaId ? "Change poster" : "Choose poster"}</span>
            </button>
            {block.posterMediaId ? (
              <button
                type="button"
                aria-label="Clear poster image"
                onClick={() => {
                  onChange({ ...block, posterMediaId: undefined });
                }}
                className="h-control-sm w-control-sm rounded-control border border-border text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {onPickMedia ? (
        <div className="flex flex-col gap-2">
          <span className="text-small font-medium text-ink">Captions (.vtt, optional)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onPickMedia({
                  kind: "captions",
                  onPicked: (media) => {
                    onChange({ ...block, captionsMediaId: media.id });
                  },
                });
              }}
              className="flex-1 h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Captions size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{block.captionsMediaId ? "Change captions" : "Choose captions (.vtt)"}</span>
            </button>
            {block.captionsMediaId ? (
              <button
                type="button"
                aria-label="Clear captions"
                onClick={() => {
                  onChange({ ...block, captionsMediaId: undefined });
                }}
                className="h-control-sm w-control-sm rounded-control border border-border text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export const videoBlockDefinition: BlockDefinition<"video", VideoBlock> = {
  type: "video",
  label: "Video",
  description: "Video player with optional poster image and WebVTT captions.",
  category: "Media",
  schema: videoBlockSchema,
  createDefault: createDefaultVideoBlock,
  Render: VideoBlockRender,
  EditorForm: VideoBlockEditorForm,
};
