import { createElement, type ReactNode } from "react";
import { z } from "zod";
import {
  accordionBlockDefinition,
  accordionBlockSchema,
  type AccordionBlock,
} from "./blocks/accordion.js";
import { audioBlockDefinition, audioBlockSchema, type AudioBlock } from "./blocks/audio.js";
import { calloutBlockDefinition, calloutBlockSchema, type CalloutBlock } from "./blocks/callout.js";
import {
  carouselBlockDefinition,
  carouselBlockSchema,
  type CarouselBlock,
} from "./blocks/carousel.js";
import { codeBlockDefinition, codeBlockSchema, type CodeBlock } from "./blocks/code.js";
import {
  comparisonBlockDefinition,
  comparisonBlockSchema,
  type ComparisonBlock,
} from "./blocks/comparison.js";
import { dividerBlockDefinition, dividerBlockSchema, type DividerBlock } from "./blocks/divider.js";
import {
  flipcardBlockDefinition,
  flipcardBlockSchema,
  type FlipcardBlock,
} from "./blocks/flipcard.js";
import { headingBlockDefinition, headingBlockSchema, type HeadingBlock } from "./blocks/heading.js";
import { imageBlockDefinition, imageBlockSchema, type ImageBlock } from "./blocks/image.js";
import { listBlockDefinition, listBlockSchema, type ListBlock } from "./blocks/list.js";
import {
  paragraphBlockDefinition,
  paragraphBlockSchema,
  type ParagraphBlock,
} from "./blocks/paragraph.js";
import { quoteBlockDefinition, quoteBlockSchema, type QuoteBlock } from "./blocks/quote.js";
import {
  scenarioBlockDefinition,
  scenarioBlockSchema,
  type ScenarioBlock,
} from "./blocks/scenario.js";
import { tableBlockDefinition, tableBlockSchema, type TableBlock } from "./blocks/table.js";
import { tabsBlockDefinition, tabsBlockSchema, type TabsBlock } from "./blocks/tabs.js";
import {
  timelineBlockDefinition,
  timelineBlockSchema,
  type TimelineBlock,
} from "./blocks/timeline.js";
import { videoBlockDefinition, videoBlockSchema, type VideoBlock } from "./blocks/video.js";
import {
  createBlockUuid,
  type BlockCategory,
  type MediaKindType,
  type MediaPickRequest,
} from "./types.js";

export const blockSchema = z.discriminatedUnion("type", [
  headingBlockSchema,
  paragraphBlockSchema,
  listBlockSchema,
  calloutBlockSchema,
  quoteBlockSchema,
  codeBlockSchema,
  dividerBlockSchema,
  accordionBlockSchema,
  imageBlockSchema,
  videoBlockSchema,
  audioBlockSchema,
  tabsBlockSchema,
  flipcardBlockSchema,
  timelineBlockSchema,
  tableBlockSchema,
  comparisonBlockSchema,
  carouselBlockSchema,
  scenarioBlockSchema,
]);

export type ContentBlock = z.infer<typeof blockSchema>;
export type BlockType = ContentBlock["type"];

export const lessonContentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "title is required")
    .max(120, "title must be 120 characters or less"),
  blocks: z.array(blockSchema),
});

export type LessonContent = z.infer<typeof lessonContentSchema>;

