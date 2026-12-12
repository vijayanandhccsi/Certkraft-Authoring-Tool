import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDefaultBlock } from "@certkraft/blocks";
import {
  createDefaultSlide,
  createDefaultSlideObject,
  createDefaultSlidesContent,
} from "@certkraft/slides";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE_NAME } from "../auth/crypto.js";
import type { UserRecord } from "../auth/types.js";
import { buildCoursesFixture, createMockDb, createTestUsers, loginAs } from "../test/mock-db.js";

describe("Lesson content router", () => {
  let validUser: UserRecord;
  let otherUser: UserRecord;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    ({ validUser, otherUser } = await createTestUsers());
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("GET /api/courses/:id/lessons/:lessonId returns content and enforces owner-only 404", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";

    const res = await request(app)
      .get(`/api/courses/${courseId}/lessons/l1`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      lesson: {
        id: "l1",
        content: { title: "Intro", blocks: [] },
      },
    });

    const wrongOwner = await request(app)
      .get("/api/courses/c4444444-4444-4444-8444-444444444444/lessons/other-lesson")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(wrongOwner.status).toBe(404);
  });

  it("PUT /api/lessons/:id/content saves blocks, reports block-and-field 400 errors, and enforces 404", async () => {
    const { db, courses } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";
    const prevUpdatedAt = courses.find((c) => c.id === courseId)!.updatedAt.getTime();

    const validContent = {
      title: "Intro",
      blocks: [
        createDefaultBlock("heading"),
        createDefaultBlock("paragraph"),
        createDefaultBlock("callout"),
        createDefaultBlock("tabs"),
        createDefaultBlock("scenario"),
      ],
    };

    const saveRes = await request(app)
      .put("/api/lessons/l1/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ content: validContent });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toMatchObject({ lesson: { id: "l1", content: validContent } });
    expect(courses.find((c) => c.id === courseId)!.updatedAt.getTime()).toBeGreaterThan(
      prevUpdatedAt,
    );

    const missingBody = await request(app)
      .put("/api/lessons/l1/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({});
    expect(missingBody.status).toBe(400);

    const invalidBlock = await request(app)
      .put("/api/lessons/l1/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({
        content: {
          title: "Intro",
          blocks: [
            createDefaultBlock("heading"),
            createDefaultBlock("paragraph"),
            { id: createDefaultBlock("callout").id, type: "callout", variant: "info" },
          ],
        },
      });
    expect(invalidBlock.status).toBe(400);
    expect(invalidBlock.body).toMatchObject({
      error: "Block 3 (callout): text is required.",
    });

    const otherRes = await request(app)
      .put("/api/lessons/other-lesson/content")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ content: validContent });
    expect(otherRes.status).toBe(404);
  });

  it("saves valid slide content, formats slide validation errors, and rejects foreign mediaId", async () => {
    const uploadDir = mkdtempSync(join(tmpdir(), "ck-slides-content-"));
    tempDirs.push(uploadDir);

    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db, { uploadDir });
    const token = await loginAs(app, validUser.email);
    const otherToken = await loginAs(app, otherUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";

    const createSlidesRes = await request(app)
      .post(`/api/courses/${courseId}/lessons`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "Interactive Deck", type: "slides" });
    expect(createSlidesRes.status).toBe(201);
    const slideLessonId = (createSlidesRes.body as { lesson: { id: string } }).lesson.id;

    // Upload an image owned by otherUser
    const pngBuf = Buffer.alloc(32, 0);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngBuf, 0);
    pngBuf.writeUInt32BE(13, 8);
    pngBuf.write("IHDR", 12, "ascii");
    pngBuf.writeUInt32BE(320, 16);
    pngBuf.writeUInt32BE(240, 20);

    const otherUpload = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${otherToken}`)
      .attach("file", pngBuf, "foreign.png");
    expect(otherUpload.status).toBe(201);
    const foreignMediaId = (otherUpload.body as { media: { id: string } }).media.id;

    const ownerUpload = await request(app)
      .post("/api/media")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .attach("file", pngBuf, "owned.png");
    expect(ownerUpload.status).toBe(201);
    const ownedMediaId = (ownerUpload.body as { media: { id: string } }).media.id;

    // Valid slide save with owned media & objects
    const validSlides = createDefaultSlidesContent("Slide 1");
    validSlides.slides[0]!.objects = [
      createDefaultSlideObject("text"),
      createDefaultSlideObject("shape", { shape: "arrow" }),
      { ...createDefaultSlideObject("image"), mediaId: ownedMediaId } as ReturnType<
        typeof createDefaultSlideObject
      >,
      createDefaultSlideObject("button"),
    ];

    const saveOk = await request(app)
      .put(`/api/lessons/${slideLessonId}/content`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ content: validSlides });
    expect(saveOk.status).toBe(200);
    expect(saveOk.body).toMatchObject({
      lesson: { id: slideLessonId, type: "slides", content: validSlides },
    });

    // Invalid slide content (Slide 2, object 'Title' (text): fontSize out of range)
    const slide2 = createDefaultSlide("Slide 2");
    const badText = {
      ...createDefaultSlideObject("text"),
      name: "Title",
      fontSize: 4,
    };
    slide2.objects = [badText];
    const invalidRes = await request(app)
      .put(`/api/lessons/${slideLessonId}/content`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ content: { slides: [createDefaultSlide("Slide 1"), slide2] } });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body).toMatchObject({
      error: "Slide 2, object 'Title' (text): fontSize must be between 8 and 200.",
    });

    // Foreign mediaId rejected
    const foreignSlide = createDefaultSlide("Slide 1");
    const imgObj = createDefaultSlideObject("image");
    if (imgObj.type === "image") {
      imgObj.mediaId = foreignMediaId;
    }
    foreignSlide.objects = [imgObj];
    const foreignRes = await request(app)
      .put(`/api/lessons/${slideLessonId}/content`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ content: { slides: [foreignSlide] } });
    expect(foreignRes.status).toBe(400);
    expect((foreignRes.body as { error: string }).error).toMatch(
      /Slide 1, object 'Picture' \(image\): selected image media was not found\./,
    );
  });
});
