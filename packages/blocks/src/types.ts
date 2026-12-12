import type { ReactNode } from "react";
import type { z } from "zod";

export type BlockCategory = "Text" | "Callouts" | "Code" | "Layout" | "Media" | "Interactive";

export type MediaKindType = "image" | "video" | "audio" | "captions";

export interface PickedMediaItem {
  id: string;
  altText: string | null;
}

export interface MediaPickRequest {
  kind: MediaKindType;
  onPicked: (media: PickedMediaItem) => void;
}

export interface BlockRenderProps<TBlock> {
  block: TBlock;
  isInlineEditable?: boolean;
  onChange?: (updated: TBlock) => void;
}

export interface BlockEditorFormProps<TBlock> {
  block: TBlock;
  onChange: (updated: TBlock) => void;
  onPickMedia?: (request: MediaPickRequest) => void;
}

export interface BlockDefinition<TType extends string, TBlock extends { id: string; type: TType }> {
  type: TType;
  label: string;
  description: string;
  category: BlockCategory;
  schema: z.ZodType<TBlock>;
  createDefault: () => TBlock;
  Render: (props: BlockRenderProps<TBlock>) => ReactNode;
  EditorForm: (props: BlockEditorFormProps<TBlock>) => ReactNode;
}

export function createBlockUuid(): string {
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
