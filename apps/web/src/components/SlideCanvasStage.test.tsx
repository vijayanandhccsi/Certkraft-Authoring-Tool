import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createDefaultSlidesContent, STAGE_HEIGHT, STAGE_WIDTH } from "@certkraft/slides";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  expectNoSeriousA11yViolations,
  getFetchUrl,
  jsonResponse,
  parseRequestBody,
  sampleMedia,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

const slideCourseDetail = {
  course: {
    id: "c-slide",
    title: "Slide Craft Course",
    themeColor: "#0E5A8A",
    lessonCount: 1,
    updatedAt: new Date().toISOString(),
    lastOpenedAt: new Date().toISOString(),
  },
  lessons: [
    {
      id: "ls1",
      title: "Interactive Module 1",
      type: "slides",
      orderNo: 1,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    },
  ],
};

function setupSlidesFetch(initialContent = createDefaultSlidesContent("Slide 1")) {
  const savedContents: Array<{
    slides: Array<{
      objects: Array<{
        id: string;
        x: number;
        y: number;
        rotation: number;
        width: number;
        height: number;
        type: string;
      }>;
    }>;
  }> = [];

  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = getFetchUrl(input);
    if (url === "/api/auth/me") return Promise.resolve(jsonResponse(authUser));
    if (url === "/api/courses/c-slide") return Promise.resolve(jsonResponse(slideCourseDetail));
    if (url === "/api/courses/c-slide/lessons/ls1") {
      return Promise.resolve(
        jsonResponse({
          lesson: {
            ...slideCourseDetail.lessons[0],
            content: initialContent,
          },
        }),
      );
    }
    if (url.startsWith("/api/media?kind=image")) {
      return Promise.resolve(jsonResponse({ media: [sampleMedia[0]] }));
    }
    if (url === "/api/lessons/ls1/content" && init?.method === "PUT") {
      const parsed = parseRequestBody<{
        content: (typeof savedContents)[number];
      }>(init);
      savedContents.push(parsed.content);
      return Promise.resolve(
        jsonResponse({
          lesson: {
            ...slideCourseDetail.lessons[0],
            content: parsed.content,
          },
        }),
      );
    }
    return Promise.resolve(jsonResponse({}, 404));
  });

  return { savedContents };
}

