import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  ALL_BLOCK_DEFINITIONS,
  accordionBlockDefinition,
  audioBlockDefinition,
  calloutBlockDefinition,
  carouselBlockDefinition,
  codeBlockDefinition,
  comparisonBlockDefinition,
  createDefaultBlock,
  dividerBlockDefinition,
  flipcardBlockDefinition,
  formatLessonContentValidationError,
  headingBlockDefinition,
  imageBlockDefinition,
  lessonContentSchema,
  listBlockDefinition,
  paragraphBlockDefinition,
  quoteBlockDefinition,
  renderContentBlock,
  renderInlineFormattedText,
  scenarioBlockDefinition,
  tableBlockDefinition,
  tabsBlockDefinition,
  timelineBlockDefinition,
  validateLessonContentMediaReferences,
  videoBlockDefinition,
  type BlockType,
} from "./index.js";

describe("@certkraft/blocks schemas", () => {
  const blockTypes = Object.keys(ALL_BLOCK_DEFINITIONS) as BlockType[];

  it("every block schema accepts its default value", () => {
    for (const type of blockTypes) {
      const def = ALL_BLOCK_DEFINITIONS[type];
      const sample = createDefaultBlock(type);
      const parsed = def.schema.safeParse(sample);
      expect(parsed.success).toBe(true);
    }
  });

  it("rejects broken examples for each block type", () => {
    expect(
      headingBlockDefinition.schema.safeParse({
        ...headingBlockDefinition.createDefault(),
        text: "   ",
        level: 6,
      }).success,
    ).toBe(false);

    expect(
      paragraphBlockDefinition.schema.safeParse({
        ...paragraphBlockDefinition.createDefault(),
        text: "",
      }).success,
    ).toBe(false);

    expect(
      listBlockDefinition.schema.safeParse({
        ...listBlockDefinition.createDefault(),
        items: [],
      }).success,
    ).toBe(false);

    expect(
      calloutBlockDefinition.schema.safeParse({
        ...calloutBlockDefinition.createDefault(),
        variant: "invalid",
      }).success,
    ).toBe(false);

    expect(
      quoteBlockDefinition.schema.safeParse({
        ...quoteBlockDefinition.createDefault(),
        text: "",
      }).success,
    ).toBe(false);

    expect(
      codeBlockDefinition.schema.safeParse({
        ...codeBlockDefinition.createDefault(),
        language: "",
      }).success,
    ).toBe(false);

    expect(
      dividerBlockDefinition.schema.safeParse({
        id: "not-a-uuid",
        type: "divider",
      }).success,
    ).toBe(false);

    expect(
      accordionBlockDefinition.schema.safeParse({
        ...accordionBlockDefinition.createDefault(),
        items: [{ title: "", text: "Body" }],
      }).success,
    ).toBe(false);

    expect(
      imageBlockDefinition.schema.safeParse({
        ...imageBlockDefinition.createDefault(),
        alt: "  ",
        decorative: false,
      }).success,
    ).toBe(false);

    expect(
      imageBlockDefinition.schema.safeParse({
        ...imageBlockDefinition.createDefault(),
        alt: undefined,
        decorative: true,
      }).success,
    ).toBe(true);

    expect(
      videoBlockDefinition.schema.safeParse({
        ...videoBlockDefinition.createDefault(),
        mediaId: "not-a-uuid",
      }).success,
    ).toBe(false);

    expect(
      audioBlockDefinition.schema.safeParse({
        ...audioBlockDefinition.createDefault(),
        role: "invalid-role",
      }).success,
    ).toBe(false);

    expect(
      tabsBlockDefinition.schema.safeParse({
        ...tabsBlockDefinition.createDefault(),
        items: [{ label: "Only 1", text: "Needs at least 2" }],
      }).success,
    ).toBe(false);

    expect(
      flipcardBlockDefinition.schema.safeParse({
        ...flipcardBlockDefinition.createDefault(),
        cards: [],
      }).success,
    ).toBe(false);

    expect(
      timelineBlockDefinition.schema.safeParse({
        ...timelineBlockDefinition.createDefault(),
        steps: [],
      }).success,
    ).toBe(false);

    expect(
      tableBlockDefinition.schema.safeParse({
        ...tableBlockDefinition.createDefault(),
        rows: [["only-one-cell"]],
      }).success,
    ).toBe(false);

    expect(
      comparisonBlockDefinition.schema.safeParse({
        ...comparisonBlockDefinition.createDefault(),
        columns: [{ title: "Only one", points: ["Point"] }],
      }).success,
    ).toBe(false);

    expect(
      carouselBlockDefinition.schema.safeParse({
        ...carouselBlockDefinition.createDefault(),
        slides: [],
      }).success,
    ).toBe(false);

    expect(
      scenarioBlockDefinition.schema.safeParse({
        ...scenarioBlockDefinition.createDefault(),
        options: [{ text: "Single", feedback: "Needs >= 2", correct: true }],
      }).success,
    ).toBe(false);
  });

  it("handles tabs keyboard, flipcard toggle, carousel navigation, scenario reset, and table formatting", () => {
    const tabsBlock = tabsBlockDefinition.createDefault();
    const flipcardBlock = flipcardBlockDefinition.createDefault();
    const carouselBlock = carouselBlockDefinition.createDefault();
    const scenarioBlock = scenarioBlockDefinition.createDefault();
    const tableBlock = tableBlockDefinition.createDefault();

    render(
      <div>
        {renderContentBlock({ block: tabsBlock })}
        {renderContentBlock({ block: flipcardBlock })}
        {renderContentBlock({ block: carouselBlock })}
        {renderContentBlock({ block: scenarioBlock })}
        {renderContentBlock({ block: tableBlock })}
      </div>,
    );

    // Tabs keyboard navigation
    const firstTab = screen.getByRole("tab", { name: "Overview" });
    fireEvent.keyDown(firstTab, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Details" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Compare how it behaves in real scenarios.")).toBeInTheDocument();

    // Flipcard toggle
    const firstCard = screen.getByRole("button", { name: /CIA Triad/i });
    expect(firstCard).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(firstCard);
    expect(firstCard).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Confidentiality, Integrity, and Availability.")).toBeInTheDocument();

    // Carousel navigation
    expect(screen.getByText("Slide 1 of 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByText("Slide 2 of 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByText("Slide 1 of 2")).toBeInTheDocument();
    const carouselRegion = screen.getByRole("region", { name: "Slide carousel" });
    fireEvent.keyDown(carouselRegion, { key: "ArrowRight" });
    expect(screen.getByText("Slide 2 of 2")).toBeInTheDocument();

    // Scenario feedback & Try again reset
    const firstChoice = screen.getByRole("button", {
      name: /Click the link quickly/i,
    });
    fireEvent.click(firstChoice);
    expect(screen.getByText(/common phishing indicator/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByText(/common phishing indicator/i)).toBeNull();

    // Table inline formatting
    expect(screen.getByText("HTTPS").tagName).toBe("STRONG");
    expect(screen.getByText("443").tagName).toBe("CODE");
  });

  it("validates referenced media IDs and media block rendering", () => {
    const imgBlock = {
      ...imageBlockDefinition.createDefault(),
      alt: "Network topology",
    };
    const audioBlock = {
      ...audioBlockDefinition.createDefault(),
      transcript: "Spoken walkthrough transcript.",
    };

    const { container } = render(
      <div>
        {renderContentBlock({ block: imgBlock })}
        {renderContentBlock({ block: audioBlock })}
      </div>,
    );

    const imgEl = screen.getByRole("img", { name: "Network topology" });
    expect(imgEl).toHaveAttribute("loading", "lazy");
    expect(screen.getByText("Alt: Network topology")).toBeInTheDocument();

    const transcriptBtn = screen.getByRole("button", { name: "Transcript" });
    expect(screen.queryByText("Spoken walkthrough transcript.")).toBeNull();
    fireEvent.click(transcriptBtn);
    expect(screen.getByText("Spoken walkthrough transcript.")).toBeInTheDocument();

    const videoEl = container.querySelector("audio");
    expect(videoEl).not.toBeNull();
    expect(videoEl?.hasAttribute("autoplay")).toBe(false);

    const missingResult = validateLessonContentMediaReferences(
      { title: "Lesson 1", blocks: [imgBlock] },
      new Map(),
    );
    expect(missingResult.ok).toBe(false);
    if (!missingResult.ok) {
      expect(missingResult.error).toMatch(/Block 1 \(image\)/);
    }
  });

  it("formats lesson content validation errors with 1-based block index, type, and field", () => {
    const raw = {
      title: "Lesson 1",
      blocks: [
        createDefaultBlock("heading"),
        createDefaultBlock("paragraph"),
        {
          id: createDefaultBlock("callout").id,
          type: "callout",
          variant: "info",
        },
      ],
    };

    const result = lessonContentSchema.safeParse(raw);
    expect(result.success).toBe(false);
    if (!result.success) {
      const formatted = formatLessonContentValidationError(result.error, raw);
      expect(formatted.error).toBe("Block 3 (callout): text is required.");
    }
  });
});

describe("renderInlineFormattedText", () => {
  it("renders bold, italic, and inline code safely", () => {
    const { container } = render(
      <p>{renderInlineFormattedText("Use **strong text**, *emphasis*, and `ipconfig`.")}</p>,
    );

    expect(screen.getByText("strong text").tagName).toBe("STRONG");
    expect(screen.getByText("emphasis").tagName).toBe("EM");
    expect(screen.getByText("ipconfig").tagName).toBe("CODE");
    expect(container.querySelector("p")?.textContent).toBe(
      "Use strong text, emphasis, and ipconfig.",
    );
  });

  it("escapes HTML tags instead of rendering raw HTML", () => {
    const xss = '<script>alert("xss")</script> & <img src=x onerror=alert(1)>';
    const { container } = render(<p>{renderInlineFormattedText(xss)}</p>);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("p")?.textContent).toBe(xss);
  });
});
