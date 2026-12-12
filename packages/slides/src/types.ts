import type { ReactNode } from "react";
import { z } from "zod";

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export type SlideObjectType = "text" | "shape" | "image" | "button";

export const slideObjectCommonShape = {
  id: z.string().uuid("id must be a valid UUID"),
  name: z
    .string({ error: "name is required" })
    .trim()
    .min(1, "name is required")
    .max(120, "name must be 120 characters or less"),
  x: z.number({ error: "x must be a number" }).finite("x must be finite").min(-2560).max(3840),
  y: z.number({ error: "y must be a number" }).finite("y must be finite").min(-1440).max(2160),
  width: z
    .number({ error: "width must be a number" })
    .finite("width must be finite")
    .min(10, "width must be at least 10")
    .max(3840, "width must be 3840 or less"),
  height: z
    .number({ error: "height must be a number" })
    .finite("height must be finite")
    .min(10, "height must be at least 10")
    .max(2160, "height must be 2160 or less"),
  rotation: z
    .number({ error: "rotation must be a number" })
    .finite("rotation must be finite")
    .min(-360, "rotation must be between -360 and 360")
    .max(360, "rotation must be between -360 and 360")
    .default(0),
  opacity: z
    .number({ error: "opacity must be a number" })
    .finite("opacity must be finite")
    .min(0, "opacity must be between 0 and 1")
    .max(1, "opacity must be between 0 and 1")
    .default(1),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  altText: z.string().max(500, "altText must be 500 characters or less").default(""),
};

export interface PickedSlideMedia {
  id: string;
  altText: string | null;
  originalName?: string;
}

export interface SlideMediaPickRequest {
  kind: "image";
  onPicked: (media: PickedSlideMedia) => void;
}

export interface SlideObjectRenderProps<TObj> {
  object: TObj;
  isInlineEditing?: boolean;
  asStaticDisplay?: boolean;
  onChange?: (updated: TObj) => void;
  onFinishInlineEdit?: () => void;
}

export interface SlideObjectEditorFormProps<TObj> {
  object: TObj;
  onChange: (updated: TObj) => void;
  onPickMedia?: (request: SlideMediaPickRequest) => void;
}

export interface SlideObjectDefinition<
  TType extends SlideObjectType,
  TObj extends { id: string; type: TType; name: string },
> {
  type: TType;
  label: string;
  schema: z.ZodType<TObj>;
  createDefault: () => TObj;
  Render: (props: SlideObjectRenderProps<TObj>) => ReactNode;
  EditorForm: (props: SlideObjectEditorFormProps<TObj>) => ReactNode;
}

export function createSlideUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
}
