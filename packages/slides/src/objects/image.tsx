import { Image as ImageIcon } from "lucide-react";
import { z } from "zod";
import {
  createSlideUuid,
  slideObjectCommonShape,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type SlideObjectDefinition,
  type SlideObjectEditorFormProps,
  type SlideObjectRenderProps,
} from "../types.js";

export const imageObjectSchema = z.object({
  ...slideObjectCommonShape,
  type: z.literal("image"),
  mediaId: z.string().uuid("mediaId must be a valid media ID"),
  fit: z.enum(["cover", "contain"], {
    error: "fit must be cover or contain",
  }),
  cornerRadius: z
    .number({ error: "cornerRadius must be a number" })
    .finite()
    .min(0, "cornerRadius must be between 0 and 200")
    .max(200, "cornerRadius must be between 0 and 200"),
});

export type ImageSlideObject = z.infer<typeof imageObjectSchema>;

export function createDefaultImageObject(): ImageSlideObject {
  const width = 480;
  const height = 320;
  return {
    id: createSlideUuid(),
    name: "Picture",
    type: "image",
    x: Math.round((STAGE_WIDTH - width) / 2),
    y: Math.round((STAGE_HEIGHT - height) / 2),
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    altText: "",
    mediaId: createSlideUuid(),
    fit: "contain",
    cornerRadius: 8,
  };
}

export function ImageObjectRender({ object }: SlideObjectRenderProps<ImageSlideObject>) {
  return (
    <img
      src={`/media/${encodeURIComponent(object.mediaId)}/file`}
      alt={object.altText || object.name}
      draggable={false}
      style={{
        objectFit: object.fit,
        borderRadius: `${object.cornerRadius}px`,
      }}
      className="w-full h-full block pointer-events-none select-none bg-bg"
    />
  );
}

export function ImageObjectEditorForm({
  object,
  onChange,
  onPickMedia,
}: SlideObjectEditorFormProps<ImageSlideObject>) {
  return (
    <div className="flex flex-col gap-3">
      {onPickMedia ? (
        <button
          type="button"
          onClick={() => {
            onPickMedia({
              kind: "image",
              onPicked: (picked) => {
                onChange({
                  ...object,
                  mediaId: picked.id,
                  altText: picked.altText ?? object.altText,
                });
              },
            });
          }}
          className="h-control px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ImageIcon size={16} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
          <span>Replace image</span>
        </button>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`slide-img-fit-${object.id}`} className="text-small font-medium text-ink">
            Image fit
          </label>
          <select
            id={`slide-img-fit-${object.id}`}
            value={object.fit}
            onChange={(event) => {
              const val = event.target.value;
              if (val === "cover" || val === "contain") {
                onChange({ ...object, fit: val });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          >
            <option value="contain">Contain</option>
            <option value="cover">Cover</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-img-radius-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Corner radius
          </label>
          <input
            id={`slide-img-radius-${object.id}`}
            type="number"
            min={0}
            max={200}
            value={object.cornerRadius}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (Number.isFinite(parsed)) {
                onChange({ ...object, cornerRadius: parsed });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />
        </div>
      </div>
    </div>
  );
}

export const imageObjectDefinition: SlideObjectDefinition<"image", ImageSlideObject> = {
  type: "image",
  label: "Picture",
  schema: imageObjectSchema,
  createDefault: createDefaultImageObject,
  Render: ImageObjectRender,
  EditorForm: ImageObjectEditorForm,
};
