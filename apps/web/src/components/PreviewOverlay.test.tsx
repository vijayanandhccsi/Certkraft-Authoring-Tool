import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  expectNoSeriousA11yViolations,
  getFetchUrl,
  jsonResponse,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

const previewCourseDetail = {
  course: {
    id: "c-prev",
    title: "Network Security Essentials",
    themeColor: "#0E5A8A",
    lessonCount: 3,
    updatedAt: new Date().toISOString(),
    lastOpenedAt: new Date().toISOString(),
  },
  lessons: [
    {
      id: "lp1",
      title: "Scroll Gated Lesson",
      type: "content",
      orderNo: 1,
      authorNotes: null,
      hidden: false,
      nextButton: "after_all_blocks",
    },
    {
      id: "lp-hidden",
      title: "Draft Hidden Lesson",
      type: "content",
      orderNo: 2,
      authorNotes: null,
      hidden: true,
      nextButton: "always",
    },
    {
      id: "lp3",
      title: "Final Lesson",
      type: "content",
      orderNo: 3,
      authorNotes: null,
      hidden: false,
      nextButton: "hidden",
    },
  ],
};

function setupPreviewFetch() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = getFetchUrl(input);
    if (url === "/api/auth/me") {
      return Promise.resolve(jsonResponse(authUser));
    }
    if (url === "/api/courses/c-prev") {
      return Promise.resolve(jsonResponse(previewCourseDetail));
    }
    if (url === "/api/courses/c-prev/lessons/lp1") {
      return Promise.resolve(
        jsonResponse({
          lesson: {
            ...previewCourseDetail.lessons[0],
            content: {
              title: "Scroll Gated Lesson",
              blocks: [
                {
                  id: "44444444-4444-4444-8444-444444444441",
                  type: "flipcard",
                  cards: [{ front: "Zero Trust", back: "Never trust, always verify." }],
                },
              ],
            },
          },
        }),
      );
    }
    if (url === "/api/courses/c-prev/lessons/lp3") {
      return Promise.resolve(
        jsonResponse({
          lesson: {
            ...previewCourseDetail.lessons[2],
            content: {
              title: "Final Lesson",
              blocks: [
                {
                  id: "44444444-4444-4444-8444-444444444442",
                  type: "paragraph",
                  text: "You finished the visible lessons.",
                },
              ],
            },
          },
        }),
      );
    }
    return Promise.resolve(jsonResponse({}, 404));
  });
}

describe("PreviewOverlay & course player", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("opens and closes lesson preview, switches device width, enforces after_all_blocks, and passes axe", async () => {
    setupPreviewFetch();
    const { container } = renderAppAt("/courses/c-prev");
    expect(await screen.findByRole("heading", { name: "Scroll Gated Lesson" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Zero Trust/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Mobile 390" }));
    fireEvent.click(screen.getByRole("button", { name: "Preview lesson" }));

    const dialog = screen.getByRole("dialog", { name: "Lesson preview" });
    expect(within(dialog).getByTestId("preview-viewport-frame")).toHaveAttribute(
      "data-device-width",
      "mobile",
    );

    await expectNoSeriousA11yViolations(container, "PreviewOverlay (Lesson)");

    const previewCard = within(dialog).getByRole("button", { name: /Zero Trust/i });
    fireEvent.click(previewCard);
    expect(within(dialog).getByText("Never trust, always verify.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "768" }));
    expect(within(dialog).getByTestId("preview-viewport-frame")).toHaveAttribute(
      "data-device-width",
      "tablet",
    );

    const nextBtn = within(dialog).getByRole("button", { name: "Next" });
    expect(nextBtn).toBeDisabled();

    const scrollBox = within(dialog).getByTestId("preview-scroll-container");
    Object.defineProperty(scrollBox, "scrollHeight", { value: 800, configurable: true });
    Object.defineProperty(scrollBox, "clientHeight", { value: 400, configurable: true });
    Object.defineProperty(scrollBox, "scrollTop", {
      value: 400,
      writable: true,
      configurable: true,
    });
    fireEvent.scroll(scrollBox);
    expect(nextBtn).toBeEnabled();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Lesson preview" })).toBeNull();
  });

  it("skips hidden lessons in Preview course, navigates Previous/Next, respects hidden nextButton, and passes axe", async () => {
    setupPreviewFetch();
    const { container } = renderAppAt("/courses/c-prev");
    expect(await screen.findByRole("heading", { name: "Scroll Gated Lesson" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    fireEvent.click(screen.getByRole("button", { name: "Preview course" }));

    const dialog = screen.getByRole("dialog", { name: "Course preview" });
    const nav = within(dialog).getByRole("navigation", { name: "Lesson sequence" });
    expect(within(nav).getByText("Scroll Gated Lesson")).toBeInTheDocument();
    expect(within(nav).getByText("Final Lesson")).toBeInTheDocument();
    expect(within(nav).queryByText("Draft Hidden Lesson")).toBeNull();

    await expectNoSeriousA11yViolations(container, "PreviewOverlay (Course)");

    const scrollBox = within(dialog).getByTestId("preview-scroll-container");
    Object.defineProperty(scrollBox, "scrollHeight", { value: 600, configurable: true });
    Object.defineProperty(scrollBox, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(scrollBox, "scrollTop", {
      value: 300,
      writable: true,
      configurable: true,
    });
    fireEvent.scroll(scrollBox);

    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(
      await within(dialog).findByRole("heading", { name: "Final Lesson" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("You finished the visible lessons.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Finish" })).toBeNull();

    fireEvent.click(within(dialog).getByRole("button", { name: "Previous" }));
    expect(
      within(dialog).getByRole("heading", { name: "Scroll Gated Lesson" }),
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Course preview" })).toBeNull();
  });
});
