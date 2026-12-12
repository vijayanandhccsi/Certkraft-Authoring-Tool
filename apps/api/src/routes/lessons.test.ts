import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE_NAME } from "../auth/crypto.js";
import type { UserRecord } from "../auth/types.js";
import { buildCoursesFixture, createMockDb, createTestUsers, loginAs } from "../test/mock-db.js";

describe("Lessons router", () => {
  let validUser: UserRecord;
  let otherUser: UserRecord;

  beforeAll(async () => {
    ({ validUser, otherUser } = await createTestUsers());
  });

  it("POST /api/courses/:id/lessons adds content or slides lesson, validates zod, and enforces 404", async () => {
    const { db, courses } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";
    const prevUpdatedAt = courses.find((c) => c.id === courseId)!.updatedAt.getTime();

    const addRes = await request(app)
      .post(`/api/courses/${courseId}/lessons`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ type: "content" });
    expect(addRes.status).toBe(201);
    expect(addRes.body).toMatchObject({
      lesson: { title: "Lesson 4", type: "content", orderNo: 4 },
    });
    expect(courses.find((c) => c.id === courseId)!.updatedAt.getTime()).toBeGreaterThan(
      prevUpdatedAt,
    );

    const slidesRes = await request(app)
      .post(`/api/courses/${courseId}/lessons`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ type: "slides" });
    expect(slidesRes.status).toBe(201);
    const slidesBody = slidesRes.body as { lesson: { id: string; title: string; type: string } };
    expect(slidesBody.lesson.type).toBe("slides");

    const getSlidesRes = await request(app)
      .get(`/api/courses/${courseId}/lessons/${slidesBody.lesson.id}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(getSlidesRes.status).toBe(200);
    expect(getSlidesRes.body).toMatchObject({
      lesson: {
        type: "slides",
        content: {
          slides: [{ title: "Slide 1", objects: [] }],
        },
      },
    });

    const emptyTitleRes = await request(app)
      .post(`/api/courses/${courseId}/lessons`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "   ", type: "content" });
    expect(emptyTitleRes.status).toBe(400);

    const otherRes = await request(app)
      .post("/api/courses/c4444444-4444-4444-8444-444444444444/lessons")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ type: "content" });
    expect(otherRes.status).toBe(404);
  });

  it("PATCH /api/lessons/:id updates fields, validates zod 400, and enforces 404", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);

    const patchRes = await request(app)
      .patch("/api/lessons/l1")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({
        title: "Updated Intro",
        authorNotes: "Keep concise",
        hidden: true,
        nextButton: "after_all_blocks",
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body).toMatchObject({
      lesson: {
        id: "l1",
        title: "Updated Intro",
        authorNotes: "Keep concise",
        hidden: true,
        nextButton: "after_all_blocks",
      },
    });

    const emptyPatch = await request(app)
      .patch("/api/lessons/l1")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    const otherPatch = await request(app)
      .patch("/api/lessons/other-lesson")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "Hijack" });
    expect(otherPatch.status).toBe(404);
  });

  it("DELETE /api/lessons/:id deletes and renumbers 1..n, enforces 404, and rolls back transaction on error", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);

    const deleteRes = await request(app)
      .delete("/api/lessons/l2")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(deleteRes.status).toBe(200);
    const body = deleteRes.body as { lessons: Array<{ id: string; orderNo: number }> };
    expect(body.lessons.map((l) => ({ id: l.id, orderNo: l.orderNo }))).toEqual([
      { id: "l1", orderNo: 1 },
      { id: "l3", orderNo: 2 },
    ]);

    const otherDelete = await request(app)
      .delete("/api/lessons/other-lesson")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(otherDelete.status).toBe(404);

    // Rollback verification when transaction fails mid-flight
    const failDbSetup = createMockDb([validUser, otherUser], {
      ...buildCoursesFixture(),
      failCourseUpdateInTx: true,
    });
    const failApp = createApp(failDbSetup.db);
    const failToken = await loginAs(failApp, validUser.email);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const failedDelete = await request(failApp)
      .delete("/api/lessons/l1")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${failToken}`);
    expect(failedDelete.status).toBe(500);
    errSpy.mockRestore();

    const remaining = failDbSetup.lessons.filter(
      (l) => l.courseId === "c3333333-3333-4333-8333-333333333333",
    );
    expect(remaining.map((l) => ({ id: l.id, orderNo: l.orderNo }))).toEqual([
      { id: "l1", orderNo: 1 },
      { id: "l2", orderNo: 2 },
      { id: "l3", orderNo: 3 },
    ]);
  });

  it("PUT /api/courses/:id/lessons/order validates IDs, enforces 404, reorders, and rolls back on failure", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";

    const missingId = await request(app)
      .put(`/api/courses/${courseId}/lessons/order`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ lessonIds: ["l1", "l2"] });
    expect(missingId.status).toBe(400);

    const reorderRes = await request(app)
      .put(`/api/courses/${courseId}/lessons/order`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ lessonIds: ["l3", "l1", "l2"] });
    expect(reorderRes.status).toBe(200);
    const body = reorderRes.body as { lessons: Array<{ id: string; orderNo: number }> };
    expect(body.lessons.map((l) => ({ id: l.id, orderNo: l.orderNo }))).toEqual([
      { id: "l3", orderNo: 1 },
      { id: "l1", orderNo: 2 },
      { id: "l2", orderNo: 3 },
    ]);

    const otherReorder = await request(app)
      .put("/api/courses/c4444444-4444-4444-8444-444444444444/lessons/order")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ lessonIds: ["other-lesson"] });
    expect(otherReorder.status).toBe(404);

    // Transaction rollback when lesson update fails mid-renumbering
    const failDbSetup = createMockDb([validUser, otherUser], {
      ...buildCoursesFixture(),
      failLessonUpdateInTx: true,
    });
    const failApp = createApp(failDbSetup.db);
    const failToken = await loginAs(failApp, validUser.email);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const failedOrder = await request(failApp)
      .put(`/api/courses/${courseId}/lessons/order`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${failToken}`)
      .send({ lessonIds: ["l3", "l1", "l2"] });
    expect(failedOrder.status).toBe(500);
    errSpy.mockRestore();

    const untouched = failDbSetup.lessons.filter((l) => l.courseId === courseId);
    expect(untouched.map((l) => ({ id: l.id, orderNo: l.orderNo }))).toEqual([
      { id: "l1", orderNo: 1 },
      { id: "l2", orderNo: 2 },
      { id: "l3", orderNo: 3 },
    ]);
  });
});