export const BLOCK_CATALOG: ReadonlyArray<{
  type: BlockType;
  label: string;
  description: string;
  category: BlockCategory;
}> = [
  {
    type: headingBlockDefinition.type,
    label: headingBlockDefinition.label,
    description: headingBlockDefinition.description,
    category: headingBlockDefinition.category,
  },
  {
    type: paragraphBlockDefinition.type,
    label: paragraphBlockDefinition.label,
    description: paragraphBlockDefinition.description,
    category: paragraphBlockDefinition.category,
  },
  {
    type: listBlockDefinition.type,
    label: listBlockDefinition.label,
    description: listBlockDefinition.description,
    category: listBlockDefinition.category,
  },
  {
    type: quoteBlockDefinition.type,
    label: quoteBlockDefinition.label,
    description: quoteBlockDefinition.description,
    category: quoteBlockDefinition.category,
  },
  {
    type: calloutBlockDefinition.type,
    label: calloutBlockDefinition.label,
    description: calloutBlockDefinition.description,
    category: calloutBlockDefinition.category,
  },
  {
    type: codeBlockDefinition.type,
    label: codeBlockDefinition.label,
    description: codeBlockDefinition.description,
    category: codeBlockDefinition.category,
  },
  {
    type: dividerBlockDefinition.type,
    label: dividerBlockDefinition.label,
    description: dividerBlockDefinition.description,
    category: dividerBlockDefinition.category,
  },
  {
    type: accordionBlockDefinition.type,
    label: accordionBlockDefinition.label,
    description: accordionBlockDefinition.description,
    category: accordionBlockDefinition.category,
  },
  {
    type: imageBlockDefinition.type,
    label: imageBlockDefinition.label,
    description: imageBlockDefinition.description,
    category: imageBlockDefinition.category,
  },
  {
    type: videoBlockDefinition.type,
    label: videoBlockDefinition.label,
    description: videoBlockDefinition.description,
    category: videoBlockDefinition.category,
  },
  {
    type: audioBlockDefinition.type,
    label: audioBlockDefinition.label,
    description: audioBlockDefinition.description,
    category: audioBlockDefinition.category,
  },
  {
    type: tabsBlockDefinition.type,
    label: tabsBlockDefinition.label,
    description: tabsBlockDefinition.description,
    category: tabsBlockDefinition.category,
  },
  {
    type: flipcardBlockDefinition.type,
    label: flipcardBlockDefinition.label,
    description: flipcardBlockDefinition.description,
    category: flipcardBlockDefinition.category,
  },
  {
    type: timelineBlockDefinition.type,
    label: timelineBlockDefinition.label,
    description: timelineBlockDefinition.description,
    category: timelineBlockDefinition.category,
  },
  {
    type: tableBlockDefinition.type,
    label: tableBlockDefinition.label,
    description: tableBlockDefinition.description,
    category: tableBlockDefinition.category,
  },
  {
    type: comparisonBlockDefinition.type,
    label: comparisonBlockDefinition.label,
    description: comparisonBlockDefinition.description,
    category: comparisonBlockDefinition.category,
  },
  {
    type: carouselBlockDefinition.type,
    label: carouselBlockDefinition.label,
    description: carouselBlockDefinition.description,
    category: carouselBlockDefinition.category,
  },
  {
    type: scenarioBlockDefinition.type,
    label: scenarioBlockDefinition.label,
    description: scenarioBlockDefinition.description,
    category: scenarioBlockDefinition.category,
  },
];

export const ALL_BLOCK_DEFINITIONS = {
  heading: headingBlockDefinition,
  paragraph: paragraphBlockDefinition,
  list: listBlockDefinition,
  callout: calloutBlockDefinition,
  quote: quoteBlockDefinition,
  code: codeBlockDefinition,
  divider: dividerBlockDefinition,
  accordion: accordionBlockDefinition,
  image: imageBlockDefinition,
  video: videoBlockDefinition,
  audio: audioBlockDefinition,
  tabs: tabsBlockDefinition,
  flipcard: flipcardBlockDefinition,
  timeline: timelineBlockDefinition,
  table: tableBlockDefinition,
  comparison: comparisonBlockDefinition,
  carousel: carouselBlockDefinition,
  scenario: scenarioBlockDefinition,
} as const;

export function createDefaultBlock(type: BlockType): ContentBlock {
  switch (type) {
    case "heading":
      return headingBlockDefinition.createDefault();
    case "paragraph":
      return paragraphBlockDefinition.createDefault();
    case "list":
      return listBlockDefinition.createDefault();
    case "callout":
      return calloutBlockDefinition.createDefault();
    case "quote":
      return quoteBlockDefinition.createDefault();
    case "code":
      return codeBlockDefinition.createDefault();
    case "divider":
      return dividerBlockDefinition.createDefault();
    case "accordion":
      return accordionBlockDefinition.createDefault();
    case "image":
      return imageBlockDefinition.createDefault();
    case "video":
      return videoBlockDefinition.createDefault();
    case "audio":
      return audioBlockDefinition.createDefault();
    case "tabs":
      return tabsBlockDefinition.createDefault();
    case "flipcard":
      return flipcardBlockDefinition.createDefault();
    case "timeline":
      return timelineBlockDefinition.createDefault();
    case "table":
      return tableBlockDefinition.createDefault();
    case "comparison":
      return comparisonBlockDefinition.createDefault();
    case "carousel":
      return carouselBlockDefinition.createDefault();
    case "scenario":
      return scenarioBlockDefinition.createDefault();
  }
}

