import { z } from "zod";

export const mediaKindSchema = z.enum(["image", "video", "audio", "captions"]);

export const listMediaQuerySchema = z.object({
  kind: mediaKindSchema.optional(),
  search: z
    .string({ error: "Search query must be a string." })
    .trim()
    .max(255, "Search query must be 255 characters or fewer.")
    .optional(),
});

export const patchMediaBodySchema = z
  .object({
    altText: z
      .string({ error: "Alt text must be a string." })
      .trim()
      .max(500, "Alt text must be 500 characters or fewer.")
      .nullable()
      .optional(),
    originalName: z
      .string({ error: "File name must be a string." })
      .trim()
      .min(1, "File name cannot be empty.")
      .max(255, "File name must be 255 characters or fewer.")
      .optional(),
  })
  .refine((data) => data.altText !== undefined || data.originalName !== undefined, {
    message: "Provide alt text or a file name to update.",
  });

export interface MediaSummary {
  id: string;
  kind: "image" | "video" | "audio" | "captions";
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  altText: string | null;
  createdAt: string;
  url: string;
}
