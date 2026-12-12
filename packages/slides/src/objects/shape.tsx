import { z } from "zod";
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

export const SHAPE_VARIANTS = [
  "rectangle",
  "rounded-rectangle",
  "ellipse",
  "line",
  "arrow",
] as const;

export type ShapeVariant = (typeof SHAPE_VARIANTS)[number];

export const shapeObjectSchema = z.object({
  ...slideObjectCommonShape,
  type: z.literal("shape"),
  shape: z.enum(SHAPE_VARIANTS, {
    error: "shape must be rectangle, rounded-rectangle, ellipse, line, or arrow",
  }),
  fill: z.string().regex(HEX_COLOR_REGEX, "fill must be a 6-digit hex colour"),
  stroke: z.string().regex(HEX_COLOR_REGEX, "stroke must be a 6-digit hex colour"),
  strokeWidth: z
    .number({ error: "strokeWidth must be a number" })
    .finite()
    .min(0, "strokeWidth must be between 0 and 40")
    .max(40, "strokeWidth must be between 0 and 40"),
  cornerRadius: z
    .number({ error: "cornerRadius must be a number" })
    .finite()
    .min(0, "cornerRadius must be between 0 and 200")
    .max(200, "cornerRadius must be between 0 and 200"),
});

export type ShapeSlideObject = z.infer<typeof shapeObjectSchema>;

const SHAPE_LABELS: Record<ShapeVariant, string> = {
  rectangle: "Rectangle",
  "rounded-rectangle": "Rounded rectangle",
  ellipse: "Ellipse",
  line: "Line",
  arrow: "Arrow",
};

export function createDefaultShapeObject(variant: ShapeVariant = "rectangle"): ShapeSlideObject {
  const isLinear = variant === "line" || variant === "arrow";
  const width = isLinear ? 280 : 240;
  const height = isLinear ? 48 : 140;
  return {
    id: createSlideUuid(),
    name: SHAPE_LABELS[variant],
    type: "shape",
    x: Math.round((STAGE_WIDTH - width) / 2),
    y: Math.round((STAGE_HEIGHT - height) / 2),
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    altText: "",
    shape: variant,
    fill: "#E6F1F8",
    stroke: "#155E8C",
    strokeWidth: 3,
    cornerRadius: variant === "rounded-rectangle" ? 16 : 0,
  };
}

export function ShapeObjectRender({ object }: SlideObjectRenderProps<ShapeSlideObject>) {
  const w = Math.max(10, object.width);
  const h = Math.max(10, object.height);
  const sw = Math.max(0, object.strokeWidth);
  const half = sw / 2;

  if (object.shape === "ellipse") {
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-full block overflow-visible"
        aria-label={object.altText || object.name}
        role="img"
      >
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(1, w / 2 - half)}
          ry={Math.max(1, h / 2 - half)}
          fill={object.fill}
          stroke={object.stroke}
          strokeWidth={sw}
        />
      </svg>
    );
  }

  if (object.shape === "line" || object.shape === "arrow") {
    const midY = h / 2;
    const headSize = Math.min(24, Math.max(10, Math.min(w, h) * 0.45));
    const endX = object.shape === "arrow" ? Math.max(headSize, w - half) : Math.max(1, w - half);
    const lineEndX = object.shape === "arrow" ? Math.max(half, endX - headSize * 0.7) : endX;

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-full block overflow-visible"
        aria-label={object.altText || object.name}
        role="img"
      >
        <line
          x1={half}
          y1={midY}
          x2={lineEndX}
          y2={midY}
          stroke={object.stroke}
          strokeWidth={Math.max(2, sw)}
          strokeLinecap="round"
        />
        {object.shape === "arrow" ? (
          <polygon
            points={`${endX},${midY} ${endX - headSize},${midY - headSize * 0.6} ${endX - headSize},${midY + headSize * 0.6}`}
            fill={object.stroke}
          />
        ) : null}
      </svg>
    );
  }

  const radius =
    object.shape === "rounded-rectangle"
      ? Math.max(0, Math.min(object.cornerRadius, w / 2, h / 2))
      : 0;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-full block overflow-visible"
      aria-label={object.altText || object.name}
      role="img"
    >
      <rect
        x={half}
        y={half}
        width={Math.max(1, w - sw)}
        height={Math.max(1, h - sw)}
        rx={radius}
        ry={radius}
        fill={object.fill}
        stroke={object.stroke}
        strokeWidth={sw}
      />
    </svg>
  );
}

export function ShapeObjectEditorForm({
  object,
  onChange,
}: SlideObjectEditorFormProps<ShapeSlideObject>) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`shape-kind-${object.id}`} className="text-small font-medium text-ink">
          Shape
        </label>
        <select
          id={`shape-kind-${object.id}`}
          value={object.shape}
          onChange={(event) => {
            const val = event.target.value as ShapeVariant;
            if (SHAPE_VARIANTS.includes(val)) {
              onChange({
                ...object,
                shape: val,
                cornerRadius:
                  val === "rounded-rectangle" && object.cornerRadius === 0
                    ? 16
                    : object.cornerRadius,
              });
            }
          }}
          className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
        >
          {SHAPE_VARIANTS.map((variant) => (
            <option key={variant} value={variant}>
              {SHAPE_LABELS[variant]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`shape-fill-${object.id}`} className="text-small font-medium text-ink">
            Fill
          </label>
          <input
            id={`shape-fill-${object.id}`}
            type="color"
            value={object.fill}
            onChange={(event) => {
              onChange({ ...object, fill: event.target.value.toUpperCase() });
            }}
            className="h-control w-full rounded-control border border-border bg-surface p-1 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`shape-stroke-${object.id}`} className="text-small font-medium text-ink">
            Stroke
          </label>
          <input
            id={`shape-stroke-${object.id}`}
            type="color"
            value={object.stroke}
            onChange={(event) => {
              onChange({ ...object, stroke: event.target.value.toUpperCase() });
            }}
            className="h-control w-full rounded-control border border-border bg-surface p-1 cursor-pointer"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`shape-stroke-w-${object.id}`}
            className="text-small font-medium text-ink"
          >
            Stroke width
          </label>
          <input
            id={`shape-stroke-w-${object.id}`}
            type="number"
            min={0}
            max={40}
            value={object.strokeWidth}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (Number.isFinite(parsed)) {
                onChange({ ...object, strokeWidth: parsed });
              }
            }}
            className="h-control rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`shape-radius-${object.id}`} className="text-small font-medium text-ink">
            Corner radius
          </label>
          <input
            id={`shape-radius-${object.id}`}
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

export const shapeObjectDefinition: SlideObjectDefinition<"shape", ShapeSlideObject> = {
  type: "shape",
  label: "Shape",
  schema: shapeObjectSchema,
  createDefault: () => createDefaultShapeObject("rectangle"),
  Render: ShapeObjectRender,
  EditorForm: ShapeObjectEditorForm,
};
