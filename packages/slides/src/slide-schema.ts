import { createElement, type ReactNode } from "react";
import { z } from "zod";
import {
  buttonObjectDefinition,
  buttonObjectSchema,
  type ButtonSlideObject,
} from "./objects/button.js";
import {
  imageObjectDefinition,
  imageObjectSchema,
  type ImageSlideObject,
} from "./objects/image.js";
import {
  createDefaultShapeObject,
  shapeObjectDefinition,
  shapeObjectSchema,
  type ShapeSlideObject,
  type ShapeVariant,
} from "./objects/shape.js";
import { textObjectDefinition, textObjectSchema, type TextSlideObject } from "./objects/text.js";
import {
  createSlideUuid,
  HEX_COLOR_REGEX,
  type SlideMediaPickRequest,
  type SlideObjectType,
} from "./types.js";

export const slideObjectSchema = z.discriminatedUnion("type", [
  textObjectSchema,
  shapeObjectSchema,
  imageObjectSchema,
  buttonObjectSchema,
]);

export type SlideObject = z.infer<typeof slideObjectSchema>;

export const slideBackgroundSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("color"),
    value: z
      .string({ error: "background value is required" })
      .regex(HEX_COLOR_REGEX, "background colour must be a 6-digit hex colour"),
  }),
  z.object({
    kind: z.literal("image"),
    mediaId: z.string().uuid("mediaId must be a valid media ID"),
    fit: z.enum(["cover", "contain"], { error: "fit must be cover or contain" }),
  }),
]);

export type SlideBackground = z.infer<typeof slideBackgroundSchema>;

export const slideSchema = z.object({
  id: z.string().uuid("slide id must be a valid UUID"),
  title: z
    .string({ error: "slide title is required" })
    .trim()
    .min(1, "slide title is required")
    .max(120, "slide title must be 120 characters or less"),
  background: slideBackgroundSchema,
  objects: z.array(slideObjectSchema),
  notes: z.string().max(10000, "notes must be 10000 characters or less").default(""),
});

export type Slide = z.infer<typeof slideSchema>;

export const slidesLessonContentSchema = z.object({
  slides: z
    .array(slideSchema, { error: "slides must be an array" })
    .min(1, "lesson must have at least 1 slide"),
});

export type SlidesLessonContent = z.infer<typeof slidesLessonContentSchema>;

export const ALL_SLIDE_OBJECT_DEFINITIONS = {
  text: textObjectDefinition,
  shape: shapeObjectDefinition,
  image: imageObjectDefinition,
  button: buttonObjectDefinition,
} as const;

export function createDefaultSlide(title = "Slide 1"): Slide {
  return {
    id: createSlideUuid(),
    title,
    background: {
      kind: "color",
      value: "#FFFFFF",
    },
    objects: [],
    notes: "",
  };
}

export function createDefaultSlidesContent(slideTitle = "Slide 1"): SlidesLessonContent {
  return {
    slides: [createDefaultSlide(slideTitle)],
  };
}

export function createDefaultSlideObject(
  type: SlideObjectType,
  options?: { shape?: ShapeVariant },
): SlideObject {
  if (type === "shape") {
    return createDefaultShapeObject(options?.shape ?? "rectangle");
  }
  return ALL_SLIDE_OBJECT_DEFINITIONS[type].createDefault();
}

export function duplicateSlideObject(obj: SlideObject, offset = 20): SlideObject {
  return {
    ...structuredClone(obj),
    id: createSlideUuid(),
    name: `${obj.name} (copy)`,
    x: obj.x + offset,
    y: obj.y + offset,
  };
}

export function duplicateSlide(slide: Slide, titleOverride?: string): Slide {
  return {
    ...structuredClone(slide),
    id: createSlideUuid(),
    title: titleOverride ?? `${slide.title} (copy)`,
    objects: slide.objects.map((obj) => ({
      ...structuredClone(obj),
      id: createSlideUuid(),
    })),
  };
}