export function duplicateContentBlock(block: ContentBlock): ContentBlock {
  const id = createBlockUuid();
  switch (block.type) {
    case "list":
      return { ...block, id, items: [...block.items] };
    case "accordion":
      return {
        ...block,
        id,
        items: block.items.map((item) => ({ ...item })),
      };
    case "tabs":
      return {
        ...block,
        id,
        items: block.items.map((item) => ({ ...item })),
      };
    case "flipcard":
      return {
        ...block,
        id,
        cards: block.cards.map((card) => ({ ...card })),
      };
    case "timeline":
      return {
        ...block,
        id,
        steps: block.steps.map((step) => ({ ...step })),
      };
    case "table":
      return {
        ...block,
        id,
        header: [...block.header],
        rows: block.rows.map((row) => [...row]),
      };
    case "comparison":
      return {
        ...block,
        id,
        columns: block.columns.map((col) => ({ ...col, points: [...col.points] })),
      };
    case "carousel":
      return {
        ...block,
        id,
        slides: block.slides.map((slide) => ({ ...slide })),
      };
    case "scenario":
      return {
        ...block,
        id,
        options: block.options.map((opt) => ({ ...opt })),
      };
    default:
      return { ...block, id };
  }
}

export function renderContentBlock(props: {
  block: ContentBlock;
  isInlineEditable?: boolean;
  onChange?: (updated: ContentBlock) => void;
}): ReactNode {
  const { block, isInlineEditable, onChange } = props;
  switch (block.type) {
    case "heading":
      return createElement(headingBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: HeadingBlock) => void) | undefined,
      });
    case "paragraph":
      return createElement(paragraphBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: ParagraphBlock) => void) | undefined,
      });
    case "list":
      return createElement(listBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: ListBlock) => void) | undefined,
      });
    case "callout":
      return createElement(calloutBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: CalloutBlock) => void) | undefined,
      });
    case "quote":
      return createElement(quoteBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: QuoteBlock) => void) | undefined,
      });
    case "code":
      return createElement(codeBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: CodeBlock) => void) | undefined,
      });
    case "divider":
      return createElement(dividerBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: DividerBlock) => void) | undefined,
      });
    case "accordion":
      return createElement(accordionBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: AccordionBlock) => void) | undefined,
      });
    case "image":
      return createElement(imageBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: ImageBlock) => void) | undefined,
      });
    case "video":
      return createElement(videoBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: VideoBlock) => void) | undefined,
      });
    case "audio":
      return createElement(audioBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: AudioBlock) => void) | undefined,
      });
    case "tabs":
      return createElement(tabsBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: TabsBlock) => void) | undefined,
      });
    case "flipcard":
      return createElement(flipcardBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: FlipcardBlock) => void) | undefined,
      });
    case "timeline":
      return createElement(timelineBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: TimelineBlock) => void) | undefined,
      });
    case "table":
      return createElement(tableBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: TableBlock) => void) | undefined,
      });
    case "comparison":
      return createElement(comparisonBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: ComparisonBlock) => void) | undefined,
      });
    case "carousel":
      return createElement(carouselBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: CarouselBlock) => void) | undefined,
      });
    case "scenario":
      return createElement(scenarioBlockDefinition.Render, {
        block,
        isInlineEditable,
        onChange: onChange as ((updated: ScenarioBlock) => void) | undefined,
      });
  }
}