describe("SlideCanvasStage editing, transforms, snapping, clipboard & undo", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("inserts all 4 object types centred, supports pointer move/resize/rotate, snapping guides, single undo step, and passes axe", async () => {
    const { savedContents } = setupSlidesFetch();
    const { container } = renderAppAt("/courses/c-slide");

    expect(await screen.findByTestId("slide-stage")).toBeInTheDocument();
    await expectNoSeriousA11yViolations(container, "SlideEditor");

    // Set Zoom to 100% so 1 client px == 1 stage px
    fireEvent.change(screen.getByLabelText("Stage zoom"), { target: { value: "100" } });
    expect(screen.getByTestId("slide-stage")).toHaveAttribute("data-scale", "1");

    // Insert all 4 object types from Insert ribbon
    fireEvent.click(screen.getByRole("tab", { name: "Insert" }));
    fireEvent.click(screen.getByRole("button", { name: "Text box" }));
    expect(screen.getByText(/1 objects/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Shape" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Ellipse" }));
    expect(screen.getByText(/2 objects/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Button" }));
    expect(screen.getByText(/3 objects/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Picture" }));
    const pickerDialog = await screen.findByRole("dialog", { name: "Choose image" });
    fireEvent.click(within(pickerDialog).getByRole("button", { name: "Select" }));
    expect(screen.getByText(/4 objects/)).toBeInTheDocument();

    // Multi-select via Shift+click, Escape clears
    const textGroup = screen.getByRole("group", { name: "Text box (text)" });
    const ellipseGroup = screen.getByRole("group", { name: "Ellipse (shape)" });
    expect(textGroup.style.left).toBe(`${Math.round((STAGE_WIDTH - 480) / 2)}px`);
    expect(textGroup.style.top).toBe(`${Math.round((STAGE_HEIGHT - 120) / 2)}px`);

    fireEvent.pointerDown(textGroup, { button: 0, clientX: 500, clientY: 320 });
    fireEvent.pointerUp(window, { clientX: 500, clientY: 320 });
    expect(textGroup).toHaveAttribute("data-selected", "true");

    fireEvent.pointerDown(ellipseGroup, { button: 0, shiftKey: true, clientX: 550, clientY: 320 });
    fireEvent.pointerUp(window, { clientX: 550, clientY: 320 });
    expect(textGroup).toHaveAttribute("data-selected", "true");
    expect(ellipseGroup).toHaveAttribute("data-selected", "true");

    // Escape clears selection; Marquee drag on empty stage selects objects inside box
    fireEvent.keyDown(screen.getByTestId("slide-canvas-viewport"), { key: "Escape" });
    expect(textGroup).toHaveAttribute("data-selected", "false");

    const stage = screen.getByTestId("slide-stage");
    fireEvent.pointerDown(stage, { button: 0, clientX: 350, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 900, clientY: 550 });
    expect(screen.getByTestId("marquee-selection-box")).toBeInTheDocument();
    fireEvent.pointerUp(window, { clientX: 900, clientY: 550 });
    expect(textGroup).toHaveAttribute("data-selected", "true");

    // Select single Text box -> move toward stage left edge (x=0) triggers pink snap guide, counts as 1 undo step
    fireEvent.pointerDown(textGroup, { button: 0, clientX: 450, clientY: 320 });
    fireEvent.pointerUp(window, { clientX: 450, clientY: 320 });
    const startLeft = textGroup.style.left;

    fireEvent.pointerDown(textGroup, { button: 0, clientX: 450, clientY: 320 });
    fireEvent.pointerMove(window, { clientX: 450 - 398, clientY: 340 });
    expect(screen.getByTestId("snap-guide-x")).toBeInTheDocument();
    fireEvent.pointerMove(window, { clientX: 450 - 300, clientY: 340 });
    fireEvent.pointerUp(window, { clientX: 450 - 300, clientY: 340 });
    expect(textGroup.style.left).toBe("100px");

    // Alt disables snapping near center/edges
    fireEvent.pointerDown(textGroup, { button: 0, clientX: 150, clientY: 340 });
    fireEvent.pointerMove(window, { clientX: 50, clientY: 340, altKey: true });
    expect(screen.queryByTestId("snap-guide-x")).toBeNull();
    fireEvent.pointerUp(window, { clientX: 50, clientY: 340, altKey: true });

    // Single Undo reverses the second drag, then first drag back to startLeft
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(textGroup.style.left).toBe("100px");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(textGroup.style.left).toBe(startLeft);

    // Arrow key nudges 1px, Shift+Arrow nudges 10px
    fireEvent.keyDown(textGroup, { key: "ArrowRight" });
    expect(textGroup.style.left).toBe("401px");
    fireEvent.keyDown(textGroup, { key: "ArrowRight", shiftKey: true });
    expect(textGroup.style.left).toBe("411px");

    // Resize SE handle with Shift aspect-ratio lock (480x120 -> 4:1; +40 width => 520x130)
    const seHandle = screen.getByRole("button", { name: "Resize bottom-right" });
    fireEvent.pointerDown(seHandle, { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { clientX: 140, clientY: 120, shiftKey: true });
    fireEvent.pointerUp(window, { clientX: 140, clientY: 120, shiftKey: true });
    expect(textGroup.style.width).toBe("520px");
    expect(textGroup.style.height).toBe("130px");

    // Rotate handle with Shift 15° snapping
    const rotateHandle = screen.getByTestId("rotate-handle");
    fireEvent.pointerDown(rotateHandle, { button: 0, clientX: 671, clientY: 250 });
    fireEvent.pointerMove(window, { clientX: 900, clientY: 365, shiftKey: true });
    fireEvent.pointerUp(window, { clientX: 900, clientY: 365, shiftKey: true });
    expect(textGroup.style.transform).toMatch(/rotate\(\d+deg\)/);

    // Wait >800ms for autosave
    await waitFor(
      () => {
        expect(savedContents.length).toBeGreaterThan(0);
      },
      { timeout: 2000 },
    );
  });

  it("supports inline text editing, copy/paste/duplicate, and z-order via right-click context menu", async () => {
    setupSlidesFetch();
    renderAppAt("/courses/c-slide");
    expect(await screen.findByTestId("slide-stage")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Insert" }));
    fireEvent.click(screen.getByRole("button", { name: "Text box" }));
    fireEvent.click(screen.getByRole("button", { name: "Button" }));

    const stage = screen.getByTestId("slide-stage");
    const textGroup = screen.getByRole("group", { name: "Text box (text)" });

    // Double-click text box to edit inline
    fireEvent.doubleClick(textGroup);
    const editArea = screen.getByLabelText("Edit Text box text");
    fireEvent.change(editArea, { target: { value: "Welcome Slide" } });
    fireEvent.blur(editArea);
    expect(within(stage).getByText("Welcome Slide")).toBeInTheDocument();

    // Right-click context menu: Bring to front & Duplicate & Copy/Paste
    fireEvent.contextMenu(textGroup, { clientX: 120, clientY: 120 });
    const ctxMenu = screen.getByRole("menu", { name: "Object actions" });
    fireEvent.click(within(ctxMenu).getByRole("menuitem", { name: "Bring to front" }));

    // Z-order puts Text box after Button in stage DOM
    const groups = within(stage).getAllByRole("group");
    expect(groups[groups.length - 1]).toBe(textGroup);

    // Copy + Paste and Ctrl+D duplicate
    const viewport = screen.getByTestId("slide-canvas-viewport");
    fireEvent.keyDown(viewport, { key: "c", ctrlKey: true });
    fireEvent.keyDown(viewport, { key: "v", ctrlKey: true });
    expect(screen.getByText(/3 objects/)).toBeInTheDocument();

    fireEvent.keyDown(viewport, { key: "d", ctrlKey: true });
    expect(screen.getByText(/4 objects/)).toBeInTheDocument();
  });
});
