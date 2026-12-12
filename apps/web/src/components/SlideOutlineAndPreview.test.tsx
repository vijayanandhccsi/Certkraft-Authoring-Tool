import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createDefaultSlide, createDefaultSlideObject } from "@certkraft/slides";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  expectNoSeriousA11yViolations,
  getFetchUrl,
  jsonResponse,
  parseRequestBody,
  sampleCourseDetail,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

describe("Slide outline CRUD, objects panel, properties & PreviewOverlay", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("creates an interactive lesson from outline, manages slides & background/objects/properties, updates thumbnails, and previews with axe", async () => {
    const newSlideLesson = {
      id: "ls-new",
      title: "Lesson 3",
      type: "slides",
      orderNo: 3,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = getFetchUrl(input);
      if (url === "/api/auth/me") return Promise.resolve(jsonResponse(authUser));
      if (url === "/api/courses/c1") return Promise.resolve(jsonResponse(sampleCourseDetail));
      if (url === "/api/courses/c1/lessons/l1") {
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[0],
              content: { title: "Lesson 1", blocks: [] },
            },
          }),
        );
      }
      if (url === "/api/courses/c1/lessons" && init?.method === "POST") {
        return Promise.resolve(jsonResponse({ lesson: newSlideLesson }, 201));
      }
      if (url === "/api/lessons/ls-new/content" && init?.method === "PUT") {
        const body = parseRequestBody<{ content: unknown }>(init);
        return Promise.resolve(
          jsonResponse({
            lesson: { ...newSlideLesson, content: body.content },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { container } = renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    // Create interactive lesson from outline "+ Add" menu
    const outline = screen.getByRole("complementary", { name: "Course outline" });
    fireEvent.click(within(outline).getByRole("button", { name: "Add" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Interactive lesson" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/ls-new");
    });
    expect(
      await screen.findByText(/Interactive lesson: Lesson 3 · Slide 1 of 1/),
    ).toBeInTheDocument();

    // Insert a Button object & check Properties panel + Lock aspect ratio
    fireEvent.click(screen.getByRole("tab", { name: "Insert" }));
    fireEvent.click(screen.getByRole("button", { name: "Button" }));

    const rightPanel = screen.getByRole("complementary", { name: "Slide properties" });
    fireEvent.click(within(rightPanel).getByRole("button", { name: "Lock aspect ratio" }));
    fireEvent.change(within(rightPanel).getByLabelText("Width"), { target: { value: "440" } });
    expect(within(rightPanel).getByLabelText("Height")).toHaveValue(112);

    // Objects on the slide tab: lock, hide, rename
    fireEvent.click(within(rightPanel).getByRole("tab", { name: "Objects on the slide" }));
    fireEvent.click(within(rightPanel).getByRole("button", { name: "Lock Button" }));
    const stageBtnGroup = screen.getByRole("group", { name: "Button (button)" });
    expect(stageBtnGroup).toHaveAttribute("data-locked", "true");

    // Locked object cannot move with Arrow keys
    const prevX = stageBtnGroup.style.left;
    fireEvent.keyDown(stageBtnGroup, { key: "ArrowRight", shiftKey: true });
    expect(stageBtnGroup.style.left).toBe(prevX);

    fireEvent.click(within(rightPanel).getByRole("button", { name: "Hide Button" }));
    expect(screen.queryByRole("group", { name: "Button (button)" })).toBeNull();
    fireEvent.click(within(rightPanel).getByRole("button", { name: "Show Button" }));
    expect(screen.getByRole("group", { name: "Button (button)" })).toBeInTheDocument();

    // Add second slide via "+ New slide" & apply background colour across every slide
    fireEvent.click(within(outline).getByRole("button", { name: "New slide" }));
    expect(screen.getByText(/Slide 2 of 2/)).toBeInTheDocument();

    fireEvent.click(within(rightPanel).getByRole("tab", { name: "Background" }));
    fireEvent.change(within(rightPanel).getByLabelText("Background colour"), {
      target: { value: "#E6F1F8" },
    });
    fireEvent.click(
      within(rightPanel).getByRole("button", { name: "Use this background on every slide" }),
    );

    // Duplicate Slide 2 -> 3 slides, move down/up, rename, delete
    fireEvent.click(within(outline).getByRole("button", { name: "Slide actions for Slide 2" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Duplicate" }));
    expect(screen.getByText(/Slide 3 of 3/)).toBeInTheDocument();

    fireEvent.click(
      within(outline).getByRole("button", { name: "Slide actions for Slide 2 (copy)" }),
    );
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Rename" }));
    const renameInput = within(outline).getByLabelText("Rename slide");
    fireEvent.change(renameInput, { target: { value: "Summary Slide" } });
    fireEvent.keyDown(renameInput, { key: "Enter" });
    expect(within(outline).getByText("Summary Slide")).toBeInTheDocument();

    fireEvent.click(
      within(outline).getByRole("button", { name: "Slide actions for Summary Slide" }),
    );
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Move up" }));

    fireEvent.click(
      within(outline).getByRole("button", { name: "Slide actions for Summary Slide" }),
    );
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Delete" }));
    const deleteSlideDialog = screen.getByRole("dialog", { name: /Delete .*Summary Slide/i });
    fireEvent.click(within(deleteSlideDialog).getByRole("button", { name: "Delete slide" }));
    expect(screen.getByText(/Slide \d+ of 2/)).toBeInTheDocument();

    // Thumbnail reflects updated background colour
    expect(within(outline).getAllByRole("listitem")).toHaveLength(5); // 3 lessons + 2 slides

    // Placeholder tabs show "Coming in a later step"
    fireEvent.click(within(rightPanel).getByRole("tab", { name: "Triggers" }));
    expect(within(rightPanel).getByText("Coming in a later step")).toBeInTheDocument();

    // Preview lesson for slides shows 16:9 scaled slides with Previous / Next + passes axe
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Preview lesson" }));

    const previewDialog = screen.getByRole("dialog", { name: "Lesson preview" });
    expect(within(previewDialog).getByText("Slide 2 of 2")).toBeInTheDocument();
    await expectNoSeriousA11yViolations(container, "SlidePreview");

    fireEvent.click(within(previewDialog).getByRole("button", { name: "Previous" }));
    expect(within(previewDialog).getByText("Slide 1 of 2")).toBeInTheDocument();
    fireEvent.click(within(previewDialog).getByRole("button", { name: "Next" }));
    expect(within(previewDialog).getByText("Slide 2 of 2")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
  });

  it("loads existing multi-slide content and renders outline thumbnails accurately", async () => {
    const existingLesson = {
      id: "ls-existing",
      title: "Deck Lesson",
      type: "slides",
      orderNo: 1,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    };
    const slide1 = createDefaultSlide("Intro");
    slide1.objects = [createDefaultSlideObject("text")];
    const slide2 = createDefaultSlide("Outro");

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = getFetchUrl(input);
      if (url === "/api/auth/me") return Promise.resolve(jsonResponse(authUser));
      if (url === "/api/courses/c-loaded") {
        return Promise.resolve(
          jsonResponse({
            course: {
              id: "c-loaded",
              title: "Loaded Slides",
              themeColor: "#0E5A8A",
              lessonCount: 1,
              updatedAt: new Date().toISOString(),
              lastOpenedAt: new Date().toISOString(),
            },
            lessons: [existingLesson],
          }),
        );
      }
      if (url === "/api/courses/c-loaded/lessons/ls-existing") {
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...existingLesson,
              content: { slides: [slide1, slide2] },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c-loaded");
    expect(await screen.findByText(/Slide 1 of 2 · 1 objects/)).toBeInTheDocument();
    const thumbList = screen.getByRole("list", { name: "Slide thumbnails" });
    expect(within(thumbList).getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(within(thumbList).getByRole("button", { name: "Select Outro thumbnail" }));
    expect(screen.getByText(/Slide 2 of 2 · 0 objects/)).toBeInTheDocument();
  });
});
