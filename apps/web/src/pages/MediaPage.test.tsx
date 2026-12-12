import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authUser,
  expectNoSeriousA11yViolations,
  getFetchUrl,
  jsonResponse,
  parseRequestBody,
  sampleCourseDetail,
  sampleMedia,
} from "../test/fixtures";
import { renderAppAt } from "../test/render";

describe("Media library & media blocks", () => {
  const OriginalXhr = globalThis.XMLHttpRequest;

  afterEach(() => {
    globalThis.XMLHttpRequest = OriginalXhr;
    cleanup();
    vi.restoreAllMocks();
  });

  it("uploads with progress, surfaces upload error messages, filters/searches, updates metadata, deletes with used-in warning, and passes axe", async () => {
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = getFetchUrl(input);
      requestedUrls.push(url);

      if (url === "/api/auth/me") return Promise.resolve(jsonResponse(authUser));
      if (url.startsWith("/api/media/") && init?.method === "PATCH") {
        const body = parseRequestBody<{ altText?: string | null; originalName?: string }>(init);
        return Promise.resolve(
          jsonResponse({
            media: {
              ...sampleMedia[0],
              originalName: body.originalName ?? sampleMedia[0]!.originalName,
              altText: body.altText ?? null,
            },
          }),
        );
      }
      if (url.startsWith("/api/media") && (!init?.method || init.method === "GET")) {
        const query = url.includes("?") ? new URLSearchParams(url.split("?")[1]) : null;
        const kind = query?.get("kind");
        const search = query?.get("search")?.toLowerCase();
        const filtered = sampleMedia.filter((item) => {
          if (kind && item.kind !== kind) return false;
          if (search && !item.originalName.toLowerCase().includes(search)) return false;
          return true;
        });
        return Promise.resolve(jsonResponse({ media: filtered }));
      }
      if (url.startsWith("/api/media/") && init?.method === "DELETE") {
        if (!url.includes("force=true")) {
          return Promise.resolve(
            jsonResponse(
              {
                error: "Used in: Spotting Phishing Emails › Lesson 1",
                usedIn: ["Spotting Phishing Emails › Lesson 1"],
              },
              409,
            ),
          );
        }
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const uploadedMedia = {
      id: "33333333-3333-4333-8333-333333333339",
      kind: "audio",
      originalName: "narration.mp3",
      mimeType: "audio/mpeg",
      sizeBytes: 512000,
      width: null,
      height: null,
      durationSec: 42,
      altText: null,
      createdAt: "2026-12-12T09:00:00Z",
      url: "/media/33333333-3333-4333-8333-333333333339/file",
    };

    let xhrAttempt = 0;
    class MockXhr {
      status = 201;
      responseText = JSON.stringify({ media: uploadedMedia });
      withCredentials = false;
      upload: { onprogress: ((event: ProgressEvent<EventTarget>) => void) | null } = {
        onprogress: null,
      };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      open() {}
      send() {
        xhrAttempt += 1;
        if (xhrAttempt === 2) {
          this.status = 400;
          this.responseText = JSON.stringify({ error: "SVG files are not allowed." });
        } else {
          this.upload.onprogress?.({
            lengthComputable: true,
            loaded: 50,
            total: 100,
          } as ProgressEvent<EventTarget>);
        }
        this.onload?.();
      }
    }
    globalThis.XMLHttpRequest = MockXhr as unknown as typeof XMLHttpRequest;

    const { container } = renderAppAt("/media");
    expect(await screen.findByRole("heading", { name: "Media library" })).toBeInTheDocument();
    expect(await screen.findByText("diagram.png")).toBeInTheDocument();
    expect(screen.getByText("intro-clip.mp4")).toBeInTheDocument();

    await expectNoSeriousA11yViolations(container, "MediaPage");

    // Upload valid file -> progress + uploaded card
    const fileInput = screen.getByLabelText("Choose media files");
    const mp3File = new File([new Uint8Array([0x49, 0x44, 0x33])], "narration.mp3", {
      type: "audio/mpeg",
    });
    fireEvent.change(fileInput, { target: { files: [mp3File] } });
    expect(await screen.findByRole("progressbar", { name: /narration.mp3/i })).toBeInTheDocument();
    expect(await screen.findAllByText("narration.mp3")).toHaveLength(2);

    // Second upload rejected with 400 message
    const svgFile = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
    fireEvent.change(fileInput, { target: { files: [svgFile] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("SVG files are not allowed.");

    // Edit metadata (alt text)
    fireEvent.click(screen.getByRole("button", { name: "Edit diagram.png" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit media details" });
    fireEvent.change(within(editDialog).getByLabelText("Default alt text (optional)"), {
      target: { value: "VPC diagram" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Edit media details" })).toBeNull();
    });

    // Filter by Images tab and search
    fireEvent.click(screen.getByRole("tab", { name: "Images" }));
    await waitFor(() => {
      expect(requestedUrls).toContain("/api/media?kind=image");
    });

    fireEvent.change(screen.getByLabelText("Search media"), { target: { value: "diag" } });
    await waitFor(() => {
      expect(requestedUrls).toContain("/api/media?kind=image&search=diag");
    });

    // Delete triggers 409 used-in warning, Delete anyway forces removal
    fireEvent.click(screen.getByRole("button", { name: "Delete diagram.png" }));
    const conflictDialog = await screen.findByRole("dialog", { name: "Media file is in use" });
    expect(
      within(conflictDialog).getByText("Spotting Phishing Emails › Lesson 1"),
    ).toBeInTheDocument();
    fireEvent.click(within(conflictDialog).getByRole("button", { name: "Delete anyway" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Media file is in use" })).toBeNull();
    });
  });

  it("opens media picker when inserting an Image block, filters picker results, and enforces required alt text", async () => {
    const savedPayloads: Array<{ content: { blocks: Array<{ type: string; alt?: string }> } }> = [];
    const pickerQueries: string[] = [];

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
      if (url.startsWith("/api/media?kind=image")) {
        pickerQueries.push(url);
        const query = url.includes("?") ? new URLSearchParams(url.split("?")[1]) : null;
        const search = query?.get("search")?.toLowerCase();
        const items = search
          ? [sampleMedia[0]!].filter((item) => item.originalName.toLowerCase().includes(search))
          : [sampleMedia[0]!];
        return Promise.resolve(jsonResponse({ media: items }));
      }
      if (url === "/api/lessons/l1/content" && init?.method === "PUT") {
        const body = parseRequestBody<{
          content: { blocks: Array<{ type: string; alt?: string }> };
        }>(init);
        savedPayloads.push(body);
        return Promise.resolve(
          jsonResponse({
            lesson: {
              ...sampleCourseDetail.lessons[0],
              content: body.content,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderAppAt("/courses/c1");
    expect(await screen.findByRole("heading", { name: "Lesson 1" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /^Image\b/i }));

    const pickerDialog = await screen.findByRole("dialog", { name: "Choose image" });
    expect(await within(pickerDialog).findByText("diagram.png")).toBeInTheDocument();
    fireEvent.change(within(pickerDialog).getByLabelText("Search media"), {
      target: { value: "diag" },
    });
    await waitFor(() => {
      expect(pickerQueries).toContain("/api/media?kind=image&search=diag");
    });
    fireEvent.click(within(pickerDialog).getByRole("button", { name: "Select" }));

    expect(screen.queryByRole("dialog", { name: "Choose image" })).toBeNull();
    expect(
      screen.getByText("Alt text is required unless the image is decorative."),
    ).toBeInTheDocument();

    const altInput = screen.getByLabelText("Alt text");
    fireEvent.change(altInput, { target: { value: "Architecture diagram" } });
    expect(screen.queryByText("Alt text is required unless the image is decorative.")).toBeNull();

    const imgEl = within(screen.getByRole("main")).getByRole("img", {
      name: "Architecture diagram",
    });
    expect(imgEl).toHaveAttribute("loading", "lazy");

    await waitFor(
      () => {
        expect(savedPayloads.length).toBeGreaterThan(0);
      },
      { timeout: 2000 },
    );
    expect(savedPayloads[savedPayloads.length - 1]?.content.blocks[0]?.alt).toBe(
      "Architecture diagram",
    );
  });
});
