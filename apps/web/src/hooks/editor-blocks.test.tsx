import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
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

describe("Editor blocks, autosave & undo/redo", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("debounces lesson metadata autosave, rolls back with Retry on failure, and passes editor axe", async () => {
    let resolvePatch: (value: Response) => void = () => {};
    const deferredPatch = new Promise<Response>((resolve) => {
      resolvePatch = resolve;
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse(sampleCourseDetail))
      .mockResolvedValueOnce(
        jsonResponse({
          lesson: {
            ...sampleCourseDetail.lessons[0],
            content: { title: "Lesson 1", blocks: [] },
          },
        }),
      )
      .mockReturnValueOnce(deferredPatch)
      .mockResolvedValueOnce(jsonResponse({ error: "Save failed" }, 500))
      .mockResolvedValueOnce(
        jsonResponse({
          lesson: {
            ...sampleCourseDetail.lessons[0]!,
            authorNotes: "Saved note after retry",
          },
        }),
      );

    const { container } = renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    await expectNoSeriousA11yViolations(container, "CourseEditorPage");

    fireEvent.click(screen.getByLabelText("Hide this lesson from learners"));
    expect(screen.getAllByText("Saving…").length).toBeGreaterThan(0);

    resolvePatch(
      jsonResponse({
        lesson: { ...sampleCourseDetail.lessons[0]!, hidden: true },
      }),
    );

    await waitFor(() => {
      expect(screen.getAllByText("All changes saved").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: /Author notes \(not published\)/i }));
    const notesTextarea = screen.getByLabelText("Author notes (not published)");
    fireEvent.change(notesTextarea, { target: { value: "Saved note after retry" } });

    await waitFor(
      () => {
        expect(screen.getAllByText("Retry").length).toBeGreaterThan(0);
      },
      { timeout: 1500 },
    );
    expect(notesTextarea).toHaveValue("");
    expect(screen.getByRole("alert")).toHaveTextContent(/Rolled back/i);

    const retryBtn = screen.getAllByRole("button", { name: "Retry" })[0]!;
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getAllByText("All changes saved").length).toBeGreaterThan(0);
    });
    expect(notesTextarea).toHaveValue("Saved note after retry");
  });

  it("restores last saved lesson title and does not save empty title on blur", async () => {
    const patchCalls: Array<string> = [];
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
      if (url.startsWith("/api/lessons/") && init?.method === "PATCH") {
        patchCalls.push(url);
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    const titleInput = screen.getByLabelText("Lesson title");
    fireEvent.change(titleInput, { target: { value: "   " } });
    fireEvent.blur(titleInput);

    expect(titleInput).toHaveValue("Lesson 1");
    expect(screen.getByText("A lesson needs a title.")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 700));
    expect(patchCalls).toHaveLength(0);
  });

  it("adds all 8 text/layout block types via Add block picker and Insert ribbon tab", async () => {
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
      if (url === "/api/lessons/l1/content" && init?.method === "PUT") {
        const parsed = parseRequestBody<{ content: unknown }>(init);
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[0],
              content: parsed.content,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /Quizzes & Assessments/i })).toHaveAttribute(
      "title",
      "Coming soon",
    );

    for (const label of ["Heading", "Paragraph", "List", "Quote"]) {
      fireEvent.click(screen.getByRole("button", { name: "Add block" }));
      const picker = screen.getByRole("dialog", { name: "Choose block type" });
      if (label === "Quote") {
        const search = within(picker).getByLabelText("Search blocks");
        fireEvent.change(search, { target: { value: "quote" } });
        expect(within(picker).queryByRole("button", { name: /^Heading/i })).toBeNull();
      }
      fireEvent.click(
        within(picker).getByRole("button", { name: new RegExp(`^${label}\\b`, "i") }),
      );
    }

    fireEvent.click(screen.getByRole("tab", { name: "Insert" }));
    const insertPanel = screen.getByRole("tabpanel", { name: "Insert" });
    for (const label of ["Callout", "Code", "Divider", "Accordion"]) {
      fireEvent.click(within(insertPanel).getByRole("button", { name: label }));
    }

    expect(screen.getByText(/Blocks: 8/)).toBeInTheDocument();
  });

  it("edits blocks in the right panel, edits inline, and skips autosave when a required field is empty", async () => {
    const putCount: number[] = [];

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
      if (url === "/api/lessons/l1/content" && init?.method === "PUT") {
        putCount.push(1);
        const parsed = parseRequestBody<{ content: unknown }>(init);
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[0],
              content: parsed.content,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    // Add Heading -> clearing required text prevents autosave until restored
    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Heading\b/i }));
    const headingText = screen.getByLabelText("Heading text");
    fireEvent.change(headingText, { target: { value: "   " } });
    await new Promise((r) => setTimeout(r, 900));
    expect(putCount).toHaveLength(0);

    fireEvent.change(headingText, { target: { value: "Section heading" } });
    fireEvent.click(screen.getByRole("heading", { name: "Section heading" }));
    const headingInline = screen.getByLabelText("Edit heading text");
    fireEvent.change(headingInline, { target: { value: "Inline Heading Title" } });
    fireEvent.blur(headingInline);
    expect(screen.getByRole("heading", { name: "Inline Heading Title" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Paragraph\b/i }));
    const panelParaInput = screen.getByLabelText("Paragraph text");
    fireEvent.change(panelParaInput, {
      target: { value: "Use **bold** and *italic* and `ping`." },
    });
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByText("italic").tagName).toBe("EM");
    expect(screen.getByText("ping").tagName).toBe("CODE");

    fireEvent.click(screen.getByText("bold").closest("p")!);
    const paraInline = screen.getByLabelText("Edit paragraph text");
    fireEvent.change(paraInline, { target: { value: "Updated inline paragraph." } });
    fireEvent.blur(paraInline);
    expect(
      within(screen.getByRole("main")).getByText("Updated inline paragraph."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Quote\b/i }));
    fireEvent.click(
      within(screen.getByRole("main")).getByText("Security is a process, not a product."),
    );
    const quoteInline = screen.getByLabelText("Edit quote text");
    fireEvent.change(quoteInline, { target: { value: "Zero trust means verify explicitly." } });
    fireEvent.blur(quoteInline);
    expect(
      within(screen.getByRole("main")).getByText("Zero trust means verify explicitly."),
    ).toBeInTheDocument();
  });

  it("supports toolbar actions, keyboard shortcuts, multi-step undo/redo, and 800ms autosave", async () => {
    const savedBodies: Array<{ content: { blocks: Array<{ type: string }> } }> = [];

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
      if (url === "/api/lessons/l1/content" && init?.method === "PUT") {
        const parsed = parseRequestBody<{
          content: { blocks: Array<{ type: string }> };
        }>(init);
        savedBodies.push(parsed);
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[0],
              content: parsed.content,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    // 3 edits: add Heading, Paragraph, Divider
    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Heading\b/i }));
    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Paragraph\b/i }));
    expect(screen.getByText(/Blocks: 2/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Insert block after block 1" }));
    fireEvent.click(screen.getByRole("button", { name: /^Divider\b/i }));
    expect(screen.getByText(/Blocks: 3/)).toBeInTheDocument();

    const dividerRegion = screen.getByRole("region", { name: "Divider block 2" });
    fireEvent.keyDown(dividerRegion, { key: "ArrowUp", altKey: true });
    expect(screen.getByRole("region", { name: "Divider block 1" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Duplicate Heading block 2" }));
    expect(screen.getByText(/Blocks: 4/)).toBeInTheDocument();

    const dupHeadingRegion = screen.getByRole("region", { name: "Heading block 3" });
    fireEvent.keyDown(dupHeadingRegion, { key: "Delete" });
    const confirmDialog = screen.getByRole("dialog", { name: "Delete this block?" });
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Delete block" }));
    expect(screen.getByText(/Blocks: 3/)).toBeInTheDocument();

    // Multi-step Ctrl+Z undo x3, then Ctrl+Y redo x2
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(screen.getByText(/Blocks: 4/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(screen.getByText(/Blocks: 3/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(screen.getByRole("region", { name: "Divider block 2" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(screen.getByRole("region", { name: "Divider block 1" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(screen.getByText(/Blocks: 4/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(screen.getByText(/Blocks: 3/)).toBeInTheDocument();

    await waitFor(
      () => {
        expect(savedBodies.length).toBeGreaterThan(0);
      },
      { timeout: 2000 },
    );
    expect(savedBodies[savedBodies.length - 1]?.content.blocks.map((b) => b.type)).toEqual([
      "divider",
      "heading",
      "paragraph",
    ]);
  });
});
