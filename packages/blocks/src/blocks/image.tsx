import { Image as ImageIcon } from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const imageBlockSchema = z
  .object({
    id: z.string().uuid(),
    type: z.literal("image"),
    mediaId: z.string().uuid("mediaId is required"),
    alt: z.string().trim().max(500, "alt must be 500 characters or less").optional(),
    decorative: z.boolean().default(false),
    caption: z.string().trim().max(240, "caption must be 240 characters or less").optional(),
    size: z.enum(["inline", "wide", "full"]).default("inline"),
  })
  .superRefine((data, ctx) => {
    if (!data.decorative && (!data.alt || data.alt.trim().length === 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["alt"],
        message: "alt text is required unless marked decorative",
      });
    }
  });

export type ImageBlock = z.infer<typeof imageBlockSchema>;

export function createDefaultImageBlock(): ImageBlock {
  return {
    id: createBlockUuid(),
    type: "image",
    mediaId: createBlockUuid(),
    alt: "Descriptive image text",
    decorative: false,
    size: "inline",
  };
}

const SIZE_CONTAINER_CLASS: Record<ImageBlock["size"], string> = {
  inline: "max-w-lg mx-auto",
  wide: "w-full",
  full: "w-full",
};

export function ImageBlockRender({ block }: BlockRenderProps<ImageBlock>) {
  const altValue = block.decorative ? "" : (block.alt ?? "");

  return (
    <figure className={`flex flex-col gap-2 ${SIZE_CONTAINER_CLASS[block.size]}`}>
      <img
        src={`/media/${encodeURIComponent(block.mediaId)}/file`}
        alt={altValue}
        loading="lazy"
        className="w-full rounded-card border border-border bg-bg object-contain max-h-96"
      />
      {block.caption && block.caption.trim().length > 0 ? (
        <figcaption className="text-small text-ink-muted">{block.caption}</figcaption>
      ) : null}
      <p className="text-caption text-ink-muted">
        {block.decorative ? "Decorative image" : `Alt: ${block.alt ?? ""}`}
      </p>
    </figure>
  );
}

export function ImageBlockEditorForm({
  block,
  onChange,
  onPickMedia,
}: BlockEditorFormProps<ImageBlock>) {
  const needsAlt = !block.decorative && (!block.alt || block.alt.trim().length === 0);

  return (
    <div className="flex flex-col gap-4">
      {onPickMedia ? (
        <button
          type="button"
          onClick={() => {
            onPickMedia({
              kind: "image",
              onPicked: (media) => {
                onChange({
                  ...block,
                  mediaId: media.id,
                  alt:
                    block.alt && block.alt.trim().length > 0
                      ? block.alt
                      : (media.altText ?? block.alt),
                });
              },
            });
          }}
          className="h-control px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ImageIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Replace image</span>
        </button>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`image-alt-${block.id}`} className="text-small font-medium text-ink">
          Alt text
        </label>
        <input
          id={`image-alt-${block.id}`}
          type="text"
          maxLength={500}
          disabled={block.decorative}
          value={block.alt ?? ""}
          placeholder="Describe what learners need to know from this image"
          aria-describedby={needsAlt ? `image-alt-error-${block.id}` : undefined}
          onChange={(event) => {
            const next = event.target.value;
            onChange({
              ...block,
              alt: next.length > 0 ? next : undefined,
            });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink disabled:opacity-60"
        />
        {needsAlt ? (
          <p id={`image-alt-error-${block.id}`} role="alert" className="text-caption text-danger">
            Alt text is required unless the image is decorative.
          </p>
        ) : null}
      </div>

      <label
        htmlFor={`image-decorative-${block.id}`}
        className="flex items-center gap-2 text-small text-ink cursor-pointer"
      >
        <input
          id={`image-decorative-${block.id}`}
          type="checkbox"
          checked={block.decorative}
          onChange={(event) => {
            onChange({ ...block, decorative: event.target.checked });
          }}
          className="h-4 w-4 rounded-control border border-border"
        />
        <span>Decorative image (no alt text needed)</span>
      </label>

      <div className="flex flex-col gap-1">
        <label htmlFor={`image-caption-${block.id}`} className="text-small font-medium text-ink">
          Caption (optional)
        </label>
        <input
          id={`image-caption-${block.id}`}
          type="text"
          maxLength={240}
          value={block.caption ?? ""}
          placeholder="Optional caption under the image"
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

      <div className="flex flex-col gap-1">
        <label htmlFor={`image-size-${block.id}`} className="text-small font-medium text-ink">
          Display size
        </label>
        <select
          id={`image-size-${block.id}`}
          value={block.size}
          onChange={(event) => {
            const size = event.target.value as ImageBlock["size"];
            onChange({ ...block, size });
          }}
          className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
        >
          <option value="inline">Inline</option>
          <option value="wide">Wide</option>
          <option value="full">Full width</option>
        </select>
      </div>
    </div>
  );
}

export const imageBlockDefinition: BlockDefinition<"image", ImageBlock> = {
  type: "image",
  label: "Image",
  description: "Responsive image from your media library with alt text and caption.",
  category: "Media",
  schema: imageBlockSchema,
  createDefault: createDefaultImageBlock,
  Render: ImageBlockRender,
  EditorForm: ImageBlockEditorForm,
};