export function renderContentBlockEditorForm(props: {
  block: ContentBlock;
  onChange: (updated: ContentBlock) => void;
  onPickMedia?: (request: MediaPickRequest) => void;
}): ReactNode {
  const { block, onChange, onPickMedia } = props;
  switch (block.type) {
    case "heading":
      return createElement(headingBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "paragraph":
      return createElement(paragraphBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "list":
      return createElement(listBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "callout":
      return createElement(calloutBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "quote":
      return createElement(quoteBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "code":
      return createElement(codeBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "divider":
      return createElement(dividerBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "accordion":
      return createElement(accordionBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "image":
      return createElement(imageBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "video":
      return createElement(videoBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "audio":
      return createElement(audioBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "tabs":
      return createElement(tabsBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "flipcard":
      return createElement(flipcardBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "timeline":
      return createElement(timelineBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "table":
      return createElement(tableBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "comparison":
      return createElement(comparisonBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "carousel":
      return createElement(carouselBlockDefinition.EditorForm, { block, onChange, onPickMedia });
    case "scenario":
      return createElement(scenarioBlockDefinition.EditorForm, { block, onChange, onPickMedia });
  }
}

export interface ContentMediaReference {
  blockIndex: number;
  blockType: BlockType;
  field: string;
  mediaId: string;
  expectedKind: MediaKindType;
}

export function extractContentMediaReferences(content: LessonContent): ContentMediaReference[] {
  const refs: ContentMediaReference[] = [];
  content.blocks.forEach((block, blockIndex) => {
    if (block.type === "image") {
      refs.push({
        blockIndex,
        blockType: "image",
        field: "mediaId",
        mediaId: block.mediaId,
        expectedKind: "image",
      });
    } else if (block.type === "video") {
      refs.push({
        blockIndex,
        blockType: "video",
        field: "mediaId",
        mediaId: block.mediaId,
        expectedKind: "video",
      });
      if (block.posterMediaId) {
        refs.push({
          blockIndex,
          blockType: "video",
          field: "posterMediaId",
          mediaId: block.posterMediaId,
          expectedKind: "image",
        });
      }
      if (block.captionsMediaId) {
        refs.push({
          blockIndex,
          blockType: "video",
          field: "captionsMediaId",
          mediaId: block.captionsMediaId,
          expectedKind: "captions",
        });
      }
    } else if (block.type === "audio") {
      refs.push({
        blockIndex,
        blockType: "audio",
        field: "mediaId",
        mediaId: block.mediaId,
        expectedKind: "audio",
      });
    } else if (block.type === "carousel") {
      block.slides.forEach((slide, slideIdx) => {
        if (slide.mediaId) {
          refs.push({
            blockIndex,
            blockType: "carousel",
            field: `slides.${slideIdx}.mediaId`,
            mediaId: slide.mediaId,
            expectedKind: "image",
          });
        }
      });
    }
  });
  return refs;
}

export function collectContentMediaIds(rawContent: unknown): Set<string> {
  const ids = new Set<string>();
  const parsed = lessonContentSchema.safeParse(rawContent);
  if (!parsed.success) {
    return ids;
  }
  for (const ref of extractContentMediaReferences(parsed.data)) {
    ids.add(ref.mediaId);
  }
  return ids;
}

export function validateLessonContentMediaReferences(
  content: LessonContent,
  existingMedia: ReadonlyMap<string, { id: string; kind: MediaKindType }>,
): { ok: true } | { ok: false; error: string; fields: Record<string, string> } {
  const refs = extractContentMediaReferences(content);
  for (const ref of refs) {
    const found = existingMedia.get(ref.mediaId);
    const blockNumber = ref.blockIndex + 1;
    const key = `blocks.${ref.blockIndex}.${ref.field}`;
    if (!found) {
      const message = `Block ${blockNumber} (${ref.blockType}): selected ${ref.expectedKind} media was not found.`;
      return { ok: false, error: message, fields: { [key]: message } };
    }
    if (found.kind !== ref.expectedKind) {
      const message = `Block ${blockNumber} (${ref.blockType}): ${ref.field} must reference a ${ref.expectedKind} file.`;
      return { ok: false, error: message, fields: { [key]: message } };
    }
  }
  return { ok: true };
}

function formatFieldPath(segments: ReadonlyArray<PropertyKey>): string {
  let out = "";
  for (const segment of segments) {
    if (typeof segment === "number") {
      out += `[${segment + 1}]`;
    } else if (typeof segment === "string") {
      out = out.length > 0 ? `${out}.${segment}` : segment;
    }
  }
  return out;
}

function getRawBlockType(rawInput: unknown, index: number): string | null {
  if (typeof rawInput !== "object" || rawInput === null) {
    return null;
  }
  const blocks: unknown = (rawInput as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) {
    return null;
  }
  const rawBlock: unknown = blocks[index];
  if (typeof rawBlock !== "object" || rawBlock === null) {
    return null;
  }
  const typeVal = (rawBlock as Record<string, unknown>).type;
  return typeof typeVal === "string" && typeVal.trim().length > 0 ? typeVal : null;
}

function normalizeIssueMessage(fieldName: string, rawMessage: string): string {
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
    return `${fieldName}: ${cleaned}.`;
  }
  return `${fieldName} is invalid (${cleaned}).`;
}

export function formatLessonContentValidationError(
  error: z.ZodError,
  rawInput: unknown,
): { error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  let firstMessage = "Lesson content is invalid.";

  error.issues.forEach((issue, idx) => {
    const path = issue.path;
    const key = path.map((segment) => String(segment)).join(".") || "content";
    let formatted: string;

    if (path[0] === "blocks" && typeof path[1] === "number") {
      const blockIndex = path[1];
      const blockNumber = blockIndex + 1;
      const blockType = getRawBlockType(rawInput, blockIndex);
      const typeLabel = blockType ? ` (${blockType})` : "";

      if (path.length <= 2) {
        formatted = blockType
          ? `Block ${blockNumber}${typeLabel}: invalid block type or structure.`
          : `Block ${blockNumber}: block type is required.`;
      } else {
        const fieldName = formatFieldPath(path.slice(2));
        formatted = `Block ${blockNumber}${typeLabel}: ${normalizeIssueMessage(fieldName, issue.message)}`;
      }
    } else if (path.length > 0) {
      const fieldName = formatFieldPath(path);
      formatted = normalizeIssueMessage(fieldName, issue.message);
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

  return {
    error: firstMessage,
    fields,
  };
}
