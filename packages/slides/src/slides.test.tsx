import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  ALL_SLIDE_OBJECT_DEFINITIONS,
  collectSlidesMediaIds,
  createDefaultSlide,
  createDefaultSlideObject,
  createDefaultSlidesContent,
  duplicateSlide,
  duplicateSlideObject,
  formatSlidesValidationError,
  renderSlideObject,
  renderSlideObjectEditorForm,
  SHAPE_VARIANTS,
  slidesLessonContentSchema,
  validateSlidesMediaReferences,
  type SlideObject,
  type SlideObjectType,
} from "./index.js";

const OBJECT_TYPES = Object.keys(ALL_SLIDE_OBJECT_DEFINITIONS) as SlideObjectType[];

describe("@certkraft/slides schemas, objects & accessibility", () => {
  it("accepts defaults for all 4 object types and whole-slide content", () => {
    const content = createDefaultSlidesContent("Slide 1");
    content.slides[0]!.objects = OBJECT_TYPES.map((type) => createDefaultSlideObject(type));
    expect(slidesLessonContentSchema.safeParse(content).success).toBe(true);

    for (const variant of SHAPE_VARIANTS) {
      const shape = createDefaultSlideObject("shape", { shape: variant });
      expect(ALL_SLIDE_OBJECT_DEFINITIONS.shape.schema.safeParse(shape).success).toBe(true);
    }
  });

  it("rejects broken object values and produces plain-English whole-content errors", () => {
    const validText = createDefaultSlideObject("text");
    expect(
      ALL_SLIDE_OBJECT_DEFINITIONS.text.schema.safeParse({
        ...validText,
        fontSize: 4,
      }).success,
    ).toBe(false);

    expect(
      ALL_SLIDE_OBJECT_DEFINITIONS.text.schema.safeParse({
        ...validText,
        text: "   ",
      }).success,
    ).toBe(false);

    const validShape = createDefaultSlideObject("shape");
    expect(
      ALL_SLIDE_OBJECT_DEFINITIONS.shape.schema.safeParse({
        ...validShape,
        fill: "not-hex",
      }).success,
    ).toBe(false);

    const validImage = createDefaultSlideObject("image");
    expect(
      ALL_SLIDE_OBJECT_DEFINITIONS.image.schema.safeParse({
        ...validImage,
        mediaId: "bad-id",
      }).success,
    ).toBe(false);

    const validButton = createDefaultSlideObject("button");
    expect(
      ALL_SLIDE_OBJECT_DEFINITIONS.button.schema.safeParse({
        ...validButton,
        label: "",
      }).success,
    ).toBe(false);

    // Whole-content schema error on Slide 2, object 'Title' (text): fontSize
    const slide1 = createDefaultSlide("Slide 1");
    const slide2 = createDefaultSlide("Slide 2");
    const brokenTitle = {
      ...ALL_SLIDE_OBJECT_DEFINITIONS.text.createDefault(),
      name: "Title",
      fontSize: 500,
    };
    slide2.objects = [brokenTitle];
    const raw = { slides: [slide1, slide2] };
    const parsed = slidesLessonContentSchema.safeParse(raw);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const formatted = formatSlidesValidationError(parsed.error, raw);
      expect(formatted.error).toBe(
        "Slide 2, object 'Title' (text): fontSize must be between 8 and 200.",
      );
    }
  });

  it("extracts and validates media references for background and image objects", () => {
    const imgObj = createDefaultSlideObject("image");
    const slide = createDefaultSlide("Intro");
    const bgMediaId = "11111111-1111-4111-8111-111111111111";
    slide.background = { kind: "image", mediaId: bgMediaId, fit: "cover" };
    slide.objects = [imgObj];
    const content = { slides: [slide] };

    expect(collectSlidesMediaIds(content).size).toBe(2);

    const validMap = new Map<string, { id: string; kind: string }>([
      [bgMediaId, { id: bgMediaId, kind: "image" }],
      [
        (imgObj as { mediaId: string }).mediaId,
        { id: (imgObj as { mediaId: string }).mediaId, kind: "image" },
      ],
    ]);
    expect(validateSlidesMediaReferences(content, validMap).ok).toBe(true);

    const missingMap = new Map<string, { id: string; kind: string }>([
      [bgMediaId, { id: bgMediaId, kind: "image" }],
    ]);
    const res = validateSlidesMediaReferences(content, missingMap);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/Slide 1, object 'Picture' \(image\)/);
    }

    const wrongKindMap = new Map<string, { id: string; kind: string }>([
      [bgMediaId, { id: bgMediaId, kind: "audio" }],
    ]);
    const bgRes = validateSlidesMediaReferences(content, wrongKindMap);
    expect(bgRes.ok).toBe(false);
    if (!bgRes.ok) {
      expect(bgRes.error).toMatch(/Slide 1: background\.mediaId must reference an image file/);
    }
  });

  it("renders inline **bold** and *italic* text safely and clears optional text fill", () => {
    const richText = {
      ...ALL_SLIDE_OBJECT_DEFINITIONS.text.createDefault(),
      text: "Check **strong** and *emphasis* text",
      fill: "#E6F1F8",
    };
    const onChange = vi.fn<(next: SlideObject) => void>();
    render(
      <main>
        {renderSlideObject({ object: richText })}
        {renderSlideObjectEditorForm({ object: richText, onChange })}
      </main>,
    );

    expect(screen.getByText("strong").tagName).toBe("STRONG");
    expect(screen.getByText("emphasis").tagName).toBe("EM");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalled();
  });

  it("renders all objects cleanly, supports duplication and editor forms, and passes axe", async () => {
    for (const type of OBJECT_TYPES) {
      const obj = createDefaultSlideObject(type);
      const { container, unmount } = render(<main>{renderSlideObject({ object: obj })}</main>);

      const results = await axe(container, { rules: { "color-contrast": { enabled: false } } });
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(seriousOrCritical).toHaveLength(0);
      unmount();
    }

    // Exercise shape variants & inline text editing + forms
    const shapeObjects = SHAPE_VARIANTS.map((variant) =>
      createDefaultSlideObject("shape", { shape: variant }),
    );
    const textObj = createDefaultSlideObject("text");
    const onChange = vi.fn<(next: SlideObject) => void>();
    const onPickMedia = vi.fn();

    render(
      <main>
        {shapeObjects.map((s) => (
          <div key={s.id}>{renderSlideObject({ object: s })}</div>
        ))}
        {renderSlideObject({
          object: textObj,
          isInlineEditing: true,
          onChange,
          onFinishInlineEdit: vi.fn(),
        })}
        {OBJECT_TYPES.map((type) => {
          const sample = createDefaultSlideObject(type);
          return (
            <div key={`form-${type}`}>
              {renderSlideObjectEditorForm({ object: sample, onChange, onPickMedia })}
            </div>
          );
        })}
      </main>,
    );

    const editTextarea = screen.getByLabelText("Edit Text box text");
    fireEvent.change(editTextarea, { target: { value: "**Bold** headline" } });
    fireEvent.keyDown(editTextarea, { key: "Escape" });
    expect(onChange).toHaveBeenCalled();

    for (const el of Array.from(document.querySelectorAll("input, textarea, select"))) {
      if (el.tagName === "SELECT") {
        const selectEl = el as HTMLSelectElement;
        const nextOpt = Array.from(selectEl.options).find((o) => o.value !== selectEl.value);
        if (nextOpt) fireEvent.change(selectEl, { target: { value: nextOpt.value } });
      } else if (el instanceof HTMLInputElement && el.type === "number") {
        fireEvent.change(el, { target: { value: "24" } });
      } else if (el instanceof HTMLInputElement && el.type === "color") {
        fireEvent.change(el, { target: { value: "#2563EB" } });
      } else {
        fireEvent.change(el, { target: { value: "Updated" } });
      }
    }

    fireEvent.click(screen.getByRole("button", { name: "Replace image" }));
    expect(onPickMedia).toHaveBeenCalled();

    const dupObj = duplicateSlideObject(textObj);
    expect(dupObj.id).not.toBe(textObj.id);
    expect(dupObj.x).toBe(textObj.x + 20);

    const slide = createDefaultSlide("Intro");
    slide.objects = [textObj];
    const dupSlide = duplicateSlide(slide);
    expect(dupSlide.id).not.toBe(slide.id);
    expect(dupSlide.objects[0]!.id).not.toBe(textObj.id);
  });
});
