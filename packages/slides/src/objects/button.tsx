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

export const buttonObjectSchema = z.object({
  ...slideObjectCommonShape,
  type: z.literal("button"),
  label: z
    .string({ error: "label is required" })
    .trim()
    .min(1, "label is required")
    .max(80, "label must be 80 characters or less"),
  style: z.enum(["primary", "secondary", "outline"], {
    error: "style must be primary, secondary, or outline",
  }),
  fontSize: z
    .number({ error: "fontSize must be a number" })
    .finite()
    .min(8, "fontSize must be between 8 and 200")
    .max(200, "fontSize must be between 8 and 200"),
});

export type ButtonSlideObject = z.infer<typeof buttonObjectSchema>;

export function createDefaultButtonObject(): ButtonSlideObject {
  const width = 220;
  const height = 56;
  return {
    id: createSlideUuid(),
    name: "Button",
    type: "button",
    x: Math.round((STAGE_WIDTH - width) / 2),
    y: Math.round((STAGE_HEIGHT - height) / 2),
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    altText: "",
    label: "Continue",
    style: "primary",
    fontSize: 18,
  };
}

const STYLE_CLASS_BY_VARIANT: Record<ButtonSlideObject["style"], string> = {
  primary: "bg-primary text-sidebar-ink border border-primary",
  secondary: "bg-bg text-ink border border-border",
  outline: "bg-surface text-primary border-2 border-primary",
};

export function ButtonObjectRender({
  object,
  asStaticDisplay,
}: SlideObjectRenderProps<ButtonSlideObject>) {
  const sharedClassName = `w-full h-full rounded-control font-medium inline-flex items-center justify-center px-4 select-none ${STYLE_CLASS_BY_VARIANT[object.style]}`;
  if (asStaticDisplay) {
    return (
      <span style={{ fontSize: `${object.fontSize}px` }} className={sharedClassName}>
        {object.label}
      </span>
    );
  }
  return (
    <button
      type="button"
      tabIndex={-1}
      style={{ fontSize: `${object.fontSize}px` }}
      className={sharedClassName}
    >
      {object.label}
    </button>
  );
}

export function ButtonObjectEditorForm({
  object,
  onChange,
}: SlideObjectEditorFormProps<ButtonSlideObject>) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`slide-btn-label-${object.id}`} className="text-small font-medium text-ink">
          Label
        </label>
        <input
          id={`slide-btn-label-${object.id}`}
          type="text"
          maxLength={80}
          value={object.label}
          onChange={(event) => {
            onChange({ ...object, label: event.target.value });
          }}
          className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-btn-style-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Style
          </label>
          <select
            id={`slide-btn-style-${object.id}`}
            value={object.style}
            onChange={(event) => {
              const val = event.target.value;
              if (val === "primary" || val === "secondary" || val === "outline") {
                onChange({ ...object, style: val });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          >
            <option value="primary">Primary</option>
            <option value="secondary">Secondary</option>
            <option value="outline">Outline</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`slide-btn-size-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Font size
          </label>
          <input
            id={`slide-btn-size-${object.id}`}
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
      </div>
    </div>
  );
}

export const buttonObjectDefinition: SlideObjectDefinition<"button", ButtonSlideObject> = {
  type: "button",
  label: "Button",
  schema: buttonObjectSchema,
  createDefault: createDefaultButtonObject,
  Render: ButtonObjectRender,
  EditorForm: ButtonObjectEditorForm,
};
