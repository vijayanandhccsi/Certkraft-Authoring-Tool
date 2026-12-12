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

describe("Authentication & LoginPage", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("redirects to /login?next=<path> when signed out and passes axe accessibility", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ error: "Unauthorized" }, 401),
    );

    const { container } = renderAppAt("/courses/intro?tab=blocks");

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
    expect(window.location.search).toBe("?next=%2Fcourses%2Fintro%3Ftab%3Dblocks");
    expect(screen.getByRole("heading", { name: "CertKraft Authoring Tool" })).toBeInTheDocument();

    await expectNoSeriousA11yViolations(container, "LoginPage");
  });

  it("shows spinner while signing in and redirects to safe next path on success", async () => {
    let resolveLogin: (value: Response) => void = () => {};
    const loginPromise = new Promise<Response>((resolve) => {
      resolveLogin = resolve;
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ error: "Unauthorized" }, 401))
      .mockReturnValueOnce(loginPromise)
      .mockResolvedValueOnce(jsonResponse(sampleCourseDetail));

    renderAppAt("/login?next=%2Fcourses%2Fc1");

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "author@certkraft.in" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const pendingButton = await screen.findByRole("button", { name: "Signing in..." });
    expect(pendingButton).toBeDisabled();

    resolveLogin(jsonResponse(authUser));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/courses/c1/lessons/l1");
    });
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();
  });

  it("shows error message in role=alert on bad password", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ error: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: "Invalid email or password" }, 401));

    renderAppAt("/login");

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "author@certkraft.in" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Invalid email or password");
    expect(window.location.pathname).toBe("/login");
  });

  it("logs out from Home sidebar and returns to /login", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse({ courses: sampleCourses }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    renderAppAt("/");

    expect(await screen.findByText("Asha Rao")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
  });

  it("ignores unsafe external next parameter and navigates to / after sign-in", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ error: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse(authUser))
      .mockResolvedValueOnce(jsonResponse({ courses: sampleCourses }));

    renderAppAt("/login?next=https%3A%2F%2Fevil.example%2Fphish");

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "author@certkraft.in" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/");
    });
    expect(window.location.search).toBe("");
  });
});