export function renderSlideObject({
  object,
  isInlineEditing,
  asStaticDisplay,
  onChange,
  onFinishInlineEdit,
}: {
  object: SlideObject;
  isInlineEditing?: boolean;
  asStaticDisplay?: boolean;
  onChange?: (updated: SlideObject) => void;
  onFinishInlineEdit?: () => void;
}): ReactNode {
  switch (object.type) {
    case "text":
      return createElement(textObjectDefinition.Render, {
        object,
        isInlineEditing,
        asStaticDisplay,
        onChange: onChange as ((updated: TextSlideObject) => void) | undefined,
        onFinishInlineEdit,
      });
    case "shape":
      return createElement(shapeObjectDefinition.Render, {
        object,
        asStaticDisplay,
        onChange: onChange as ((updated: ShapeSlideObject) => void) | undefined,
      });
    case "image":
      return createElement(imageObjectDefinition.Render, {
        object,
        asStaticDisplay,
        onChange: onChange as ((updated: ImageSlideObject) => void) | undefined,
      });
    case "button":
      return createElement(buttonObjectDefinition.Render, {
        object,
        asStaticDisplay,
        onChange: onChange as ((updated: ButtonSlideObject) => void) | undefined,
      });
  }
}

export function renderSlideObjectEditorForm({
  object,
  onChange,
  onPickMedia,
}: {
  object: SlideObject;
  onChange: (updated: SlideObject) => void;
  onPickMedia?: (request: SlideMediaPickRequest) => void;
}): ReactNode {
  switch (object.type) {
    case "text":
      return createElement(textObjectDefinition.EditorForm, {
        object,
        onChange,
      });
    case "shape":
      return createElement(shapeObjectDefinition.EditorForm, {
        object,
        onChange,
      });
    case "image":
      return createElement(imageObjectDefinition.EditorForm, {
        object,
        onChange,
        onPickMedia,
      });
    case "button":
      return createElement(buttonObjectDefinition.EditorForm, {
        object,
        onChange,
      });
  }
}

export interface SlideMediaReference {
  slideIndex: number;
  objectIndex?: number;
  objectName?: string;
  objectType?: SlideObjectType;
  field: string;
  mediaId: string;
}

export function extractSlidesMediaReferences(content: SlidesLessonContent): SlideMediaReference[] {
  const refs: SlideMediaReference[] = [];
  content.slides.forEach((slide, slideIndex) => {
    if (slide.background.kind === "image") {
      refs.push({
        slideIndex,
        field: "background.mediaId",
        mediaId: slide.background.mediaId,
      });
    }
    slide.objects.forEach((obj, objectIndex) => {
      if (obj.type === "image") {
        refs.push({
          slideIndex,
          objectIndex,
          objectName: obj.name,
          objectType: obj.type,
          field: "mediaId",
          mediaId: obj.mediaId,
        });
      }
    });
  });
  return refs;
}

export function collectSlidesMediaIds(rawContent: unknown): Set<string> {
  const parsed = slidesLessonContentSchema.safeParse(rawContent);
  if (!parsed.success) {
    return new Set<string>();
  }
  return new Set(extractSlidesMediaReferences(parsed.data).map((ref) => ref.mediaId));
}

export type SlidesMediaValidationResult =
  { ok: true } | { ok: false; error: string; fields: Record<string, string> };

export function validateSlidesMediaReferences(
  content: SlidesLessonContent,
  existingMedia: ReadonlyMap<string, { id: string; kind: string }>,
): SlidesMediaValidationResult {
  for (const ref of extractSlidesMediaReferences(content)) {
    const found = existingMedia.get(ref.mediaId);
    const slideNumber = ref.slideIndex + 1;
    const prefix =
      ref.objectIndex !== undefined && ref.objectType
        ? `Slide ${slideNumber}, object '${ref.objectName ?? "Object"}' (${ref.objectType})`
        : `Slide ${slideNumber}`;
    const key =
      ref.objectIndex !== undefined
        ? `slides.${ref.slideIndex}.objects.${ref.objectIndex}.${ref.field}`
        : `slides.${ref.slideIndex}.${ref.field}`;

    if (!found) {
      const message = `${prefix}: selected image media was not found.`;
      return { ok: false, error: message, fields: { [key]: message } };
    }
    if (found.kind !== "image") {
      const message = `${prefix}: ${ref.field} must reference an image file.`;
      return { ok: false, error: message, fields: { [key]: message } };
    }
  }
  return { ok: true };
}

