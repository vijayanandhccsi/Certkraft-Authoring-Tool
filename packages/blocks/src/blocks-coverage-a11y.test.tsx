import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  ALL_BLOCK_DEFINITIONS,
  collectContentMediaIds,
  createDefaultBlock,
  duplicateContentBlock,
  extractContentMediaReferences,
  formatLessonContentValidationError,
  lessonContentSchema,
  renderContentBlock,
  renderContentBlockEditorForm,
  validateLessonContentMediaReferences,
  type BlockType,
  type ContentBlock,
  type MediaKindType,
} from "./index.js";

const BLOCK_TYPES = Object.keys(ALL_BLOCK_DEFINITIONS) as BlockType[];

describe("@certkraft/blocks complete coverage, 390px container layout & axe accessibility", () => {
  it("renders every block type cleanly and passes axe without serious or critical violations", async () => {
    for (const type of BLOCK_TYPES) {
      const block = createDefaultBlock(type);
      const { container, unmount } = render(
        <main>
          <div style={{ width: "390px" }} data-testid={`preview-390-${type}`}>
            {renderContentBlock({ block })}
          </div>
        </main>,
      );

      const results = await axe(container, {
        rules: { "color-contrast": { enabled: false } },
      });
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        seriousOrCritical,
        `${type} block had a11y violations: ${JSON.stringify(
          seriousOrCritical.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.length })),
        )}`,
      ).toHaveLength(0);

      unmount();
    }
  });

  it.each<BlockType>(["flipcard", "timeline", "table", "carousel", "tabs", "comparison"])(
    "renders %s inside a @container at 390px width",
    (type) => {
      const block = createDefaultBlock(type);
      const { container, unmount } = render(
        <div style={{ width: "390px" }} data-testid={`container-390-${type}`}>
          {renderContentBlock({ block })}
        </div>,
      );

      const cqWrapper = container.querySelector(".\\@container");
      expect(cqWrapper, `${type} should render a @container wrapper`).not.toBeNull();
      unmount();
    },
  );

  it("exercises inline editing for heading, paragraph, and quote blocks", () => {
    const onChange = vi.fn<(next: ContentBlock) => void>();
    const heading = ALL_BLOCK_DEFINITIONS.heading.createDefault();
    const paragraph = ALL_BLOCK_DEFINITIONS.paragraph.createDefault();
    const quote = { ...ALL_BLOCK_DEFINITIONS.quote.createDefault(), cite: "Security Handbook" };

    const { unmount } = render(
      <main>
        {renderContentBlock({ block: heading, isInlineEditable: true, onChange })}
        {renderContentBlock({ block: paragraph, isInlineEditable: true, onChange })}
        {renderContentBlock({ block: quote, isInlineEditable: true, onChange })}
      </main>,
    );

    // Heading inline edit + empty fallback + Enter
    fireEvent.click(screen.getByRole("heading", { name: heading.text }));
    const headingInput = screen.getByLabelText("Edit heading text");
    fireEvent.change(headingInput, { target: { value: "" } });
    fireEvent.keyDown(headingInput, { key: "Enter" });
    expect(onChange).toHaveBeenCalled();

    // Paragraph inline edit + Escape
    fireEvent.doubleClick(screen.getByText(/Write your paragraph here/i));
    const paraInput = screen.getByLabelText("Edit paragraph text");
    fireEvent.change(paraInput, { target: { value: "Edited body" } });
    fireEvent.keyDown(paraInput, { key: "Escape" });

    // Quote inline edit + blur
    fireEvent.click(screen.getByText(quote.text));
    const quoteInput = screen.getByLabelText("Edit quote text");
    fireEvent.change(quoteInput, { target: { value: "Updated quote" } });
    fireEvent.blur(quoteInput);
    expect(onChange).toHaveBeenCalled();

    unmount();
  });

  it("renders interactive, layout, and media variants with full keyboard and toggle states", () => {
    const heading3 = { ...ALL_BLOCK_DEFINITIONS.heading.createDefault(), level: 3 as const };
    const heading4 = { ...ALL_BLOCK_DEFINITIONS.heading.createDefault(), level: 4 as const };
    const numberedList = {
      ...ALL_BLOCK_DEFINITIONS.list.createDefault(),
      style: "numbered" as const,
    };
    const checklist = {
      ...ALL_BLOCK_DEFINITIONS.list.createDefault(),
      style: "checklist" as const,
    };
    const tipCallout = {
      ...ALL_BLOCK_DEFINITIONS.callout.createDefault(),
      variant: "tip" as const,
      title: "Helpful tip",
    };
    const warnCallout = {
      ...ALL_BLOCK_DEFINITIONS.callout.createDefault(),
      variant: "warning" as const,
    };
    const examCallout = {
      ...ALL_BLOCK_DEFINITIONS.callout.createDefault(),
      variant: "exam-tip" as const,
    };
    const codeNoCaption = {
      ...ALL_BLOCK_DEFINITIONS.code.createDefault(),
      caption: undefined,
    };
    const horizontalTimeline = {
      ...ALL_BLOCK_DEFINITIONS.timeline.createDefault(),
      orientation: "horizontal" as const,
    };
    const decorativeImage = {
      ...ALL_BLOCK_DEFINITIONS.image.createDefault(),
      decorative: true,
      alt: undefined,
      size: "full" as const,
      caption: "Full width visual",
    };
    const richVideo = {
      ...ALL_BLOCK_DEFINITIONS.video.createDefault(),
      caption: "Walkthrough",
      posterMediaId: "11111111-1111-4111-8111-111111111111",
      captionsMediaId: "22222222-2222-4222-8222-222222222222",
    };
    const tabs = ALL_BLOCK_DEFINITIONS.tabs.createDefault();
    const accordion = ALL_BLOCK_DEFINITIONS.accordion.createDefault();
    const carousel = {
      ...ALL_BLOCK_DEFINITIONS.carousel.createDefault(),
      slides: [
        {
          mediaId: "33333333-3333-4333-8333-333333333333",
          title: "Diagram",
          text: "First slide body",
        },
        { title: "Second", text: "Second slide body" },
      ],
    };
    const comparison3 = {
      ...ALL_BLOCK_DEFINITIONS.comparison.createDefault(),
      columns: [
        { title: "Col 1", points: ["P1"] },
        { title: "Col 2", points: ["P2"] },
        { title: "Col 3", points: ["P3"] },
      ],
    };

    const { container } = render(
      <main>
        {renderContentBlock({ block: heading3 })}
        {renderContentBlock({ block: heading4 })}
        {renderContentBlock({ block: numberedList })}
        {renderContentBlock({ block: checklist })}
        {renderContentBlock({ block: tipCallout })}
        {renderContentBlock({ block: warnCallout })}
        {renderContentBlock({ block: examCallout })}
        {renderContentBlock({ block: codeNoCaption })}
        {renderContentBlock({ block: horizontalTimeline })}
        {renderContentBlock({ block: decorativeImage })}
        {renderContentBlock({ block: richVideo })}
        {renderContentBlock({ block: tabs })}
        {renderContentBlock({ block: accordion })}
        {renderContentBlock({ block: carousel })}
        {renderContentBlock({ block: comparison3 })}
      </main>,
    );

    expect(container.querySelector("ol")?.tagName).toBe("OL");
    expect(container.querySelector("video")?.hasAttribute("poster")).toBe(true);
    expect(container.querySelector("track")).not.toBeNull();
    expect(screen.getByText("Helpful tip")).toBeInTheDocument();

    // Accordion toggle (starts open on index 0)
    const accBtn = screen.getByRole("button", { name: accordion.items[0]?.title ?? "" });
    expect(accBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(accBtn);
    expect(accBtn).toHaveAttribute("aria-expanded", "false");

    // Tabs Home / End / ArrowLeft
    const firstTab = screen.getByRole("tab", { name: tabs.items[0]?.label ?? "" });
    fireEvent.keyDown(firstTab, { key: "End" });
    expect(screen.getByRole("tab", { name: tabs.items[1]?.label ?? "" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.keyDown(firstTab, { key: "Home" });
    expect(firstTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(firstTab, { key: "ArrowLeft" });

    // Carousel dot click & ArrowLeft
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
    expect(screen.getByText("Slide 2 of 2")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("region", { name: "Slide carousel" }), {
      key: "ArrowLeft",
    });
    expect(screen.getByText("Slide 1 of 2")).toBeInTheDocument();
  });

  it("exercises all controls in every block EditorForm (inputs, selects, add, move, remove, pick media)", () => {
    for (const type of BLOCK_TYPES) {
      let block: ContentBlock = createDefaultBlock(type);
      if (block.type === "video") {
        block = {
          ...block,
          caption: "Caption",
          posterMediaId: "11111111-1111-4111-8111-111111111111",
          captionsMediaId: "22222222-2222-4222-8222-222222222222",
        };
      } else if (block.type === "carousel") {
        block = {
          ...block,
          slides: [
            { mediaId: "33333333-3333-4333-8333-333333333333", title: "A", text: "Slide A" },
            { title: "B", text: "Slide B" },
          ],
        };
      } else if (block.type === "list") {
        block = { ...block, items: ["One", "Two"] };
      } else if (block.type === "accordion") {
        block = {
          ...block,
          items: [
            { title: "Item 1", text: "Text 1" },
            { title: "Item 2", text: "Text 2" },
          ],
        };
      } else if (block.type === "table") {
        block = {
          ...block,
          header: ["H1", "H2"],
          rows: [
            ["R1C1", "R1C2"],
            ["R2C1", "R2C2"],
          ],
        };
      } else if (block.type === "comparison") {
        block = {
          ...block,
          columns: [
            { title: "A", points: ["P1", "P2"] },
            { title: "B", points: ["Q1", "Q2"] },
          ],
        };
      }

      const onChange = vi.fn<(next: ContentBlock) => void>();
      const onPickMedia = vi.fn(
        (req: {
          kind: MediaKindType;
          onPicked: (item: { id: string; altText: string | null }) => void;
        }) => {
          req.onPicked({ id: "99999999-9999-4999-8999-999999999999", altText: "Picked alt" });
        },
      );

      const { container, unmount } = render(
        <div>{renderContentBlockEditorForm({ block, onChange, onPickMedia })}</div>,
      );

      for (const el of Array.from(container.querySelectorAll("input, textarea, select"))) {
        if (el.tagName === "SELECT") {
          const selectEl = el as HTMLSelectElement;
          const altOption = Array.from(selectEl.options).find((o) => o.value !== selectEl.value);
          if (altOption) {
            fireEvent.change(selectEl, { target: { value: altOption.value } });
          }
        } else if (el instanceof HTMLInputElement && el.type === "checkbox") {
          fireEvent.click(el);
        } else {
          fireEvent.change(el, { target: { value: "Edited value" } });
        }
      }

      for (const btn of Array.from(container.querySelectorAll("button"))) {
        if (!btn.disabled) {
          fireEvent.click(btn);
        }
      }

      if (type !== "divider") {
        expect(onChange, `${type} EditorForm should call onChange`).toHaveBeenCalled();
      }
      unmount();
    }
  });

  it("validates schema bounds, media references, duplication, and error formatting", () => {
    const tabsDef = ALL_BLOCK_DEFINITIONS.tabs;
    expect(
      tabsDef.schema.safeParse({
        ...tabsDef.createDefault(),
        items: Array.from({ length: 7 }, (_, i) => ({ label: `T${i}`, text: `Body ${i}` })),
      }).success,
    ).toBe(false);

    const flipcardDef = ALL_BLOCK_DEFINITIONS.flipcard;
    expect(
      flipcardDef.schema.safeParse({
        ...flipcardDef.createDefault(),
        cards: Array.from({ length: 7 }, (_, i) => ({ front: `F${i}`, back: `B${i}` })),
      }).success,
    ).toBe(false);

    const scenarioDef = ALL_BLOCK_DEFINITIONS.scenario;
    expect(
      scenarioDef.schema.safeParse({
        ...scenarioDef.createDefault(),
        options: [{ text: "Only one", feedback: "Needs at least 2", correct: true }],
      }).success,
    ).toBe(false);

    const compDef = ALL_BLOCK_DEFINITIONS.comparison;
    expect(
      compDef.schema.safeParse({
        ...compDef.createDefault(),
        columns: Array.from({ length: 4 }, (_, i) => ({ title: `C${i}`, points: ["P"] })),
      }).success,
    ).toBe(false);

    const duped = duplicateContentBlock(ALL_BLOCK_DEFINITIONS.quote.createDefault());
    expect(duped.type).toBe("quote");

    const videoBlock = {
      ...ALL_BLOCK_DEFINITIONS.video.createDefault(),
      posterMediaId: "33333333-3333-4333-8333-333333333333",
      captionsMediaId: "44444444-4444-4444-8444-444444444444",
    };
    const audioBlock = ALL_BLOCK_DEFINITIONS.audio.createDefault();
    const carouselBlock = {
      ...ALL_BLOCK_DEFINITIONS.carousel.createDefault(),
      slides: [{ mediaId: "55555555-5555-4555-8555-555555555555", title: "S1", text: "Body" }],
    };

    const content = {
      title: "Lesson 1",
      blocks: [videoBlock, audioBlock, carouselBlock],
    };
    expect(collectContentMediaIds(content)).toHaveLength(5);
    expect(extractContentMediaReferences(content)).toHaveLength(5);

    const validMediaMap = new Map<string, { id: string; kind: MediaKindType }>([
      [videoBlock.mediaId, { id: videoBlock.mediaId, kind: "video" }],
      [videoBlock.posterMediaId, { id: videoBlock.posterMediaId, kind: "image" }],
      [videoBlock.captionsMediaId, { id: videoBlock.captionsMediaId, kind: "captions" }],
      [audioBlock.mediaId, { id: audioBlock.mediaId, kind: "audio" }],
      [
        "55555555-5555-4555-8555-555555555555",
        { id: "55555555-5555-4555-8555-555555555555", kind: "image" },
      ],
    ]);
    expect(validateLessonContentMediaReferences(content, validMediaMap).ok).toBe(true);

    // Wrong media kind mismatch
    const badKindMap = new Map(validMediaMap);
    badKindMap.set(audioBlock.mediaId, { id: audioBlock.mediaId, kind: "image" });
    const badResult = validateLessonContentMediaReferences(content, badKindMap);
    expect(badResult.ok).toBe(false);
    if (!badResult.ok) {
      expect(badResult.error).toMatch(/Block 2 \(audio\)/);
    }

    // Format top-level lesson title error
    const badTitleRaw = { title: "", blocks: [] };
    const titleParse = lessonContentSchema.safeParse(badTitleRaw);
    expect(titleParse.success).toBe(false);
    if (!titleParse.success) {
      const formatted = formatLessonContentValidationError(titleParse.error, badTitleRaw);
      expect(formatted.error).toMatch(/title/i);
    }
  });
});
