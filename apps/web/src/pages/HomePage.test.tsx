import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  expectNoSeriousA11yViolations,
  jsonResponse,
  sampleCourseDetail,
  sampleCourses,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

describe("HomePage", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders greeting, start cards, recent courses, search, view toggle, error retry, and passes axe", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse({ error: "Server error" }, 500))
      .mockResolvedValueOnce(jsonResponse({ courses: sampleCourses }))
      .mockResolvedValueOnce(jsonResponse({ courses: [sampleCourses[0]] }))
      .mockResolvedValueOnce(jsonResponse({ courses: [] }));

    const { container } = renderAppAt("/");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your courses");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Spotting Phishing Emails")).toBeInTheDocument();
    expect(screen.getByText("SP")).toBeInTheDocument();
    expect(screen.getByText("2 lessons · 3 h ago")).toBeInTheDocument();

    await expectNoSeriousA11yViolations(container, "HomePage");

    const listBtn = screen.getByRole("button", { name: "List view" });
    fireEvent.click(listBtn);
    expect(window.localStorage.getItem("ck_home_view_mode")).toBe("list");

    const searchInput = screen.getByLabelText("Search courses");
    fireEvent.change(searchInput, { target: { value: "phish" } });
    await waitFor(() => {
      expect(screen.queryByText("AWS VPC Subnets")).not.toBeInTheDocument();
    });

    fireEvent.change(searchInput, { target: { value: "missing" } });
    expect(
      await screen.findByText(/No course matches .*missing/i, {}, { timeout: 1500 }),
    ).toBeInTheDocument();
  });

  it("navigates to /courses/:id when clicking a recent course card", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse({ courses: sampleCourses }))
      .mockResolvedValueOnce(jsonResponse(sampleCourseDetail));

    renderAppAt("/");
    const cardLink = await screen.findByRole("link", { name: /Spotting Phishing Emails/i });
    fireEvent.click(cardLink);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l1");
    });
  });
});