function getRawObjectMeta(
  rawInput: unknown,
  slideIndex: number,
  objectIndex: number,
): { name: string | null; type: string | null } {
  if (typeof rawInput !== "object" || rawInput === null) {
    return { name: null, type: null };
  }
  const slides: unknown = (rawInput as { slides?: unknown }).slides;
  if (!Array.isArray(slides)) {
    return { name: null, type: null };
  }
  const rawSlide: unknown = slides[slideIndex];
  if (typeof rawSlide !== "object" || rawSlide === null) {
    return { name: null, type: null };
  }
  const objects: unknown = (rawSlide as { objects?: unknown }).objects;
  if (!Array.isArray(objects)) {
    return { name: null, type: null };
  }
  const rawObj: unknown = objects[objectIndex];
  if (typeof rawObj !== "object" || rawObj === null) {
    return { name: null, type: null };
  }
  const record = rawObj as Record<string, unknown>;
  const name =
    typeof record.name === "string" && record.name.trim().length > 0 ? record.name : null;
  const type =
    typeof record.type === "string" && record.type.trim().length > 0 ? record.type : null;
  return { name, type };
}

function normalizeSlideIssue(fieldName: string, rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("received undefined") ||
    lower.includes("received null") ||
    lower === "required"
  ) {
    return `${fieldName} is required.`;
  }
  const cleaned = rawMessage.endsWith(".") ? rawMessage.slice(0, -1) : rawMessage;
  if (cleaned.toLowerCase().startsWith(fieldName.toLowerCase())) {
    return `${cleaned}.`;
  }
  const leaf = fieldName.split(".").pop() ?? fieldName;
  if (cleaned.toLowerCase().startsWith(leaf.toLowerCase())) {
    return `${cleaned}.`;
  }
  return `${fieldName}: ${cleaned}.`;
}

export function formatSlidesValidationError(
  error: z.ZodError,
  rawInput: unknown,
): { error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  let firstMessage = "Slide content is invalid.";

  error.issues.forEach((issue, idx) => {
    const path = issue.path;
    const key = path.map((seg) => String(seg)).join(".") || "content";
    let formatted: string;

    if (
      path[0] === "slides" &&
      typeof path[1] === "number" &&
      path[2] === "objects" &&
      typeof path[3] === "number"
    ) {
      const slideIdx = path[1];
      const objIdx = path[3];
      const meta = getRawObjectMeta(rawInput, slideIdx, objIdx);
      const namePart = meta.name ? ` '${meta.name}'` : ` #${objIdx + 1}`;
      const typePart = meta.type ? ` (${meta.type})` : "";
      if (path.length <= 4) {
        formatted = `Slide ${slideIdx + 1}, object${namePart}${typePart}: invalid object type or structure.`;
      } else {
        const fieldPath = path.slice(4).join(".");
        formatted = `Slide ${slideIdx + 1}, object${namePart}${typePart}: ${normalizeSlideIssue(fieldPath, issue.message)}`;
      }
    } else if (path[0] === "slides" && typeof path[1] === "number") {
      const slideIdx = path[1];
      if (path.length <= 2) {
        formatted = `Slide ${slideIdx + 1}: ${issue.message.endsWith(".") ? issue.message : `${issue.message}.`}`;
      } else {
        const fieldPath = path.slice(2).join(".");
        formatted = `Slide ${slideIdx + 1}: ${normalizeSlideIssue(fieldPath, issue.message)}`;
      }
    } else {
      formatted = issue.message.endsWith(".") ? issue.message : `${issue.message}.`;
    }

    if (!fields[key]) {
      fields[key] = formatted;
    }
    if (idx === 0) {
      firstMessage = formatted;
    }
  });

  return { error: firstMessage, fields };
}
