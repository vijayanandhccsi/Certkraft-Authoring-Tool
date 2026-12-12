import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authUser, expectNoSeriousA11yViolations, jsonResponse } from "../test/fixtures";
import { renderAppAt } from "../test/render";

describe("NewCourseDialog", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("opens from triggers, validates empty title, handles Escape & server error, creates course, and passes axe", async () => {
    const createdDetail = {
      course: {
        id: "new-course-1",
        title: "CCNA: Network fundamentals",
        themeColor: "#2563EB",
        lessonCount: 1,
        updatedAt: new Date().toISOString(),
        lastOpenedAt: new Date().toISOString(),
      },
      lessons: [
        {
          id: "lesson-1",
          title: "Lesson 1",
          type: "content",
          orderNo: 1,
          authorNotes: null,
          hidden: false,
          nextButton: "course_default",
        },
      ],
    };

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse({ courses: [] }))
      .mockResolvedValueOnce(jsonResponse({ error: "Database busy" }, 500))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            course: {
              id: "new-course-1",
              title: "CCNA: Network fundamentals",
              themeColor: "#2563EB",
              lessonCount: 1,
            },
            firstLessonId: "lesson-1",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(jsonResponse(createdDetail));

    const { container } = renderAppAt("/");
    expect(await screen.findByText("No courses yet. Start one above.")).toBeInTheDocument();

    // Open via sidebar "+ New course"
    const sidebar = screen.getByRole("complementary");
    const sidebarTrigger = within(sidebar).getByRole("button", { name: "New course" });
    fireEvent.click(sidebarTrigger);
    let dialog = screen.getByRole("dialog", { name: "New course" });
    expect(within(dialog).getByRole("radio", { name: /Content lesson/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expectNoSeriousA11yViolations(container, "NewCourseDialog");
    fireEvent.keyDown(window, { key: "Escape" });

    // Open via Home Blank course card
    const startSection = screen.getByRole("region", { name: "Start something new" });
    fireEvent.click(within(startSection).getByRole("button", { name: /Blank course/i }));
    dialog = screen.getByRole("dialog", { name: "New course" });
    expect(within(dialog).getByRole("radio", { name: /Blank course/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.keyDown(window, { key: "Escape" });

    // Open via Home Content lesson card
    fireEvent.click(within(startSection).getByRole("button", { name: /Content lesson/i }));
    dialog = screen.getByRole("dialog", { name: "New course" });

    // Submitting empty title shows inline validation
    fireEvent.click(within(dialog).getByRole("button", { name: "Create course" }));
    expect(within(dialog).getByText("Give the course a title.")).toBeInTheDocument();

    const titleInput = within(dialog).getByLabelText("Course title");
    fireEvent.change(titleInput, { target: { value: "CCNA: Network fundamentals" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Blue" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create course" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Database busy");
    expect(titleInput).toHaveValue("CCNA: Network fundamentals");

    fireEvent.click(within(dialog).getByRole("button", { name: "Create course" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/new-course-1/lessons/lesson-1");
    });
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();
  });
});
