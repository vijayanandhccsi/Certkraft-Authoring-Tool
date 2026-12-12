import { useState } from "react";
import { z } from "zod";
import { renderSlideInlineText } from "../inline-format.js";
import {
  createSlideUuid,
  HEX_COLOR_REGEX,
  slideObjectCommonShape,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type SlideObjectDefinition,
  type SlideObjectEditorFormProps,
  type SlideObjectRenderProps,
} from "../types.js";

export const textObjectSchema = z.object({
  ...slideObjectCommonShape,
  type: z.literal("text"),
  text: z
    .string({ error: "text is required" })
    .trim()
    .min(1, "text is required")
    .max(5000, "text must be 5000 characters or less"),
  fontSize: z
    .number({ error: "fontSize must be a number" })
    .finite()
    .min(8, "fontSize must be between 8 and 200")
    .max(200, "fontSize must be between 8 and 200"),
  fontWeight: z.union([z.literal(400), z.literal(500), z.literal(600)], {
    error: "fontWeight must be 400, 500, or 600",
  }),
  align: z.enum(["left", "center", "right"], {
    error: "align must be left, center, or right",
  }),
  colour: z.string().regex(HEX_COLOR_REGEX, "colour must be a 6-digit hex colour"),
  fill: z.string().regex(HEX_COLOR_REGEX, "fill must be a 6-digit hex colour").optional(),
  padding: z
    .number({ error: "padding must be a number" })
    .finite()
    .min(0, "padding must be between 0 and 120")
    .max(120, "padding must be between 0 and 120"),
});

export type TextSlideObject = z.infer<typeof textObjectSchema>;

export function createDefaultTextObject(): TextSlideObject {
  const width = 480;
  const height = 120;
  return {
    id: createSlideUuid(),
    name: "Text box",
    type: "text",
    x: Math.round((STAGE_WIDTH - width) / 2),
    y: Math.round((STAGE_HEIGHT - height) / 2),
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    altText: "",
    text: "Double-click to edit text",
    fontSize: 32,
    fontWeight: 600,
    align: "left",
    colour: "#0F172A",
    padding: 12,
  };
}

export function TextObjectRender({
  object,
  isInlineEditing,
  onChange,
  onFinishInlineEdit,
}: SlideObjectRenderProps<TextSlideObject>) {
  const [fallbackText, setFallbackText] = useState(object.text);

  if (isInlineEditing && onChange) {
    return (
      <textarea
        aria-label={`Edit ${object.name} text`}
        autoFocus
        value={object.text}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onFocus={() => {
          setFallbackText(object.text);
        }}
        onChange={(event) => {
          onChange({ ...object, text: event.target.value });
        }}
        onBlur={() => {
          if (object.text.trim().length === 0) {
            onChange({ ...object, text: fallbackText });
          }
          onFinishInlineEdit?.();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            if (object.text.trim().length === 0) {
              onChange({ ...object, text: fallbackText });
            }
            onFinishInlineEdit?.();
          }
        }}
        style={{
          fontSize: `${object.fontSize}px`,
          fontWeight: object.fontWeight,
          textAlign: object.align,
          color: object.colour,
          backgroundColor: object.fill ?? "transparent",
          padding: `${object.padding}px`,
        }}
        className="w-full h-full resize-none border border-accent rounded-control outline-none leading-tight"
      />
    );
  }

  return (
    <div
      style={{
        fontSize: `${object.fontSize}px`,
        fontWeight: object.fontWeight,
        textAlign: object.align,
        color: object.colour,
        backgroundColor: object.fill ?? "transparent",
        padding: `${object.padding}px`,
      }}
      className="w-full h-full overflow-hidden whitespace-pre-wrap leading-tight select-none"
    >
      {renderSlideInlineText(object.text, `slide-txt-${object.id}`)}
    </div>
  );
}

export function TextObjectEditorForm({
  object,
  onChange,
}: SlideObjectEditorFormProps<TextSlideObject>) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`slide-text-body-${object.id}`} className="text-small font-medium text-ink">
          Text (**bold**, *italic*)
        </label>
        <textarea
          id={`slide-text-body-${object.id}`}
          rows={3}
          value={object.text}
          onChange={(event) => {
            onChange({ ...object, text: event.target.value });
          }}
          className="rounded-control border border-border bg-surface p-2 text-small text-ink"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-size-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Font size
          </label>
          <input
            id={`slide-text-size-${object.id}`}
            type="number"
            min={8}
            max={200}
            value={object.fontSize}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (Number.isFinite(parsed)) {
                onChange({ ...object, fontSize: parsed });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-weight-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Font weight
          </label>
          <select
            id={`slide-text-weight-${object.id}`}
            value={String(object.fontWeight)}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (parsed === 400 || parsed === 500 || parsed === 600) {
                onChange({ ...object, fontWeight: parsed });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          >
            <option value="400">Regular (400)</option>
            <option value="500">Medium (500)</option>
            <option value="600">Semibold (600)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-align-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Align
          </label>
          <select
            id={`slide-text-align-${object.id}`}
            value={object.align}
            onChange={(event) => {
              const val = event.target.value;
              if (val === "left" || val === "center" || val === "right") {
                onChange({ ...object, align: val });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-padding-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Padding
          </label>
          <input
            id={`slide-text-padding-${object.id}`}
            type="number"
            min={0}
            max={120}
            value={object.padding}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (Number.isFinite(parsed)) {
                onChange({ ...object, padding: parsed });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-colour-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Text colour
          </label>
          <input
            id={`slide-text-colour-${object.id}`}
            type="color"
            value={object.colour}
            onChange={(event) => {
              onChange({ ...object, colour: event.target.value.toUpperCase() });
            }}
            className="h-control w-full rounded-control border border-border bg-surface p-1 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-text-fill-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Box fill
          </label>
          <div className="flex items-center gap-1">
            <input
              id={`slide-text-fill-${object.id}`}
              type="color"
              value={object.fill ?? "#FFFFFF"}
              onChange={(event) => {
                onChange({ ...object, fill: event.target.value.toUpperCase() });
              }}
              className="h-control flex-1 rounded-control border border-border bg-surface p-1 cursor-pointer"
            />
            {object.fill ? (
              <button
                type="button"
                onClick={() => {
                  const next = { ...object };
                  delete next.fill;
                  onChange(next);
                }}
                className="h-control px-2 rounded-control border border-border bg-surface hover:bg-bg text-caption text-ink cursor-pointer"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export const textObjectDefinition: SlideObjectDefinition<"text", TextSlideObject> = {
  type: "text",
  label: "Text box",
  schema: textObjectSchema,
  createDefault: createDefaultTextObject,
  Render: TextObjectRender,
  EditorForm: TextObjectEditorForm,
};
