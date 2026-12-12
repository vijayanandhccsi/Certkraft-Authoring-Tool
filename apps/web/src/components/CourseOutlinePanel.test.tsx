import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  emptyCourseDetail,
  getFetchUrl,
  jsonResponse,
  sampleCourseDetail,
  sampleCourses,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

describe("Editor ribbon & CourseOutlinePanel", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("supports keyboard navigation on ribbon tabs and File -> Course details rename", async () => {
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
      .mockResolvedValueOnce(
        jsonResponse({
          course: {
            ...sampleCourses[0],
            title: "Phishing Defense 101",
            themeColor: "#7C3AED",
          },
        }),
      );

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    const fileTab = screen.getByRole("tab", { name: "File" });
    fileTab.focus();
    fireEvent.keyDown(fileTab, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Home" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Coming in a later step")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("tab", { name: "Home" }), { key: "ArrowLeft" });
    expect(fileTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "Course details" }));
    const dialog = screen.getByRole("dialog", { name: "Course details" });
    const titleInput = within(dialog).getByLabelText("Course title");
    fireEvent.change(titleInput, { target: { value: "Phishing Defense 101" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Violet" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Course details" })).not.toBeInTheDocument();
    });
    expect(screen.getByText("Phishing Defense 101")).toBeInTheDocument();
  });

  it("adds, renames, moves, enforces edge move bounds, and selects neighbour when deleting active lesson", async () => {
    const newLesson = {
      id: "l3",
      title: "Lesson 3",
      type: "content",
      orderNo: 3,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    };

    const reorderedLessons = [
      { ...sampleCourseDetail.lessons[1]!, orderNo: 1 },
      { ...sampleCourseDetail.lessons[0]!, orderNo: 2 },
      newLesson,
    ];

    const afterDeleteLessons = [
      { ...reorderedLessons[0]!, orderNo: 1 },
      { ...reorderedLessons[2]!, orderNo: 2 },
    ];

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
      if (url === "/api/courses/c1/lessons/l2") {
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[1],
              content: { title: "Inspecting Headers", blocks: [] },
            },
          }),
        );
      }
      if (url === "/api/courses/c1/lessons" && init?.method === "POST") {
        return Promise.resolve(jsonResponse({ lesson: newLesson }, 201));
      }
      if (url === "/api/lessons/l3" && init?.method === "PATCH") {
        return Promise.resolve(
          jsonResponse({ lesson: { ...newLesson, title: "Final Quiz Intro" } }),
        );
      }
      if (url === "/api/courses/c1/lessons/order" && init?.method === "PUT") {
        return Promise.resolve(jsonResponse({ lessons: reorderedLessons }));
      }
      if (url === "/api/lessons/l1" && init?.method === "DELETE") {
        return Promise.resolve(jsonResponse({ lessons: afterDeleteLessons }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    const outline = screen.getByRole("complementary", { name: "Course outline" });

    // Edge check: Lesson 1 at top cannot move up; Lesson 2 at bottom cannot move down
    fireEvent.click(within(outline).getByRole("button", { name: "Lesson actions for Lesson 1" }));
    expect(within(outline).getByRole("menuitem", { name: "Move up" })).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });

    fireEvent.click(
      within(outline).getByRole("button", { name: "Lesson actions for Inspecting Headers" }),
    );
    expect(within(outline).getByRole("menuitem", { name: "Move down" })).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });

    // Select lesson 2 updates URL and right panel
    fireEvent.click(
      within(outline).getByRole("button", { name: /^Lesson 2\s+Inspecting Headers$/i }),
    );
    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l2");
    });
    expect(screen.getByRole("heading", { name: "Inspecting Headers" })).toBeInTheDocument();
    expect(screen.getByLabelText("Lesson title")).toHaveValue("Inspecting Headers");
    expect(screen.getByLabelText("Hide this lesson from learners")).toBeChecked();
    expect(screen.getByLabelText("Learners can leave this lesson")).toHaveValue("after_all_blocks");

    // Add content lesson -> URL becomes /l3
    fireEvent.click(within(outline).getByRole("button", { name: "Add" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Content lesson" }));
    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l3");
    });

    // Rename Lesson 3
    fireEvent.click(within(outline).getByRole("button", { name: "Lesson actions for Lesson 3" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Rename" }));
    const renameInput = within(outline).getByLabelText("Rename lesson");
    fireEvent.change(renameInput, { target: { value: "Final Quiz Intro" } });
    fireEvent.keyDown(renameInput, { key: "Enter" });
    expect(await screen.findByRole("heading", { name: "Final Quiz Intro" })).toBeInTheDocument();

    // Move Lesson 1 down (top -> index 1)
    fireEvent.click(within(outline).getByRole("button", { name: "Lesson actions for Lesson 1" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Move down" }));
    await waitFor(() => {
      const items = within(outline).getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("Inspecting Headers");
    });

    // Select Lesson 1 (currently middle item l1, orderNo 2), delete it, verify URL syncs to neighbour (l3)
    fireEvent.click(within(outline).getByRole("button", { name: /Lesson 2\s*Lesson 1/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l1");
    });

    fireEvent.click(within(outline).getByRole("button", { name: "Lesson actions for Lesson 1" }));
    fireEvent.click(within(outline).getByRole("menuitem", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", { name: /Delete .*Lesson 1.*\?/i });
    fireEvent.click(within(deleteDialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l3");
    });
    expect(within(outline).getAllByRole("listitem")).toHaveLength(2);
  });

  it("renders empty course state and adds first content lesson", async () => {
    const firstLesson = {
      id: "l-new",
      title: "Lesson 1",
      type: "content",
      orderNo: 1,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    };

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse(emptyCourseDetail))
      .mockResolvedValueOnce(jsonResponse({ lesson: firstLesson }, 201));

    renderAppAt("/courses/c-empty");
    expect(
      await screen.findByRole("heading", { name: "This course has no lessons yet" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add content lesson" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c-empty/lessons/l-new");
    });
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();
  });
});
